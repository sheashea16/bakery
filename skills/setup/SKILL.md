---
name: setup
description: Look through a project and recommend which tests it needs. Use when the person starts using the bakery in a project, or says "setup".
---

# setup

Look through the project: what it does, how complex it is, what would hurt most if it broke, and which tests it already has.

Recommend the tests from [this list](../bake/testing.md) that are worth it here. A simple project needs only a few. Give each one a short reason that points to something in this project, and say which bigger ones you left out and why.

Let the person choose. Then save the list as `taste/testing.md` with their picks ticked. If that file is already there, only suggest what should change.
