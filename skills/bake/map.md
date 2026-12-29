# Map

The map shows what the features are and which ones need each other, so nobody has to search the whole project.

- Draw an arrow only when the code really uses the other feature. Look, don't guess.
- Use the same name for a feature in the graph, the list and its file.

## `map/README.md`

````
# Map

An arrow means "needs". Before changing a feature, follow its arrows backwards to see what could break.

```mermaid
graph TD
  Checkout --> Cart
  Checkout --> Payments
  Cart --> Products
  Search --> Products
```

- [Cart](cart.md): keeps what a person wants to buy. Code: `src/cart/`
- [Checkout](checkout.md): pays for what is in the cart. Code: `src/checkout/`
- [Payments](payments.md): charges a card. Code: `src/payments/`
- [Products](products.md): knows what is for sale. Code: `src/products/`
- [Search](search.md): finds a product by name. Code: `src/search/`
````

## One file per feature, like `map/cart.md`

```
# Cart

How to reach it: press the cart icon on any page.

How to prove it works: add a product and reload the page. The product is still in the cart.
```
