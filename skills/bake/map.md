# Map

An arrow means "needs". Before changing a feature, follow its arrows backwards to see what could break. Draw an arrow only when the code really uses the other feature.

```mermaid
graph TD
  Checkout --> Cart
  Checkout --> Payments
  Cart --> Products
  Search --> Products
```

- **Cart**: keeps what a person wants to buy. Code: `src/cart/`
- **Checkout**: pays for what is in the cart. Code: `src/checkout/`
- **Payments**: charges a card. Code: `src/payments/`
- **Products**: knows what is for sale. Code: `src/products/`
- **Search**: finds a product by name. Code: `src/search/`
