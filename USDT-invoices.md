# Naira checkout and legacy USDT invoices

New revenue invoices are priced in NGN. Eligible buyers can pay in naira, use an international card (charged in NGN, with an indicative CBN USD estimate when available), or choose an enabled cryptocurrency. Do not reuse USD draft amounts as naira.

Invoice and storefront checkout use `crypto_assets` to offer BTC on Bitcoin and USDC or USDT on Ethereum. A reservation locks the coin and network. Display `estimated_units` to eight decimal places for BTC and six for USDC or USDT. Only show an address for matching `awaiting_deposit` instructions. Legacy USDT invoices retain exact-input checkout, not an estimate.

Historical `currency: "USDT"` invoices use integer cents for final line prices and total. Two units at 50.25 use `unit_price: 5025`, `quantity: 2`, `amount: 10050`. List, detail and public responses use the same units. Never sum these cents into fiat reports; settlement reporting must use server-converted NGN.

The shared `/pay/{invoiceId}` page uses `usdt_checkout_available` or `usdt_checkout_reserved`. `POST /public/invoices/{invoiceId}/usdt` must return `awaiting_deposit`, `chain: "ethereum"`, an address and exact `estimated_usdt_units: 100500000` for this example (cents × 10,000). The buyer sends exactly 100.50 USDT; the seller’s protection fee is deducted after NGN conversion. No fiat fallback. NGN/USD invoices retain their existing units and quote behavior. Storefront checkout is independent.
