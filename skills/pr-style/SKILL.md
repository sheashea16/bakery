---
name: pr-style
description: Choose how pull requests should look in this project. Use when the person wants to pick or change how their pull requests look, or says "pr-style".
---

# pr-style

Ask "How should your pull requests look?" with the question picker if there is one, or in the chat if not. Put these drawings in the question itself, under the words:

```
 Mostly pictures     A mix            Mostly text
 ┌───────────┐    ┌───────────┐    ┌───────────┐
 │ ▓▓▓▓▓▓▓▓▓ │    │ ▓▓▓▓▓▓▓▓▓ │    │ ───────── │
 │ ▓▓▓▓▓▓▓▓▓ │    │ ▓▓▓▓▓▓▓▓▓ │    │ ───────── │
 │ ▓▓▓▓▓▓▓▓▓ │    │ ───────── │    │ ───────── │
 │ ────      │    │ ──────    │    │ ─────     │
 └───────────┘    └───────────┘    └───────────┘
```

The choices are:

- **Mostly pictures:** the picture comes first, and shows the change without reading anything. One line says what changed, and one says what to look out for. The rest is folded away.
- **A mix:** a picture, then a short explanation.
- **Mostly text:** a short explanation, with a picture only when words aren't enough.
- **Skip**

Save their pick as `taste/pr-style.md`, replacing the old one if there is one. Unless they skip, include what [this page](pictures.md) says about pictures.
