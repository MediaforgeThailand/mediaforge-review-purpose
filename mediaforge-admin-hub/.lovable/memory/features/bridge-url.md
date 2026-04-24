---
name: Bridge URL config
description: BRIDGE_URL uses MAIN_BRIDGE_URL env var, never hardcoded
type: feature
---
All 5 edge functions (admin-api, generate-stripe-link, get-payment-code, redeem-demo, stripe-webhook) read BRIDGE_URL from `Deno.env.get("MAIN_BRIDGE_URL")` and throw if missing. Never hardcode the bridge URL.
