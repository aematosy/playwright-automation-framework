# Known issues

**English** · [Español](es/KNOWN_ISSUES.md)

Limits of the example sites and of the environment, with what is known about each. Back to the [README](../README.md).

## Environment

- **Firefox and `Target crashed` (macOS, 6 December 2026).** 48 of 48 attempts failed when creating the context or the page, even with a single worker. With the same Firefox and the same version of Playwright, on 25 December it passed locally and in CI. Between both dates macOS went from 27.2.1 to 27.3 and was restarted, so the likely cause is the system, not the tests. Which of the two fixed it is not proven. If it comes back, restart the machine before looking into the tests.
- **The example sites are public.** If one is down or slow, its tests can fail.

## orangehrm

- **It is a shared demo.** Someone else can delete data in the middle of a test, so the CI only runs it when chosen by hand (`CI_AUTO=false`). It also seems to reset on the hour: on 26 December at 15:00 it closed every session and went from 137 to 97 employees. If many tests fail at once with "Session Expired", check the time and repeat.
- **It has known defects**, marked with `knownDefect()` in [defects.spec.ts](../tests/orangehrm/defects.spec.ts), [faults.spec.ts](../tests/orangehrm/faults.spec.ts) and [access.spec.ts](../tests/orangehrm/auth/access.spec.ts). If they are fixed, the test will say so. Its accessibility problems are in [accessibility.spec.ts](../tests/orangehrm/accessibility.spec.ts).

## restful-booker

- **It answers 500** when creating an incomplete booking. The test marks it with `knownDefect()`.

## the-internet

- **The captions of `/hovers` cannot be reached with the keyboard:** Tab skips the figures, so their names and links only appear with the mouse. The test marks it with `knownDefect()` in [hovers.spec.ts](../tests/the-internet/ui/hovers.spec.ts).
- **The list of `/dropdown` has no accessible name.** It is declared as a known problem in [accessibility.spec.ts](../tests/the-internet/accessibility.spec.ts).

## toolshop

- **It deletes and recreates its database every hour on the hour**, with new identifiers: a test that crosses that moment can fail. Anyone can change its data, including the test customer's password, and **three wrong passwords lock the account for everyone** until the next reset. It needs `TOOLSHOP_USERNAME` and `TOOLSHOP_PASSWORD` in `.env` (on GitHub, inside the `TOOLSHOP_DOTENV` secret).
- **It has known defects**, marked with `knownDefect()`:
  - **Checkout** ([faults.spec.ts](../tests/toolshop/checkout/faults.spec.ts)): double-clicking Confirm places two orders, a failed confirmation does not tell the customer, and autofill changes the street already typed.
  - **Orders through the API** ([invoices.spec.ts](../tests/toolshop/api/invoices.spec.ts)): you can buy an empty cart, one already bought or an out-of-stock product, and a rejected order leaves an invoice behind.
  - **Cart:** it goes over the limit of 99 units if you add several times ([carts.spec.ts](../tests/toolshop/api/carts.spec.ts)), and a product cannot be removed with the keyboard ([cart.spec.ts](../tests/toolshop/checkout/cart.spec.ts)).
  - **Catalogue:** a late response changes the chosen order ([home.spec.ts](../tests/toolshop/home.spec.ts)), and invalid parameters give a 500 error ([products.spec.ts](../tests/toolshop/api/products.spec.ts)).
- **Each full run leaves 6 orders**, from the test customer and paid on delivery. They cannot be deleted: they disappear on the hour. That is why `flow:verify` and `flow:mutate`, which repeat the tests, are best avoided with [purchase.spec.ts](../tests/toolshop/checkout/purchase.spec.ts) and [invoices.spec.ts](../tests/toolshop/api/invoices.spec.ts). The customer's favourites are shared too: do not launch two toolshop runs at once.
- **It shows no products behind some corporate proxies** (seen with Zscaler): they cut the HTTP `QUERY` method over HTTP/2. If it happens, set `DISABLE_HTTP2=true` in `.env`: Chromium and emulated Android will use HTTP/1.1. In Firefox and WebKit the problem remains.
