# MediaForge Admin Hub

Internal admin panel for managing the MediaForge platform. This is a **frontend-only** React app — all backend logic lives in [mediaforge-backend](https://github.com/MediaforgeThailand/mediaforge-backend).

## Architecture

```
Admin Hub (this repo)          Consumer App (magic-media-lab)
  Vercel: admin.mediaforge.co    Vercel: mediaforge.co
        |                              |
        +------------------------------+
                    |
          mediaforge-backend
          Supabase: yonnvlhgwdxkuirhdfaz (ap-southeast-1)
```

## Tech Stack

- **Framework:** React + Vite + TypeScript
- **UI:** Tailwind CSS + shadcn/ui
- **Auth:** Supabase Auth (email/password)
- **API:** Supabase Edge Functions via `erp-admin-api`, `erp-affiliate-bridge`

## Pages

| Route | Page | Description |
|---|---|---|
| `/login` | LoginPage | Admin email/password login |
| `/dashboard` | DashboardPage | Overview stats |
| `/users` | UserManagementPage | User list, credits, roles |
| `/user-deep-dive` | UserDeepDivePage | Single user detail |
| `/review-queue` | ReviewQueuePage | Flow review queue |
| `/review-queue/:flowId` | FlowReviewPage | Single flow review |
| `/pricing` | PricingManagerPage | Credit costs, multipliers |
| `/subscriptions` | SubscriptionBuilderPage | Direct sales + Stripe link generation |
| `/redemption-codes` | RedemptionCodesPage | Code management |
| `/demo-links` | DemoLinksPage | Demo link management |
| `/kyc` | KycReviewPage | Partner KYC applications |
| `/partners` | Partners | Approved partners directory |
| `/payouts` | Payouts | Payout request management |
| `/commissions` | Commissions | Commission event log |
| `/fraud` | Fraud Alerts | Suspicious activity flags |
| `/audit-logs` | AuditLogsPage | Admin action history |

## Edge Functions Used

All edge functions are deployed from `mediaforge-backend`. This frontend calls:

| Function | Purpose |
|---|---|
| `erp-admin-api` | All admin CRUD (forwards to `erp-bridge`) |
| `erp-affiliate-bridge` | Partner/KYC/payout operations |
| `generate-stripe-link` | Create Stripe checkout for direct sales |
| `get-payment-code` | Lookup redemption code by Stripe session |
| `erp-stripe-webhook` | Stripe webhook for direct sales |

## Environment Variables

Set in Vercel dashboard (Project Settings > Environment Variables):

```env
VITE_SUPABASE_URL=https://yonnvlhgwdxkuirhdfaz.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<anon key from SUPABASE_CREDENTIALS.md>
```

## Development

```bash
npm install
npm run dev
```

For local development, create `.env.local`:
```env
VITE_SUPABASE_URL=http://localhost:54321
VITE_SUPABASE_PUBLISHABLE_KEY=<local anon key>
```

## Deployment

Deployed automatically via Vercel on push to `main`. The app is connected to GitHub repo `MediaforgeThailand/mediaforge-admin-hub`.
