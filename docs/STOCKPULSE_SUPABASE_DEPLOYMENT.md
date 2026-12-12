# STOCKPULSE — Supabase, Edge Functions, Stripe and deployment

This runbook describes the current connected environment and the steps remaining before a controlled pilot.

## Current connected environment — 8 December 2026

- Supabase project: `StockPulse`, ref `jwadsnhuoiqrrmesmsth`, region `eu-west-1`, status `ACTIVE_HEALTHY`.
- PostgreSQL 17.12.
- 21 ordered migrations applied and recorded, including the operator purchase-receipt permission correction.
- 27 public tables, all with RLS enabled; 107 policies, including 52 restrictive member-permission policies.
- Explicit Data API grants: `authenticated` has the intended privileges on 21 application tables; six internal quota/usage/permission-reservation tables have no direct browser grants; `anon` has no grants on public tables.
- 26 active SECURITY DEFINER functions have the pinned search path `pg_catalog, public, auth, pg_temp`; none are executable by `anon`, 19 application RPCs are executable by `authenticated` with internal authorization checks, and seven remain service-role/trigger-only.
- Member permission controls and permission audit reader are installed.
- The database is intentionally empty of customer organizations, users, inventory, subscriptions and activity. It contains only four plan-limit seed rows.
- No Edge Functions are deployed, no provider secrets are configured, no Stripe payments have been processed and no Resend emails have been sent.
- The connected project is the live schema target authorized for this development rollout. Do not treat it as a production environment for customer data until the remaining acceptance tests and deployment checks below pass.

**Important:** Do not rerun these 21 migrations on this already-initialized project. For a fresh project, apply the exact migration list in section 2 once, in ascending order.

## 1. Project provisioning

The development project already exists. For a separate fresh environment, create a Supabase project in the intended region, copy its Project URL and publishable/anon key, configure Auth Site URL and Redirect URLs, and keep the service-role key exclusively on the server.

Keep development, staging and production projects separate. Never point a local CLI command at production by relying on an implicit default; use `supabase link --project-ref <exact-ref>` and verify the project ref before every schema or deployment operation.

## 2. Apply migrations in order

The connected project has these 21 migrations applied:

1. `202612070001_stockpulse_saas_core.sql`
2. `202612070002_cloud_workspace_and_members.sql`
3. `202612070003_snapshot_concurrency_control.sql`
4. `202612070004_organization_business_profiles.sql`
5. `202612080001_automation_approval_and_execution_ledger.sql`
6. `202612080002_atomic_automation_execution_claim.sql`
7. `202612080003_automation_execution_reconciliation.sql`
8. `202612080004_server_authoritative_automation_entitlements.sql`
9. `202612080005_automation_usage_summary_rpc.sql`
10. `202612080006_organization_seat_entitlements.sql`
11. `202612080007_security_definer_search_path_hardening.sql`
12. `202612080008_plan_feature_entitlements.sql`
13. `202612080009_command_center_summary.sql`
14. `202612080010_member_permissions.sql`
15. `202612080011_member_permission_rpc_enforcement.sql`
16. `202612080012_analytics_permission_defaults.sql`
17. `202612080013_reharden_replaced_privileged_rpcs.sql`
18. `202612080014_foreign_key_indexes.sql`
19. `202612080015_permission_audit_foreign_key_indexes.sql`
20. `202612080016_member_permission_audit_reader.sql`
21. `202612080017_purchase_receipt_permission_transition.sql`

For a **new empty project only**, apply all 21 files exactly once in the order above. On the existing connected project, apply only migration 017 after reviewing it and verifying that migrations 001–016 are already recorded. Verify the migration history and table/RLS counts before continuing.

The schema covers tenant organizations and memberships, inventory/purchasing ledgers, cloud snapshots, automation runs/tasks/approvals/executions/reconciliation, server-side plan limits and usage, seat reservations, feature entitlements, the command-centre summary, individual member permission overrides, audit history and hardened privileged RPCs. All 27 public tables have RLS enabled. The connected project explicitly grants Data API access to the 21 application tables that require it; internal quota, usage and permission-control tables remain ungranted to browser roles, and anon has no public-table grants. This matters because Supabase changed new-project Data API exposure defaults in October 2026. The 21 migration files are the source of truth and are applied to the connected project. Review their SQL before applying them to any other environment.

## 3. Configure local client connection

Open STOCKPULSE → SaaS & Conexiones. Enter:
- Project URL: `https://<project-ref>.supabase.co`
- Publishable/anon key: the public browser key from Project Settings → API.

The key is stored in this browser only. It is not a service-role key. RLS is the security boundary. Create the first account and choose the company name and business type in the onboarding step. If email confirmation is enabled, verify the address and sign in; the company profile is retained in Supabase Auth metadata until the organization is created. The organization profile is then stored in the database and applied to the workspace modules. Existing users can create an organization with its type or update the active organization profile as an owner/admin. Upload local data explicitly after checking it.

## 4. Configure Edge Function secrets

Set secrets in the connected Supabase project only after the final frontend origin and provider accounts are known. Never commit actual values or paste service-role/provider secrets into GitHub, browser code or chat.

| Secret | Required by | Purpose |
|---|---|---|
| `SUPABASE_URL` | All functions | Project API URL |
| `SUPABASE_ANON_KEY` | Authenticated browser-facing functions | Validates user JWT through Auth |
| `SUPABASE_SERVICE_ROLE_KEY` | Server functions only | Privileged database/Auth operations; never browser |
| `APP_BASE_URL` | Browser-facing functions | Exact canonical frontend origin, including scheme, no trailing slash |
| `AUTOMATION_CRON_SECRET` | Scheduled automation | Long random server-to-server secret |
| `STRIPE_SECRET_KEY` | Checkout, portal, webhook | Stripe test key first |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook | Signature verification secret |
| `STRIPE_PRICE_STARTER` | Checkout | Stripe recurring Price ID |
| `STRIPE_PRICE_GROWTH` | Checkout | Stripe recurring Price ID |
| `STRIPE_PRICE_SCALE` | Checkout | Stripe recurring Price ID |
| `RESEND_API_KEY` | Supplier email | Resend API key |
| `FROM_EMAIL` | Supplier email | Sender address on a verified domain |

Supabase injects the project URL and keys into Edge Function environments in standard deployments; explicitly verify the available names in the deployed runtime before adding duplicate secrets. The runbook lists the names the code reads so the deployment can be audited. CLI v3 requires explicit `--remote` on database commands and explicit hosted-mutation confirmation in unattended scripts (`--yes`); never run a database command against the linked project by accident.

**Safe first deployment:** configure only the platform-provided Supabase values and `APP_BASE_URL`, then deploy/test `invite-member` and manual `run-automations`. Do not deploy the email or Stripe flows until their provider secrets, test-mode accounts, verified sender/domain and test price IDs are configured. A missing provider secret must not be replaced with a fake value.

## 5. Deploy functions

Install Supabase CLI, inspect the installed version/help, and link the exact project before deploying. Supabase CLI v3 is now the default release: local database commands target the local stack unless `--remote` is passed, and hosted mutations ask for confirmation. Edge Function deploy commands are remote-only, but still pass the explicit project ref to avoid ambiguity. See the [CLI v3 migration guide](https://supabase.com/docs/guides/local-development/cli/migrating-to-v3) and [deploy documentation](https://supabase.com/docs/guides/functions/deploy).

```bash
supabase --version
supabase functions deploy --help
```

Then deploy:

```bash
supabase login
supabase link --project-ref <project-ref>
supabase secrets set SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... APP_BASE_URL=...
supabase functions deploy invite-member --remote=<project-ref>
supabase functions deploy create-checkout-session --remote=<project-ref>
supabase functions deploy create-portal-session --remote=<project-ref>
supabase functions deploy send-supplier-email --remote=<project-ref>
supabase functions deploy stripe-webhook --no-verify-jwt --remote=<project-ref>
supabase functions deploy run-automations --no-verify-jwt --remote=<project-ref>
```

Set the additional Stripe/Resend/cron secrets before testing those features. `run-automations` has gateway JWT verification disabled because it supports both a server-to-server cron secret and a manually authenticated user route; the function itself validates the user JWT and `automation.run` permission. `stripe-webhook` has gateway JWT verification disabled only because Stripe authenticates requests with its signed webhook payload; the function verifies `stripe-signature` cryptographically. All other listed functions retain gateway JWT verification. Confirm function logs contain no secrets.

## 6. Stripe billing

1. Create three recurring EUR prices in Stripe: Starter, Growth and Scale.
2. Set the three `STRIPE_PRICE_*` secrets to their Price IDs.
3. Configure a webhook endpoint at `https://<project-ref>.supabase.co/functions/v1/stripe-webhook`.
4. Subscribe to `checkout.session.completed`, `customer.subscription.updated` and `customer.subscription.deleted`.
5. Store the webhook signing secret as `STRIPE_WEBHOOK_SECRET`.
6. Test checkout, renewal, cancellation and portal access in Stripe test mode before switching to live mode.

The proposed 29/79/199 EUR prices in the UI are hypotheses for customer validation, not published offers. The server uses Stripe Price IDs; it never trusts an amount supplied by the browser.

## 7. Scheduled automation

1. Set `AUTOMATION_CRON_SECRET` as an Edge Function secret.
2. Enable pg_cron, pg_net and Vault in Supabase.
3. Add Vault secrets named `stockpulse_functions_url` and `stockpulse_automation_cron_secret`.
4. Run `supabase/schedules/stockpulse-daily-automation.sql`.
5. Inspect Edge Function logs and the `automation_runs` / `automation_tasks` tables.

The current scheduled worker is configured for 06:15 UTC daily (cron expression `15 6 * * *`) and reads the latest organization workspace snapshot once per day. It creates explainable tasks for replenishment, overdue orders, supplier reliability and excess stock. It does not create purchase orders or send supplier messages automatically. Email sending requires a task to be approved by a user.

## 8. Email follow-up

Verify a sending domain with Resend and set `RESEND_API_KEY` and `FROM_EMAIL`. A user with an eligible organization role must approve a late-delivery task before the send action is available. The Edge Function checks the task status and uses the supplier email captured in the approved task evidence. Review legal requirements, opt-out handling and customer consent before production use.

## 9. Current product boundaries

- Cloud sync is an explicit versioned JSON snapshot per organization. It is not yet a full bidirectional sync of every normalized relational table.
- Existing browser modules still operate on local workspace state. Downloading a cloud snapshot replaces that browser's local workspace after confirmation. Service customers, projects and service invoices are stored in that same workspace snapshot; the browser initializes the new collections when opening older snapshots. Service invoices can be linked to partial treasury collections, but this remains an operational receivables register rather than fiscal invoicing or statutory accounting.
- The scheduled automation worker uses the cloud snapshot, not an external ERP connector.
- Excel/CSV import is available. Shopify, WooCommerce, Xero, QuickBooks, Slack and generic API connectors are roadmap items, not live integrations.
- Forecasting is an explainable moving-average baseline with bounded trend adjustment, not a validated machine-learning model.
- Stripe checkout and Resend email require secrets and external configuration.
- The connected development schema has passed rollback-only SQL smoke tests for tenant isolation, viewer write denial, operator permission revocation, audit-reader authorization, role-ceiling enforcement and the purchase-order receipt status trigger. Catalog verification also confirms that operator defaults include `purchasing.receive=true`, `inventory.manage=true` and `purchasing.manage=false`; authenticated can execute the guarded receipt RPC but cannot write receipt rows directly, and anon cannot execute either stock or receipt RPC. That focused trigger test confirmed `purchasing.receive=true` and `purchasing.manage=false`: the operator could move an approved purchase order to `partially_received`, while an unrelated order-management status change was rejected. It did **not** execute the complete `receive_purchase_order_line()` RPC. Source audit confirms that the full RPC also calls `apply_stock_movement()`, which requires `inventory.manage`; the operator role currently has that permission by default, but an override that revokes it will block accepted-stock posting. Full receipt integration and the five-role Auth matrix remain outstanding. All synthetic rows from the trigger test were rolled back.
- Test multi-tenant isolation with at least two real test organizations and all five roles before inviting real companies.


## 10. Organization onboarding and workspace profiles

The signup flow captures the company name and one operating profile: services, professional services/consulting, technology/software, physical retail, ecommerce, wholesale/distribution, manufacturing, hospitality, construction, healthcare/wellness or other. Signup stores these values as Supabase Auth user metadata so the onboarding can resume after email confirmation. On first authenticated session, the client creates the organization through the validated `create_organization(name, slug, business_type)` RPC. The organization stores `business_type`; it is not inferred from the user's browser.

Owners/admins can change the active organization's profile through `update_organization_profile`. The current browser workspace applies profile visibility and persists the profile in cloud snapshots. Service and professional-services profiles hide the physical inventory, purchasing, supplier and stock-demand modules; product businesses retain them. The current profile mapping is a first modularization step, not a complete feature-entitlement system. The business-profile migration is already applied in the connected project; apply the full migration sequence above in any fresh environment.
