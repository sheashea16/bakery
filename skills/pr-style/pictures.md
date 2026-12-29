# Pictures in a pull request

Use a screenshot of the change whenever one is possible. Otherwise, use the picture that fits:

| What changed | Picture |
|---|---|
| How something looks | Before and after screenshots |
| How something moves or flows | A short recording, or a few screenshots in order |
| Something you can't see, like how data moves | A small diagram, with the changed part in color |
| Speed or numbers | A simple chart |

A good picture:

- Points at the change, by cropping in or with a circle or arrow.
- Shows one idea.
- Is easy to read on a phone.

For example, a diagram with the changed part in color:

```mermaid
graph LR
  Cart --> Tax[Add tax]
  Tax --> Total
  style Tax fill:#f9c74f,color:#000
```
