# SasPay checkout

Set `SASPAY_API_KEY` in `backend/.env` (or in the backend deployment's secret manager). Keep the key server-side; do not add it to React environment variables.

## PayPal checkout

Set `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, and `PAYPAL_MODE` in `backend/.env`. Use `sandbox` during development and change to `live` only when the live credentials and checkout have been confirmed. Both credentials stay on the backend. The backend creates PayPal Orders, redirects the customer to PayPal for approval, then captures and verifies the amount and currency when PayPal returns them to the app.

Before enabling PayPal in a deployment, apply the backend migrations with `python manage.py migrate`. PayPal order creation stores each order in `billing.PayPalPayment`; the production database must have this table.

Email, website, hosting, VPS, and approved catalogue offers are priced in XAF. PayPal order amounts use USD: the backend uses the latest available EUR/USD reference rate and the BEAC fixed parity of 655.957 XAF per EUR, then rounds the USD amount to cents. Domain checkout stays in USD. If the rate provider is unavailable, PayPal checkout is stopped rather than using a stale or guessed conversion.

PayPal captures are saved in `billing.PayPalPayment`. A completed capture confirms that money was received, but the app still does not provision the purchased service or register a domain automatically. Keep service activation manual until the fulfilment workflow is implemented.

If saving a new PayPal order fails, checkout returns `503` with code `paypal_order_persistence_failed` and logs the database exception. The approval link is not returned to the browser, so the customer cannot approve that order; restore database availability before retrying.

## Professional email

The email-plan buttons call the authenticated `POST /api/billing/email/checkout/` endpoint with a plan SKU. The backend determines the XAF amount from its server-side plan list and creates a SasPay hosted checkout session. The browser never supplies the amount.

## Domains

Domain checkout requires a signed-in customer. The backend checks availability and calculates the amount again before creating a SasPay hosted checkout session. It sends the domain search provider's price plus the existing 15% markup in USD.

## Completion and provisioning status

The current app does not yet verify a completed SasPay transaction or activate a paid email plan or register a domain. A return from hosted checkout is therefore only a return to the site, not proof of payment or service activation. Implement and test server-side transaction verification (for example, a provider-signed webhook or status lookup) before enabling production fulfilment.
