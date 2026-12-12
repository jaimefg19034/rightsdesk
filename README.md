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

A Supabase multi-tenant foundation and cloud automation functions exist in the repository, but no live Supabase project has been provisioned and the migrations/functions/secrets are not deployed. Stripe, Resend and external integrations are not configured. Do not treat cloud persistence, email, billing or integrations as active until those services are configured and tested.

## Product thesis

The opportunity is not another generic inventory tracker. STOCKPULSE aims to make day-to-day operations more proactive: detect a late supplier delivery, identify a stockout risk, explain the evidence, prepare the next action and track it through to resolution. Start with one reliable spreadsheet-first purchasing workflow before expanding integrations.

## Validation before commercialization

Interview wholesalers, distributors and product-business operators; observe their real purchasing and supplier-follow-up workflows; test anonymized workbooks with permission; recruit 2–3 design partners and seek at least one paid pilot. Measure time-to-first-action, false positives, task acceptance, purchase recommendation acceptance and time saved. Do not claim product-market fit, savings or prevented stockouts until measured.

## Company and CEO

The CEO and operating responsibilities are mapped in the MVP plan. No fictional executive appointments are made. Roles will initially be responsibilities held by the founder/advisors, and formal company/legal/payment decisions require adult/guardian support because the founder is a minor.

## Archived directions

SPARK and LEADBACK are retained as historical hypotheses, not active products.