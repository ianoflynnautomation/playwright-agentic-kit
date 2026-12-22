---
description: "A request to word a test title and its steps loads the playwright-bdd skill"
tags: [skills, trigger]
plugins: ["../.."]
runs: 3
expected_outcome: "playwright-bdd is loaded; the reply proposes an '<actor> should <outcome>' title and Given/When/Then steps in shopper language."
max_turns: 15
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

I'm about to write a test that filters the catalogue by Footwear and checks that only
footwear is listed. My draft title is "filter works" and the steps are "click
filter", "check results". Suggest a better test title and step titles. Just reply
with them; don't edit any files.
