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

A screenshot of the change working. If there is nothing to see, show what was tried and what happened instead.

> People can now see their total before they pay.
>
> *(screenshot of the cart, showing a total of $12.50)*

With nothing to see:

> Totals now include tax.
>
> | Tried | Result |
> |---|---|
> | Two items | $13.50 with tax |
> | No items | $0.00 |
