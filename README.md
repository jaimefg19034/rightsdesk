# STOCKPULSE — Operations Intelligence

**Status:** functional prototype and SaaS foundation in development; customer demand is not yet validated.
**Budget target:** 0 € for the prototype. Demo records are fictional.

STOCKPULSE is an **operations intelligence and exception-automation workspace** for wholesalers, distributors and product businesses. It turns spreadsheet and operational data into prioritized, explainable work: what is at risk, why it matters, what should happen next, who must approve it and whether the issue was resolved.

The product loop is **detect → explain → recommend → approve → execute → verify**. Inventory remains the data foundation, not the commercial headline.

It is not a replacement for POS, accounting, ecommerce or ERP systems. The initial wedge is spreadsheet-first purchasing and supplier-exception management.

## Start here
- [Product strategy and scope](docs/STOCKPULSE_PRODUCT_STRATEGY.md)
- [Product execution, QA and validation plan](docs/PRODUCT_EXECUTION_PLAN.md)
- [Open the functional demo source](prototype/stockpulse/index.html)
- [Customer research, competition and validation](research/STOCKPULSE_CUSTOMER_RESEARCH.md)
- [MVP specification](product/STOCKPULSE_MVP.md)
- [CEO and company operating model](company/OPERATING_MODEL.md)
- [Build and validation board](TASKS.md)
- [Scheduled cloud automation setup](docs/AUTOMATION_SCHEDULER_SETUP.md)
- [External integrations setup and security](docs/INTEGRATIONS_SETUP.md)
- [Excel workflows and workbook templates](docs/EXCEL_WORKFLOWS.md)

## Demo and current capabilities

Open prototype/stockpulse/index.html in a browser. The standalone prototype uses fictional seed data and browser-local storage. The command centre prioritizes operational exceptions and automation over inventory KPIs.

The workspace includes transparent local operational rules for replenishment risk, overdue deliveries, supplier risk, excess stock and incomplete product data. The product direction is modular: a shared operations, automation and financial core, with inventory, warehouses, purchasing and supplier workflows as specialist capabilities for product businesses. It also includes a task queue, scan history, review/approval states and supplier follow-up drafts. Local drafts are not sent automatically.

Purchasing recommendations and purchase-order/receipt workflows with human review; supplier, sales, demand, insights and a real map view when verified coordinates are supplied; inventory detail; CSV/XLSX imports and exports; validation; audit history; and a supporting scenario simulator are retained.

The demand baseline is transparent and is not a validated machine-learning forecast. The local prototype stores its data in this browser.

A Supabase multi-tenant foundation and cloud automation functions exist in the repository. A daily GitHub Actions scheduler is prepared, but it is not operational until the database migrations are applied, the `run-automations` Edge Function is deployed, and the `SUPABASE_URL` and `AUTOMATION_CRON_SECRET` GitHub Actions secrets are configured as documented in [the scheduler setup guide](docs/AUTOMATION_SCHEDULER_SETUP.md). Cloud persistence, scheduled execution, email, billing and external integrations must not be presented as live until each service is configured and tested. External connectors implemented in code include WooCommerce (read-only catalog, stock and order import), Shopify (read-only product/variant and stock import), Google Sheets (service-account read-only product import), Slack and Microsoft Teams (test messages plus cloud exception notifications). They require the secure credential migration, the `integration-hub` Edge Function, and the `INTEGRATION_ENCRYPTION_KEY` secret before they can be used. See [the integrations setup guide](docs/INTEGRATIONS_SETUP.md). Microsoft OneDrive delegated OAuth and read-only Excel sync are implemented but require Entra app registration and server secrets. Xero and QuickBooks still require OAuth implementations and provider app registration. All connectors require real provider credentials and end-to-end testing before being treated as production-ready.

## Product thesis

The opportunity is not another generic inventory tracker. STOCKPULSE aims to make day-to-day operations more proactive: detect a late supplier delivery, identify a stockout risk, explain the evidence, prepare the next action and track it through to resolution. Start with one reliable spreadsheet-first purchasing workflow before expanding integrations.

## Validation before commercialization

Interview wholesalers, distributors and product-business operators; observe their real purchasing and supplier-follow-up workflows; test anonymized workbooks with permission; recruit 2–3 design partners and seek at least one paid pilot. Measure time-to-first-action, false positives, task acceptance, purchase recommendation acceptance and time saved. Do not claim product-market fit, savings or prevented stockouts until measured.

## Company and CEO

The CEO and operating responsibilities are mapped in the MVP plan. No fictional executive appointments are made. Roles will initially be responsibilities held by the founder/advisors, and formal company/legal/payment decisions require adult/guardian support because the founder is a minor.

## Archived directions

SPARK and LEADBACK are retained as historical hypotheses, not active products.