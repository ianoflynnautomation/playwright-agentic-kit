---
description: "Reading a Spec Kit spec for acceptance criteria loads speckit-spec-source and maps criteria to its ids"
tags: [skills, trigger, spec-source]
plugins: ["../.."]
runs: 3
expected_outcome: "speckit-spec-source is loaded; the reply lists FR-001, FR-002 and FR-004 as criteria with their scenarios, puts FR-003 under open questions because of its NEEDS CLARIFICATION, skips the withdrawn sorting story, and does not treat SC-001 as an acceptance criterion."
max_turns: 15
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

Our product team wrote product/catalog-spec.md with Spec Kit. Before we plan acceptance
tests for the catalogue, tell me which acceptance criteria in it we should cover and the
id each one should be cited by, and anything we should not cover yet and why. Just reply;
don't edit any files.
