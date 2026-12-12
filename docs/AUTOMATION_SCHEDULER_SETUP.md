# STOCKPULSE — Scheduled cloud automations

The cloud automation Edge Function supports two entry points:

- Authenticated manual execution from STOCKPULSE.
- A server-to-server scheduled invocation authenticated with `x-cron-secret`.

This repository workflow invokes the cloud runner every day at **06:00 UTC** and can also be started manually from GitHub Actions. It scans every organization that has a cloud workspace snapshot. The runner creates exception tasks; it does not autonomously send supplier emails or approve purchase orders. Those actions remain behind the human approval flow.

## One-time setup

1. The `run-automations` Edge Function is already deployed and ACTIVE in the connected Supabase project. Redeploy only after changing its source:

   ```bash
   supabase functions deploy run-automations --no-verify-jwt
   ```

2. Generate a long random secret locally. Do not commit it or paste it into application code:

   ```bash
   openssl rand -hex 32
   ```

3. Set the same secret in Supabase Edge Function secrets through the dashboard. The deployment connector does not provide a secret-write operation:

   ```bash
   supabase secrets set AUTOMATION_CRON_SECRET=YOUR_GENERATED_SECRET
   ```

   Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` to deployed Edge Functions. Never expose the service-role key in the browser or GitHub workflow.

4. In the GitHub repository, open [Settings → Secrets and variables → Actions](https://github.com/jaimefg19034/StockPulse/settings/secrets/actions) and add:
   - `SUPABASE_URL`: the project URL, for example `https://your-project-ref.supabase.co`.
   - `AUTOMATION_CRON_SECRET`: exactly the same random secret configured in Supabase.

5. Open **Actions → STOCKPULSE scheduled automation engine → Run workflow** to perform the first scheduler test. Confirm the run succeeds and that the organization's cloud task queue receives tasks from its uploaded workspace snapshot.

## Runtime behaviour and safeguards

- Scheduled runs use a UTC-day idempotency key, so retrying the same daily run does not create duplicate tasks.
- The Edge Function checks the cron secret before allowing service-role execution across organizations.
- Organizations without a cloud workspace snapshot are skipped and reported; upload a snapshot before expecting detections.
- The workflow fails visibly when secrets are missing or the Edge Function returns a non-2xx response.
- GitHub scheduled workflows are best-effort and may start later than the scheduled time. Use the manual workflow dispatch to test or recover a missed run.
- A successful workflow means the endpoint returned successfully; inspect the response and STOCKPULSE task queue to confirm that organizations were scanned.

## Current scope

The scheduled runner detects replenishment risk, overdue purchase orders, declared supplier risk, excess stock and incomplete product data. It creates reviewable tasks. It does **not** create or send purchase orders, send supplier emails without approval, or guarantee external integrations. Those actions need their own connected providers, permissions, idempotency and end-to-end tests.


## Hourly external integration sync

A separate workflow, `.github/workflows/stockpulse-integration-sync.yml`, runs hourly at minute 15 and can be dispatched manually. It synchronizes connected WooCommerce, Shopify and Google Sheets sources before the daily operational scan, when the two schedules align. It uses the same `SUPABASE_URL` and `AUTOMATION_CRON_SECRET` repository secrets. The integration-hub Edge Function is deployed with gateway JWT verification disabled solely to accept this scheduled request; all normal app requests still require a valid Supabase user JWT and organization membership, while scheduled requests must present the matching cron secret.
