# STOCKPULSE integrations — deployment and operating guide

This guide covers five server-side connectors: WooCommerce (read-only catalog, stock and order import), Shopify (read-only product variant and stock import), Google Sheets (service-account read-only product import), Slack (operational notifications) and Microsoft Teams (workflow webhook notifications). The UI is not evidence that a connector is live: the database migration, Edge Functions, encryption secret and a real test must all succeed.

## Security model

- Third-party credentials are accepted only by the authenticated `integration-hub` Edge Function.
- The browser never receives stored credentials. `integration_credentials` has RLS enabled, no grants to `anon` or `authenticated`, and is accessed by trusted Edge Functions using the server key.
- Each credential document is encrypted with AES-256-GCM using `INTEGRATION_ENCRYPTION_KEY`. The key is never stored in Git or in a browser.
- WooCommerce keys must be created with **Read** permission. STOCKPULSE calls only GET endpoints; it does not create, edit or cancel store orders.
- Slack and Microsoft Teams send a test message only after the user presses **Enviar prueba**. The automation engine sends automated exception notifications to both connected Slack and Teams channels when it creates new tasks.
- Store sync updates the versioned STOCKPULSE cloud snapshot. It does not silently overwrite the current browser workspace; users must explicitly download the new snapshot.
- Snapshot writes use optimistic version checking. A concurrent edit aborts the sync rather than overwriting newer data.
- WooCommerce imports up to 500 products and 500 orders per sync. Shopify currently imports the first page (up to 250 products / variants) and does not import historical orders or sales. Larger Shopify catalog pagination is still pending.

## Deployment prerequisites

Deployment status (12 Dec 2026): the core migrations and `secure_integration_credentials` migration are present in the connected Supabase project; `integration-hub` (gateway JWT verification disabled so it can accept scheduled calls; the function validates user JWTs itself and requires `AUTOMATION_CRON_SECRET` for scheduled sync) and `run-automations` (JWT verification disabled, with its own cron-secret check) are deployed and ACTIVE. The credential table was verified with RLS enabled, no SELECT for `anon` or `authenticated`, and SELECT reserved for `service_role`. The encryption secret and provider-specific credentials still need to be configured and tested before any external connection can be called operational.

1. Confirm the already-applied core STOCKPULSE migrations are present:
   - `202612070001_stockpulse_saas_core.sql`
   - `202612070002_cloud_workspace_and_members.sql`
   - `202612070003_snapshot_concurrency_control.sql`
   - `202612070004_organization_business_profiles.sql`
2. The migration `202612120001_secure_integration_credentials.sql` is already applied in the connected project. Re-apply only if deploying to a separate Supabase project.
3. Generate a 32-byte encryption key and base64 encode it, for example:
   ```sh
   openssl rand -base64 32
   ```
4. Add the result as the Supabase Edge Function secret `INTEGRATION_ENCRYPTION_KEY` in [Supabase Function Secrets](https://supabase.com/dashboard/project/jwadsnhuoiqrrmesmsth/functions/secrets). Never commit the value or paste it into browser configuration. The deployment tool used for this project does not expose a secret-write operation, so this one-time secret entry must be done in the dashboard.
5. The `integration-hub`, `run-automations` and `microsoft-oauth` functions are deployed and ACTIVE. `integration-hub` and `microsoft-oauth` have gateway JWT verification disabled because they validate user JWTs internally and also accept their respective signed/secret-protected callback paths. Redeploy only after changing their source:
   ```sh
   supabase functions deploy integration-hub
   supabase functions deploy run-automations --no-verify-jwt
   ```
   Keep the function's internal `auth.getUser()` and organization-role checks intact. Gateway JWT verification is disabled to permit the scheduled sync workflow; cron requests are accepted only with `x-cron-secret` matching `AUTOMATION_CRON_SECRET`.
6. Confirm the secret is saved, then check Edge Function logs before testing with a real store.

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

- Xero and QuickBooks still require OAuth implementations and provider app registration. Microsoft OneDrive OAuth and read-only Excel sync are implemented but require an Entra app registration and server secrets. The current Excel / CSV workflow is local file import/export, not OneDrive OAuth sync.
- WooCommerce is currently read-only. Purchase-order creation, stock adjustments and fulfilment actions are not sent back to WooCommerce.
- Commerce and Google Sheets sync can be run manually from Integraciones and are also included in an hourly GitHub Actions workflow. The workflow requires `SUPABASE_URL` and `AUTOMATION_CRON_SECRET` GitHub Actions secrets. Provider webhooks, incremental cursors and cross-system conflict resolution remain future work.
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


## Shopify and Microsoft Teams

### Shopify
1. Create a Shopify custom app in the store admin.
2. Grant only the required read scopes: `read_products` and `read_inventory`.
3. Install the app and copy its Admin API access token.
4. In STOCKPULSE → Integraciones, enter the `*.myshopify.com` domain and token.
5. The connection check calls the Shopify Admin API shop endpoint. Sync imports product variants, SKU, price and available stock into the cloud snapshot. Current limitation: first 250 products only; order/sales import and cursor pagination are not implemented.

### Microsoft Teams
1. Create an incoming webhook using Teams Workflows for the target channel.
2. Paste the generated HTTPS webhook URL in STOCKPULSE → Integraciones.
3. Use **Enviar prueba** from the connection list.
4. When a cloud automation run creates new exception tasks, the engine also sends a summary to the connected Teams webhook. Delivery failures are reported in the run result and do not cancel the scan.

### Still not implemented
Google Sheets uses a Google service account (not interactive OAuth) and has a read-only sync path. Excel/OneDrive requires Microsoft Graph OAuth, tenant/user consent and provider app registration. Xero and QuickBooks require OAuth, tenant/company selection and explicit accounting scopes. Do not paste access tokens or client secrets into support chat. Do not describe the latter three as available until the full OAuth lifecycle and sync paths are implemented and tested.


## Google Sheets (service account, read-only)

1. In Google Cloud Console, create a service account and generate a JSON key. Enable the Google Sheets API for the project.
2. Share the target spreadsheet with the service account's `client_email` as a Viewer.
3. In STOCKPULSE → Integraciones, paste the spreadsheet ID, range (for example `Inventory!A:Z`) and the service account JSON.
4. STOCKPULSE validates access by requesting spreadsheet metadata. The JSON key is encrypted server-side and never returned to the browser.
5. The first row in the selected range must contain headers. Required columns: `SKU`, `Nombre`, `Stock`. Optional: `Precio`, `Categoría`, `Demanda diaria`, `Plazo`.
6. Use **Sincronizar** to import up to 2,000 rows into the cloud snapshot. This is a one-way, read-only import. STOCKPULSE does not modify the source spreadsheet.

Security note: service-account JSON includes a private key. It is sent only to the authenticated Edge Function, encrypted at rest using `INTEGRATION_ENCRYPTION_KEY`, and cleared from the form after a successful connection. Never place it in a public sheet or chat.


## Scheduled synchronization

The workflow `.github/workflows/stockpulse-integration-sync.yml` requests a sync every hour and can also be started manually from GitHub Actions. It processes connected WooCommerce, Shopify and Google Sheets connections sequentially. A failure on one connection is recorded in that connection's `last_error` and does not stop the remaining providers. It uses the same `SUPABASE_URL` and `AUTOMATION_CRON_SECRET` GitHub Actions secrets as the cloud automation scheduler. The Edge Function accepts the cron path only when the header matches the server-side secret; ordinary app requests still require a valid Supabase user session and organization role.


## Microsoft OneDrive / Excel Online

The Microsoft OAuth start and callback are implemented in `supabase/functions/microsoft-oauth`. The Edge Function validates the initiating Supabase session and organization owner/admin role, stores a hashed, single-use OAuth state with a 10-minute expiry, exchanges the authorization code server-side, and encrypts access/refresh tokens using the same AES-256-GCM key as other integrations.

### Microsoft Entra setup

1. Register a web application in Microsoft Entra ID.
2. Add this exact redirect URI as a Web redirect: `https://<SUPABASE_PROJECT_REF>.supabase.co/functions/v1/microsoft-oauth`. If you set `MICROSOFT_REDIRECT_URI`, it must match this registered URI exactly.
3. Add delegated Microsoft Graph permissions: `User.Read` and `Files.Read`. The application also requests `offline_access` so it can refresh tokens without asking the user to sign in each hour.
4. Create a client secret and configure these Supabase Function Secrets: `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT_ID` (optional; defaults to `common`), `MICROSOFT_REDIRECT_URI` (optional if using the default), and `APP_BASE_URL` (the exact public STOCKPULSE app URL to return to).
5. Keep `INTEGRATION_ENCRYPTION_KEY` configured. Never put Microsoft client secrets in browser code or GitHub source.
6. In STOCKPULSE → Integraciones, enter the path of a workbook in the signed-in user's OneDrive, for example `STOCKPULSE/Inventario.xlsx`, then authorize Microsoft.
7. The first worksheet is selected by default; a worksheet name can be specified. The default import range is `A1:Z2001`. Required headers: `SKU`, `Nombre`, `Stock`. Optional: `Precio`, `Categoría`, `Demanda diaria`, `Plazo`.
8. Sync downloads the original workbook with the delegated `Files.Read` permission and parses it server-side. It is read-only, supports `.xlsx` and `.xlsm`, and enforces a 15 MB file limit and 2,000 data-row limit. STOCKPULSE never writes to the source workbook.
9. Access tokens are refreshed server-side. Revoked consent or an expired/revoked refresh token is reported on the connection; disconnect and authorize again to recover.

The implementation deliberately downloads the file rather than using Microsoft Graph's Excel worksheet range APIs: those specific workbook endpoints currently document `Files.ReadWrite` as their least-privileged delegated scope, while the file-content download supports a read-only scope. This preserves the connector's read-only permission model.
