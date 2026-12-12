# STOCKPULSE — Product strategy: Operations Intelligence

**Positioning:** STOCKPULSE is an operations intelligence and exception-automation workspace for product businesses. It turns disconnected operational data into prioritized, explainable work.

## The product promise

Help an operations or purchasing manager answer four questions every morning:
1. What is likely to go wrong or cost us money?
2. Why is it happening, and which source records support the signal?
3. What is the next sensible action, and what is its expected impact?
4. Who approved it, what happened, and was the issue resolved?

The product loop is **detect → explain → recommend → approve → execute → verify**. A dashboard without an action path is not enough.

## Primary workflow

Start with the purchasing and supplier-exception loop:
1. Import products, sales history, suppliers, purchase orders and receipts from CSV/XLSX.
2. Validate identifiers, units, supplier links, lead times and dates; expose missing or contradictory data.
3. Detect stockout risk, overdue deliveries, unreliable suppliers and excess stock.
4. Rank exceptions by urgency, estimated business impact and confidence in the underlying data.
5. Present a recommended next step with evidence, assumptions and source records.
6. Require human approval for purchase commitments and external supplier communication.
7. Track purchase order, partial receipt and discrepancy through to closure.
8. Measure whether the intervention prevented a stockout, reduced excess or saved manual follow-up time.

Inventory is a required operational data foundation, not the commercial headline. Keep detailed stock records available, but make exceptions and actions the first thing users see.

## Product hierarchy

### Primary navigation
- Centro de mando: exception queue, critical decisions, operational health and next actions. Group overdue purchase-order lines by order reference and link each decision directly to the filtered purchasing workflow; never count a multi-line order as several separate business decisions.
- Automatizaciones: rule status, scan history, approval queue, task outcomes and drafts.
- Plan de compra / Centro de compras: recommendations through approved purchase orders and receipts.
- Proveedores: observed delivery performance, declared metrics, contact details and open issues.
- Ventas / Demand Intelligence: demand inputs and transparent forecast assumptions.
- Insights: measurable operational outcomes and trends.

### Supporting workspace
- Inventario: SKU-level stock, coverage, movements and adjustments.
- Data desk: imports, validation, mapping, export and audit trail.
- Simulador: scenario analysis, not a primary daily destination.
- SaaS & Conexiones: organization, access, cloud configuration and billing administration.

## Automation policy

Automations must be useful, explainable and safe.
- Detect replenishment risk, overdue supplier deliveries, supplier performance risk, excess stock and incomplete product master data.
- Explain the exact SKU/order/supplier, source values, threshold, time window and why the rule fired.
- Recommend one concrete next step and identify assumptions.
- Require explicit human approval for purchase orders and external messages.
- Execute only supported, permission-checked actions; never label a draft or approval as a completed external action.
- Record result, timestamp, actor, errors and whether the signal disappeared.
- Prevent duplicates with stable task fingerprints/idempotency keys and a bounded re-notification policy.
- Support retries, visible failures and a manual fallback.

A rule scan is not an autonomous agent. The browser demo uses local rules and local storage. Cloud tasks require a configured Supabase project and deployed functions. Supplier emails and billing remain unavailable until their providers and secrets are configured.

## What to de-emphasize or reject

- Do not market STOCKPULSE as a stock-counting app or a cheaper ERP.
- Do not put inventory KPIs ahead of exceptions and actions on the home screen.
- Keep the map as a supporting network view; it is not the core workflow.
- Keep the scenario simulator secondary.
- Do not build a generic CRM, accounting package, invoicing suite or generic chat assistant.
- Do not build dozens of integrations before one spreadsheet-first workflow is reliable.
- Do not claim machine-learning accuracy for the current moving-average baseline.
- Do not automate supplier emails or purchase dispatch without a clear approval and audit trail.

## How to measure product value

- Time from data import to first actionable exception.
- Share of exceptions accepted, dismissed and later re-opened.
- False-positive rate by rule and customer.
- Time from late-delivery detection to supplier response.
- Purchase recommendation acceptance rate and override reasons.
- Stockout frequency and excess-stock value before/after pilot.
- Time spent on weekly purchasing review.
- Task completion time, failure rate and retry count.

Every metric must state its source, sample size and date window. Do not infer savings or prevented stockouts without a baseline.

## Initial customer hypothesis

Validate with wholesalers, distributors and multi-SKU product businesses that rely on spreadsheets or a lightweight ERP, manage supplier lead times and partial deliveries, and have a named purchasing/operations owner. This is a hypothesis, not proof of market size or product-market fit.

The first commercial proof should be 2–3 design partners and at least one paid pilot using real anonymized workbooks. Do not expand the product surface until the end-to-end purchasing and supplier-exception workflow is reliable.

## Current implementation boundaries — 7 December 2026

Implemented in the repository: static operations workspace; local rule engine; local task queue and approval/review states; demand baseline; purchasing, sales, supplier and inventory workflows; Supabase multi-tenant foundation; versioned JSONB workspace snapshots; cloud automation Edge Function; CI quality checks.

Still required before public SaaS: provision Supabase; apply migrations; deploy functions and secrets; test tenant isolation and role permissions against a live project; implement reliable synchronization from workspace snapshots into normalized relational tables; configure email and billing providers; test import and end-to-end purchase/receipt reconciliation with real customer files; add monitoring, backups and recovery drills.

Do not describe the product as production-ready until those launch criteria pass.

## Modular product architecture — 7 December 2026

STOCKPULSE is being structured around a shared business-operations core rather than a single mandatory inventory workflow. The core capabilities are workspace data quality, automation and exception handling, task review/approval, commercial records, financial visibility, activity history and controlled exports. Inventory, purchasing, supplier management, warehouse locations and demand planning are specialist operational capabilities for businesses that handle physical products; they must not be prerequisites for a service company to use the core.

This is an architectural direction, not a finished module-permission or subscription implementation. Do not define or expose commercial tiers until the core and specialist workflows are reliable and validated with different business types. Avoid duplicating the same capability across plans: later entitlements should activate coherent capabilities, preserve shared records and avoid breaking workflows when a company changes its operating model.

The finance workspace now derives outstanding sale and supplier-invoice balances from linked treasury movements. Confirmed movements reduce unpaid balances; pending movements are displayed separately and reserve the amount against accidental over-allocation. This is an operational reconciliation aid, not statutory accounts receivable/payable or tax invoicing.


## Company-first onboarding and modular workspace

Every new organization must capture its name and operating profile during account creation. The supported profiles are services, professional services/consulting, technology/software, physical retail, ecommerce, wholesale/distribution, manufacturing, hospitality, construction, healthcare/wellness and other. The profile belongs to the organization record, is validated by Supabase RPCs, survives email-confirmation flows through Auth metadata, and is included in cloud workspace snapshots.

The current profile mapping hides physical inventory, buying, purchase-order, supplier, stock-demand, SKU-based sales and the sales-derived customer directory for service/professional-service businesses. Those profiles use the separate customer-and-project workflow instead. Product-led businesses keep the product and supply-chain capabilities. This is intentionally a first module-visibility layer: it does not yet represent subscription entitlements or a complete permissions model. Never treat hidden navigation as an authorization boundary; server-side data access must continue to be enforced by RLS and role checks. A future module catalogue should distinguish business relevance from plan access. The first service-business workflow is a deliberately narrow customer master plus service/project register: manual client records, contact details, segment and notes; projects linked to a client with owner, status, start/due dates and expected value. This is not a generic CRM, invoicing system or project-management suite. Expected project value is operational pipeline only and must not be reported as recognized revenue or settled cash. Customer and project records are stored in the workspace snapshot; production multi-user behavior still depends on the configured cloud persistence model. The next service workflow adds a lightweight service-invoice register linked to projects: unique invoice number, issue/due dates, description and amount; it creates an open receivable that can be settled through partial or full treasury movements. Confirmed movements reduce the receivable, pending movements reserve value without counting as settled cash, and overdue invoices are surfaced separately. Invoices with linked movements cannot be silently voided; invoice and project/customer records are protected from deletion while active invoices remain. This is an operational receivables register, not tax-compliant invoice issuance, VAT reporting, statutory accounting or a payment processor. Invoice totals and expected project value must not be conflated with recognized revenue.


## Service project task execution — 7 December 2026

The service workflow now supports project-linked tasks with title, description/next step, manually entered responsible person, priority (low/normal/high/urgent), status (to do/in progress/blocked/done), start date and due date. Tasks are visible in a shared task register with search and status/priority filters; overdue unfinished work is prioritized, and project rows show completed/total tasks and completion percentage. Completing or reopening a task records a timestamp and an activity-history event. Tasks are included in the workspace state and CSV export, and a project with associated tasks cannot be deleted so its operational history is retained. Task deletion requires confirmation and leaves a dated activity-history event. Date validation rejects impossible calendar dates. Responsible-person values are labels only: there is no user directory, access assignment, push notification or background reminder implied by this feature. Project progress is a count of tasks, not a weighted measure of effort or financial completion.

The overdue-task KPI includes all unfinished tasks with an elapsed due date, including blocked tasks; a blocked task is not treated as complete and remains visible as a delivery risk until its status or deadline is updated.


## Project cost allocation and economic control — 7 December 2026

Service projects can now register direct costs with date, concept, category, beneficiary, amount, payment status and reference. Each cost is stored as a normal operating-expense record with project/customer identifiers, so it appears in the Finance expense register, its period totals and treasury link options exactly once; project screens only aggregate the same record for project-level visibility. The project economics table keeps expected value, issued service invoices, confirmed collections, pending collection reservations, direct costs and remaining receivables separate. The displayed invoicing-minus-direct-costs figure is an operational contribution indicator, not accounting profit: it excludes indirect costs, taxes and unrecorded adjustments. Projects with linked direct costs cannot be deleted, preserving financial history. Project labels are included in Finance CSV exports and activity history.

The Finance expense register also offers a direct “Registrar pago” action for each expense. It opens a pre-linked outgoing treasury movement with the unreserved balance and disables further allocation when confirmed and pending movements already reserve the full amount.

When a linked expense is fully settled by confirmed treasury movements, Finance derives its effective payment status as “Pagado”. Pending reservations and partial confirmed payments do not mark the expense fully paid; manually marked expenses remain supported when no treasury settlement is linked.


## Service-first command dashboard — 7 December 2026

For services, professional services, technology/software and healthcare/wellness organization profiles, the command dashboard now switches from the product/inventory overview to a service-delivery pulse. It surfaces active projects, open and overdue tasks, overdue service invoices and outstanding receivables, plus the next dated tasks and invoice follow-ups. Product-centric overview panels and quick-add inventory actions are hidden for those profiles; the original product dashboard remains unchanged for product-led profiles. This is a profile-aware dashboard presentation, not an access-control boundary. The overview computes from local workspace records and does not send background reminders or imply live team assignment.
