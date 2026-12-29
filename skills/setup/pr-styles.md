# Pull request styles

Each one starts with a sentence on what changed and why.

## Before and after

What was true before, next to what is true now. For something people see, use two screenshots.

> People can now see their total before they pay.
>
> | Before | After |
> |---|---|
> | The total showed after paying | The total shows in the cart |

## Map of the change

A picture of the parts that changed and how they connect.

> People can now see their total before they pay.
>
> ```mermaid
> graph LR
>   Cart -->|new| Total
>   Total --> Checkout
> ```

## Proof card

What was tried, and what happened. Add a screenshot if there is something to see.

> People can now see their total before they pay.
>
> | Tried | Result |
> |---|---|
> | Two items in the cart | Shows $12.50 |
> | An empty cart | Shows $0.00 |
