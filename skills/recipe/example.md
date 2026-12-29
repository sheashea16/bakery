# Undo delete

## What it does

When you delete something, it disappears right away and a message says "Deleted. Undo?" for 5 seconds. Undo brings it back. If you do nothing, it's deleted for real.

## What to change each time

- What gets deleted, like a note or a photo
- How it's deleted for real, like a call to your server
- How long people have to undo (5 seconds here)
- The words and look of the message

## The key code

Each item needs its own timer. With one shared timer, deleting a second item breaks undo for the first.

```js
export function undoDelete(deleteForReal, wait = 5000) {
  const timers = new Map();

  function undo(id) {
    clearTimeout(timers.get(id));
    return timers.delete(id); // false means it was too late
  }

  function finish(id) {
    if (undo(id)) deleteForReal(id);
  }

  return {
    undo,
    remove(id) {
      undo(id);
      timers.set(id, setTimeout(finish, wait, id));
    },
    finishAll() {
      for (const id of [...timers.keys()]) finish(id);
    },
  };
}
```

If the person closes the page before the time is up, the item would come back. Call `finishAll` when the page closes, and send the delete with `keepalive` so the browser still finishes it:

```js
const deletes = undoDelete((id) =>
  fetch(`/items/${id}`, { method: "DELETE", keepalive: true })
);
addEventListener("pagehide", deletes.finishAll);
```

## How to test it

- Delete, then wait: it's deleted for real, once.
- Delete, then undo: it comes back and is never deleted.
- Delete two, then undo the first: only the second is deleted.
- Delete, then close the page right away: it's still gone when you come back.
