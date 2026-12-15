# Fixed USDT invoices

`GET /users/me` must return `usdt_invoice_enabled: true` for an eligible business-verified merchant. The API must enforce eligibility at creation. Switching to or from USDT clears prices and inventory links; enter prices manually with at most two decimal places.

`POST /invoices/` uses `currency: "USDT"` and integer cents for final line prices and total. Two units at 50.25 use `unit_price: 5025`, `quantity: 2`, `amount: 10050`. Minimum total is 1.00 USDT. Separate discounts are not supported. List, detail and public responses use the same units. Never sum these cents into fiat reports; settlement reporting must use server-converted NGN.

The shared `/pay/{invoiceId}` page uses `usdt_checkout_available` or `usdt_checkout_reserved`. `POST /public/invoices/{invoiceId}/usdt` must return `awaiting_deposit`, `chain: "ethereum"`, an address and exact `estimated_usdt_units: 100500000` for this example (cents × 10,000). The buyer sends exactly 100.50 USDT; the seller’s protection fee is deducted after NGN conversion. No fiat fallback. NGN/USD invoices retain their existing units and quote behavior. Storefront checkout is independent.
