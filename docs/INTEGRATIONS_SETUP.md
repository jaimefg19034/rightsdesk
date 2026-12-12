# STOCKPULSE integrations — deployment and operating guide

This guide covers the first two server-side connectors: WooCommerce (read-only catalog, stock and order import) and Slack (operational notifications). The UI is not evidence that a connector is live: the database migration, Edge Functions, encryption secret and a real test must all succeed.

## Security model

- Third-party credentials are accepted only by the authenticated `integration-hub` Edge Function.
- The browser never receives stored credentials. `integration_credentials` has RLS enabled, no grants to `anon` or `authenticated`, and is accessed by trusted Edge Functions using the server key.
- Each credential document is encrypted with AES-256-GCM using `INTEGRATION_ENCRYPTION_KEY`. The key is never stored in Git or in a browser.
- WooCommerce keys must be created with **Read** permission. STOCKPULSE calls only GET endpoints; it does not create, edit or cancel store orders.
- Slack sends a test message only after the user presses **Enviar prueba**. The automation engine sends an alert only when it creates new cloud tasks.
- Store sync updates the versioned STOCKPULSE cloud snapshot. It does not silently overwrite the current browser workspace; users must explicitly download the new snapshot.
- Snapshot writes use optimistic version checking. A concurrent edit aborts the sync rather than overwriting newer data.
- The connector currently imports up to 500 products and 500 orders per sync. Larger stores stop with an explicit limit error rather than silently importing a partial page set.

## Deployment prerequisites

The Supabase project currently exists, but database access returned PostgreSQL authentication error `28P01` while listing migrations and applying DDL. Therefore the migration and functions have **not** been confirmed as deployed.

1. Restore working database access in the Supabase project dashboard and confirm that the core STOCKPULSE migrations are present:
   - `202612070001_stockpulse_saas_core.sql`
   - `202612070002_cloud_workspace_and_members.sql`
   - `202612070003_snapshot_concurrency_control.sql`
   - `202612070004_organization_business_profiles.sql`
2. Apply `supabase/migrations/202612120001_secure_integration_credentials.sql`.
3. Generate a 32-byte encryption key and base64 encode it, for example:
   ```sh
   openssl rand -base64 32
   ```
4. Add the result as the Supabase Edge Function secret `INTEGRATION_ENCRYPTION_KEY`. Never commit the value or paste it into browser configuration.
5. Deploy:
   ```sh
   supabase functions deploy integration-hub
   supabase functions deploy run-automations --no-verify-jwt
   ```
   Keep JWT verification enabled for `integration-hub`. The function validates the user's session and organization role itself as a second check.
6. Confirm the deployment and check the Edge Function logs before testing with a real store.

## Connect WooCommerce

1. In WordPress/WooCommerce, open **WooCommerce → Settings → Advanced → REST API**.
2. Create a key for a dedicated integration user with **Read** permission only.
3. In STOCKPULSE, enter the HTTPS store URL, Consumer Key and Consumer Secret.
4. **Verificar y conectar** makes a read-only request to the products endpoint. A successful response saves encrypted credentials.
5. **Sincronizar** imports product names, SKUs, stock quantities (where stock management is enabled), prices, and completed/processing order line sales history. It recalculates a 30-day daily-demand baseline where imported sales exist.
6. Review the sync result and cloud snapshot version. Download the cloud snapshot explicitly to bring the changes into the current browser.

If a SKU is absent, STOCKPULSE assigns a stable `WC-<product id>` fallback. New product costs and supplier/lead-time values are not guessed; they remain zero/blank and should be completed in STOCKPULSE before cost or replenishment decisions rely on them.

## Connect Slack

1. Create a Slack app in the target workspace.
2. Enable **Incoming Webhooks**, install the app and create a webhook for the intended channel.
3. Paste the webhook URL into STOCKPULSE and save it.
4. Press **Enviar prueba** to verify the channel. This sends one explicit test message.
5. Once connected, the cloud automation engine posts a short summary only when a run creates new tasks. Failed Slack delivery is recorded on the connection and does not fail the operational scan.

## Current limitations and next connectors

- Shopify, Microsoft Teams, Google Sheets, Xero and QuickBooks are planned, not live.
- WooCommerce is currently read-only. Purchase-order creation, stock adjustments and fulfilment actions are not sent back to WooCommerce.
- Sync is manual on demand at present; scheduled sync, webhook-triggered sync, incremental cursors and conflict resolution are future work.
- No OAuth app registration or public marketplace listing has been completed.
- The encryption key must be backed up securely. Rotating it requires a controlled re-encryption of existing credentials before the old key is retired.

## Acceptance checks before calling this production-ready

- Migration applied and schema verified in the target Supabase project.
- `integration-hub` and `run-automations` deployed successfully.
- Secret configured; no credential appears in browser network responses, application logs or database client reads.
- WooCommerce read-only key passes connection test; invalid key, wrong domain, private DNS and non-HTTPS URLs are rejected.
- Sync imports known SKUs and order lines once, preserves manual fields, updates snapshot version, and refuses a concurrent snapshot change.
- Slack test message arrives in the selected channel.
- A cloud automation run with a connected Slack channel sends one alert for newly created tasks; duplicate runs do not send a second alert.
- Disconnect deletes encrypted credentials and disables further sync.
