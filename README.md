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

## Demo and current capabilities

Open prototype/stockpulse/index.html in a browser. The standalone prototype uses fictional seed data and browser-local storage. The command centre prioritizes operational exceptions and automation over inventory KPIs.

The workspace includes transparent local operational rules for replenishment risk, overdue deliveries, supplier risk, excess stock and incomplete product data. The product direction is modular: a shared operations, automation and financial core, with inventory, warehouses, purchasing and supplier workflows as specialist capabilities for product businesses. It also includes a task queue, scan history, review/approval states and supplier follow-up drafts. Local drafts are not sent automatically.

Purchasing recommendations and purchase-order/receipt workflows with human review; supplier, sales, demand, insights and a real map view when verified coordinates are supplied; inventory detail; CSV/XLSX imports and exports; validation; audit history; and a supporting scenario simulator are retained.

The demand baseline is transparent and is not a validated machine-learning forecast. The local prototype stores its data in this browser.

A Supabase project is provisioned and active (PostgreSQL 17.12, region eu-west-1). The connected development database has 21 migrations applied, 27 public tables protected by RLS, granular member permissions and a command-centre RPC. The permission trigger allows operators with receiving rights to complete approved purchase-order receipts without granting broader order-edit access. The database is intentionally empty of customer organizations and operational data. The Edge Functions are present in the repository but are not deployed; provider secrets are not configured, and Stripe, Resend and external integrations are not active. Cloud schema readiness does not mean the browser app is fully synchronized: cloud snapshots remain explicit versioned workspace snapshots. See [the current Supabase deployment runbook](docs/STOCKPULSE_SUPABASE_DEPLOYMENT.md) before deploying or using real data.

## Current engineering status

- Database: provisioned, healthy and migrated; no customer records have been added.
- Access control: tenant RLS, role ceilings, individual permission overrides and owner/admin permission audit are installed. Rollback-only SQL smoke tests have passed for core isolation and deny cases.
- CI: React build, static quality, Deno type-check and regression suites are enforced in GitHub Actions.
- Edge Functions: source and deployment contracts are in the repository; none are deployed to Supabase yet.
- Billing/email: Stripe and Resend are not configured; no real payments or emails have been sent.
- Production readiness: incomplete. The full Auth-user role matrix, concurrent quota/invitation/execution tests, provider sandbox tests, final frontend origin and deployment checks remain open.

## Product thesis

The opportunity is not another generic inventory tracker. STOCKPULSE aims to make day-to-day operations more proactive: detect a late supplier delivery, identify a stockout risk, explain the evidence, prepare the next action and track it through to resolution. Start with one reliable spreadsheet-first purchasing workflow before expanding integrations.

## Validation before commercialization

Interview wholesalers, distributors and product-business operators; observe their real purchasing and supplier-follow-up workflows; test anonymized workbooks with permission; recruit 2–3 design partners and seek at least one paid pilot. Measure time-to-first-action, false positives, task acceptance, purchase recommendation acceptance and time saved. Do not claim product-market fit, savings or prevented stockouts until measured.

## Company and CEO

The CEO and operating responsibilities are mapped in the MVP plan. No fictional executive appointments are made. Roles will initially be responsibilities held by the founder/advisors, and formal company/legal/payment decisions require adult/guardian support because the founder is a minor.

## Archived directions

SPARK and LEADBACK are retained as historical hypotheses, not active products.