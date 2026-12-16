# Naira checkout and legacy USDT invoices

For NGN checkout, check the protected total including delivery and fees before offering crypto: whole naira from ₦500 through ₦10,000,000. Recheck coin minimums with the fresh sell rate before reserving. Do not round a bill to make it eligible or clear existing reservations. Fixed USDT invoices retain their own rules.

The manual invoice preview shows the wallet debit separately from the customer invoice amount. Wallet fees apply when saving, not when the customer pays.

Send wallet tiers at face value. Paystack adds the payer’s processing fee once at checkout, not to wallet credit, invoice prices, storefront totals or crypto eligibility. Keep platform and delivery charges intact. International quotes take `target_kobo` only and retain `processor_kobo: 0`; `gross_kobo - platform_kobo = net_kobo`. Historical settlement receipts may still show actual processor deductions.

Checkout presents one selected method at a time. Local and international cards use the same NGN checkout action. Direct transfers require complete bank details; never show them on online-only or crypto-reserved invoices. A pending provider return or failed status refresh pauses payment actions. Buyers should check status or contact support, not pay twice. Cancelled invoices are not payable.

Public payment pages use generic link previews, no-referrer and noindex metadata. Direct visits to payment, verification and dashboard invoice routes skip marketing tags. Keep invoice IDs and amounts out of advertising and preview content.

Merchant invoice totals use whole kobo. Prices with more than two decimal places are rejected, not rounded at submission.

From the dashboard, use Create an invoice for money owed and Record a paid sale for money received. Review the delivery summary before submitting. Leaving both contacts blank saves without sending. If a connection drops, check Invoice history before submitting again.

The dashboard shows invoice activity and outstanding payments, not a remaining invoice allowance. The welcome guide and creation form omit balance counts without changing creation eligibility or wallet checks.

New revenue invoices are priced in NGN. Eligible buyers can pay in naira, use an international card (charged in NGN, with an indicative CBN USD estimate when available), or choose an enabled cryptocurrency. Do not reuse USD draft amounts as naira.

Invoice and storefront checkout use `crypto_assets` to offer BTC on Bitcoin and USDC or USDT on Ethereum. A reservation locks the coin and network. Display `estimated_units` to eight decimal places for BTC and six for USDC or USDT. Only show an address for matching `awaiting_deposit` instructions. Legacy USDT invoices retain exact-input checkout, not an estimate.

Historical `currency: "USDT"` invoices use integer cents for final line prices and total. Two units at 50.25 use `unit_price: 5025`, `quantity: 2`, `amount: 10050`. List, detail and public responses use the same units. Never sum these cents into fiat reports; settlement reporting must use server-converted NGN.

The shared `/pay/{invoiceId}` page uses `usdt_checkout_available` or `usdt_checkout_reserved`. `POST /public/invoices/{invoiceId}/usdt` must return `awaiting_deposit`, `chain: "ethereum"`, an address and exact `estimated_usdt_units: 100500000` for this example (cents × 10,000). The buyer sends exactly 100.50 USDT; the seller’s protection fee is deducted after NGN conversion. No fiat fallback. NGN/USD invoices retain their existing units and quote behavior. Storefront checkout is independent.
