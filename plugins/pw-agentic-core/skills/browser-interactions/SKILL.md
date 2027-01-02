---
name: browser-interactions
description: >-
  Browser interactions in Playwright tests beyond a plain click: file upload and download,
  dialogs (alert, confirm, beforeunload), popups and new tabs, clipboard, permissions and
  geolocation, drag and drop, hover menus, keyboard input and shortcuts, WebSockets and
  server-sent events, timers with page.clock, and failing on uncaught page errors. Use when a
  test must handle one of these, or when one hangs, times out or passes without happening.
---

# Browser interactions

Each of these has one right order of operations, and getting it wrong is the usual cause of
a hang or a false green. Prefer the repository's own fixtures and page objects where they
already wrap one of these; this skill is the general shape.

## Critical rules

1. **Start waiting before you act.** Every event the action causes (`download`, `popup`,
   `dialog`, `filechooser`, a response) is awaited from a promise created *before* the
   click. A wait started after the click can miss the event and time out.
2. **Assert what the user gets, not that the event fired.** A download is checked by its
   name and content, a popup by its page, a copy by what pastes, a WebSocket message by what
   the page shows.
3. **Grant, don't click through.** Permissions, geolocation and the clock are set on the
   context or page before the page loads. Never automate a browser permission prompt.
4. **Never commit `page.pause()`** or a hand-held wait. `waitForTimeout` is never the fix.

## Files

```ts
// Upload: set files on the input, even a hidden one. No dialog opens.
await page.getByLabel('Invoice').setInputFiles(path.join(__dirname, 'fixtures', 'invoice.pdf'));
await page.getByLabel('Invoice').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
await page.getByLabel('Invoice').setInputFiles([]); // clear

// No <input> in reach (a custom button opens the chooser):
const chooserPromise = page.waitForEvent('filechooser');
await page.getByRole('button', { name: 'Upload' }).click();
await (await chooserPromise).setFiles(file);

// Download: wait, act, then read it.
const downloadPromise = page.waitForEvent('download');
await page.getByRole('button', { name: 'Export CSV' }).click();
const download = await downloadPromise;
expect(download.suggestedFilename()).toBe('orders.csv');
const saved = testInfo.outputPath(download.suggestedFilename());
await download.saveAs(saved);
expect(await readFile(saved, 'utf8')).toContain('ORD-1001');
```

- Keep upload fixtures small and in the repository. Generate large files in the test instead.
- Save downloads under `testInfo.outputPath()`, so they are per test and cleaned up.
- A directory upload works on an input with `webkitdirectory`: pass the folder path.

## Dialogs

Playwright dismisses `alert`, `confirm` and `prompt` automatically. Register a handler only
when the test needs another answer, and register it before the action:

```ts
page.once('dialog', async dialog => {
  expect(dialog.message()).toBe('Delete this order?');
  await dialog.accept(); // or dialog.dismiss(); prompt: dialog.accept('text')
});
await page.getByRole('button', { name: 'Delete' }).click();
```

- A handler that neither accepts nor dismisses stalls the page: the action never finishes.
- Use `page.once`, not `page.on`, for one dialog, so a later dialog isn't answered by
  accident.
- `beforeunload` runs only with `page.close({ runBeforeUnload: true })`; a `dialog` handler
  then sees it.
- A page's own modal (a `role="dialog"` element) is not a browser dialog: use locators.

## Popups and new tabs

```ts
const popupPromise = page.waitForEvent('popup');
await page.getByRole('link', { name: 'Open receipt' }).click();
const popup = await popupPromise;
await expect(popup).toHaveURL(/\/receipts\/ORD-1001$/);
await expect(popup.getByRole('heading', { name: 'Receipt' })).toBeVisible();
```

- `popup` is for pages this page opened. A tab opened any other way: `context.waitForEvent('page')`.
- When only the link's destination matters, assert `toHaveAttribute('href', …)` on the
  `target="_blank"` link and skip the popup.
- Close popups you opened when the test continues on the first page.

## Keyboard, pointer and forms

- `fill` replaces the value in one step. Use `pressSequentially` only when the page reacts
  per keystroke (autocomplete, masked inputs), and assert the suggestion appears.
- Shortcuts: `press('ControlOrMeta+K')` works on every platform. `keyboard.down` and `up`
  hold a modifier across clicks.
- Checkboxes and radios: `check()`, `uncheck()`, `setChecked(bool)`. Selects:
  `selectOption({ label: 'Express' })`. Date and time inputs: `fill('2027-01-02')`.
- Hover menus: `hover()`, then assert the menu item is visible before clicking it.
- Drag and drop: `source.dragTo(target)`. When the page uses pointer events and `dragTo`
  does nothing, move by hand: `source.hover()`, `page.mouse.down()`, `target.hover()` (some
  libraries need a second `target.hover()`), `page.mouse.up()`. Assert the new order or
  position, not that the drag ran.
- Locators scroll themselves into view. For infinite lists, scroll with `page.mouse.wheel`
  and assert the next item appears.

## Clipboard

Clipboard access needs permission, and the permission names are Chromium's:

```ts
test.use({ permissions: ['clipboard-read', 'clipboard-write'] }); // Chromium projects
await page.getByRole('button', { name: 'Copy link' }).click();
expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('https://shop.test/o/1001');
```

For every browser, check the copy by pasting: focus a field, `press('ControlOrMeta+V')`,
and assert its value. Tag or limit clipboard-reading tests to Chromium when only it
supports them.

## Permissions and geolocation

```ts
test.use({
  permissions: ['geolocation', 'notifications'],
  geolocation: { latitude: 48.86, longitude: 2.35 },
});
// Later in the test: await context.setGeolocation({ latitude: 51.5, longitude: -0.12 });
```

- A test of the "permission denied" path uses a context without the permission:
  `context.clearPermissions()`, or a project without it.
- Grant for the page's origin when it differs: `context.grantPermissions(['geolocation'], { origin })`.

## WebSockets and server-sent events

Mock a socket with `page.routeWebSocket`, registered before the page connects:

```ts
await page.routeWebSocket(/\/live$/, ws => {
  ws.onMessage(message => {
    if (message === 'subscribe:orders') ws.send(JSON.stringify({ type: 'order', id: 'ORD-1001', status: 'shipped' }));
  });
});
await page.goto('/orders');
await expect(page.getByRole('row', { name: /ORD-1001/ })).toContainText('Shipped');
```

- To change real traffic instead, `const server = ws.connectToServer()` and forward or edit
  messages in both directions.
- To observe without mocking: `page.on('websocket', ws => ws.on('framereceived', …))`. Still
  assert on the page.
- Server-sent events: `route.fulfill({ contentType: 'text/event-stream', body: 'data: {...}\n\n' })`
  delivers the whole body at once. It tests rendering of the events, not gradual streaming.
  For true streaming, use a test server or the app's test mode.

## Time: `page.clock`

Install the clock **before** `goto`, so the page's timers are fake from the start:

```ts
await page.clock.install({ time: new Date('2027-01-02T09:59:00Z') });
await page.goto('/checkout');
await page.clock.fastForward('01:00'); // jump a minute; due timers fire once
await expect(page.getByText('Your session expires in 4 minutes')).toBeVisible();
await page.clock.runFor('04:00'); // run every timer in between, in order
await expect(page.getByRole('heading', { name: 'Signed out' })).toBeVisible();
```

- `fastForward` jumps like a laptop waking from sleep. `runFor` fires each timer in order,
  for countdowns and polling.
- `setFixedTime` freezes `Date.now()` only; timers keep running. Use it when only the
  displayed date matters.
- Polling that calls an API: combine the clock with a mock, then assert each poll's result.

## Fail on uncaught page errors

An exception in the page can leave the UI looking fine. Collect them in an automatic fixture
and fail the test:

```ts
export const test = base.extend<{ pageErrors: void }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: Error[] = [];
      page.on('pageerror', error => errors.push(error));
      await use();
      expect(errors, 'uncaught errors in the page').toEqual([]);
    },
    { auto: true },
  ],
});
```

Add `console` messages of type `error` the same way when the repository treats them as
failures. Keep an allow-list for known third-party noise, with an owner.

## Gotchas

- **A wait started after the click** misses a fast download, popup or dialog. The fix is
  the order, never a longer timeout.
- **An unhandled `page.on('dialog')` handler** hangs the test until it times out.
- **`page.waitForEvent('popup')`** doesn't see tabs opened by the context or a new window
  from another page: use `context.waitForEvent('page')`.
- **Permission names differ by browser.** The clipboard ones are Chromium-only; give those
  tests a Chromium project.
- **The clock installed after `goto`** leaves timers the page already started on real time.
- **`routeWebSocket` registered after the page connected** never sees that socket.
- **A hidden file input** still takes `setInputFiles`; forcing a click on it doesn't.
- **`force: true`** on a hover menu or drag target hides the real problem: the element
  isn't actionable for a user either.

## Procedure: an interaction hangs or does nothing

1. Open the trace and find the step that waited. Note which event it waited for.
2. Check the order: was the wait created before the action?
3. Check the target: is it the element the user uses (the visible button, not the hidden
   input)? Does the trace's snapshot show it enabled and unobscured?
4. For dialogs, check every `dialog` handler answers. For permissions and the clock, check
   they were set before `goto`.
5. For drag, hover and keyboard, compare with what a user does by hand in the same browser
   (the Playwright CLI or `--debug`), then copy those steps.
6. Fix the order or the target. Don't add `force`, a sleep or a retry.

## Review checklist

- [ ] Every event wait is created before its action.
- [ ] The assertion checks the outcome (file content, popup page, pasted text, rendered
      message), not just the event.
- [ ] Permissions, geolocation, the clock and WebSocket routes are set before `goto`.
- [ ] Dialog handlers use `once` and always accept or dismiss.
- [ ] Downloads are saved under `testInfo.outputPath()`.
- [ ] Browser-specific tests (clipboard) run only where supported.
- [ ] Uncaught page errors fail the test.
- [ ] No `force: true`, `page.pause()` or `waitForTimeout`.
