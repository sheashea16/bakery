# Your turn: a first Rust change

The checker says "1 blocking findings". It should say "1 blocking finding". About ten minutes.

**1. See it fail**

```
cd checker
cargo test -- --ignored
```

`left` is what the code said. `right` is what the test wanted.

**2. Find the function.** It is near the bottom of `checker/src/main.rs`:

```rust
fn plural(count: usize, word: &str) -> String {
    format!("{count} {word}s")
}
```

| Piece | Meaning |
| --- | --- |
| `count: usize` | a whole number that is never negative |
| `word: &str` | text we are allowed to read, but do not own |
| `-> String` | the function hands back new text |
| `format!(...)` | builds text, filling in the names in `{ }` |
| no `;` on the last line | that line is the answer the function returns |

**3. Change it.** Rust's `if` looks like this, and each side can be the answer:

```rust
if count == 1 { /* text without the s */ } else { /* text with the s */ }
```

**4. Run the test again.** When it passes, delete the `#[ignore = ...]` line above it so it always runs.
