# STOCKPULSE database security test plan

Do not connect real customer data until these tests pass in a non-production Supabase project.

## Test fixtures

Create two authenticated users:
- User A, owner of Organization A.
- User B, owner of Organization B.
- Add an operator and a viewer to Organization A.

Create one warehouse, supplier, product, purchase order and automation task in each organization.

## Required allow/deny assertions

| Actor | Operation | Expected |
|---|---|---|
| A owner | Read/update Organization A | Allow |
| A owner | Read Organization B | Deny / zero rows |
| A operator | Read and update Organization A product | Allow |
| A operator | Delete Organization A product | Deny |
| A viewer | Read Organization A product | Allow |
| A viewer | Insert/update/delete product | Deny |
| A operator | Insert stock movement directly in Organization A | Deny (ledger is append-only) |
| A operator | Call apply_stock_movement() in Organization A | Allow; balance and ledger update atomically |
| A operator | Insert movement referencing Organization B product | Deny |
| A operator | Insert receipt row directly | Deny (must use RPC) |
| A operator with `purchasing.receive` and `inventory.manage` | Call receive_purchase_order_line() for an approved Organization A line | Allow; only accepted units enter stock atomically |
| A operator without `purchasing.manage`, but with `purchasing.receive` and `inventory.manage` | Complete receipt of an approved Organization A order | Allow; receipt-driven order-status transition uses receiving permission, while stock posting uses inventory permission |\n| A operator with `purchasing.receive` but without `inventory.manage` | Call the full receive_purchase_order_line() RPC for a receipt with accepted units | Deny at apply_stock_movement(); no receipt or stock change may persist |
| A operator | Insert receipt referencing Organization B purchase line | Deny |
| A member | Read Organization A activity events | Allow |
| A member | Update/delete activity event | Deny |
| Anonymous | Read or mutate tenant tables | Deny |

## Integrity assertions

- An operator with `purchasing.receive` but without `purchasing.manage` can pass the receipt-driven purchase-order status transition. The complete receive RPC also posts accepted units through `apply_stock_movement()`, which separately requires `inventory.manage`; therefore full receipt requires both permissions under the current design.
- A purchase order must not increase on-hand stock.
- Concurrent receipts against the same purchase-order line must serialize, never exceed the ordered quantity, and never post accepted stock twice.
- Concurrent receipts against different lines of the same purchase order must leave the aggregate order status consistent with all committed accepted quantities; test order-row locking and status recomputation.
- A purchase order cannot be received before manager approval.
- Only accepted receipt quantity increases on-hand stock, atomically with the receipt and movement ledger.
- Direct client writes to inventory_balances, stock_movements and purchase_order_receipts are denied.
- Replaying an import/run/webhook idempotency key must not create duplicates.
- A SKU cannot be duplicated within an organization, but the same SKU may exist in another organization.
- A user cannot change a record's organization_id to move it to another tenant.
- A viewer cannot approve a purchase or change roles.
- Every approval, import, export and destructive action emits an activity event.

Use pgTAP with `supabase test db` and add executable tests for every policy. The table above is a required acceptance matrix, not a claim that tests have already run.


## SaaS control-plane acceptance tests

- A viewer cannot call save_workspace_snapshot; an operator can.
- First snapshot save with expected version 0 creates version 1.
- A stale expected version is rejected rather than overwriting another member's changes.
- Non-members cannot call set_organization_member_role; admins cannot promote another user to admin; only owner can grant admin.
- Invite function rejects non-admin callers and cross-tenant organization IDs.
- Manual automation rejects invalid JWTs and unauthorized roles; scheduled automation rejects invalid cron secrets.
- Disabled automation switches produce no tasks; daily retries do not duplicate idempotency keys.
- Supplier email rejects unapproved tasks and invalid recipient addresses; concurrent attempts cannot send the same approved task twice.
- Stripe checkout accepts only configured plan keys; webhook signature verification rejects tampered events.

These are required tests, not a claim that the live Supabase project has already passed them.


## Organization business-profile onboarding

- Signup captures a valid company name and one supported business type before account creation.
- If email confirmation is required, the business type and company name remain in Supabase Auth user metadata and the organization is created after the first verified sign-in.
- `create_organization` rejects missing/unsupported business types and creates the owner membership atomically.
- Organization profile is readable by members; only owner/admin can update it through `update_organization_profile`.
- Service/professional-service profiles hide physical inventory, purchasing, suppliers and stock-demand views; product-business profiles retain them.
- Switching organization applies that organization's profile, not the previously selected organization's profile.
- Profile survives snapshot upload/download and changing browser/device.
- Existing organizations receive the safe default `other` and remain accessible.
- Invalid business types and unauthorized profile updates are rejected.

## Service operations and receivables acceptance tests

- A service customer can be created without any product sale or SKU record.
- A project must reference an existing customer, have a valid status, and use valid start/due dates with due date not before start date.
- A service invoice must reference an existing project and customer, have a unique non-empty invoice number, positive amount, and valid issue/due dates.
- Issuing a service invoice creates an open receivable; it does not create a cash movement or silently add project pipeline value to recognized revenue.
- Multiple confirmed partial cash movements can settle one service invoice; pending movements reserve the amount but do not count as settled cash.
- Cash movements linked to service invoices must be incoming movements and cannot exceed the remaining unreserved amount.
- Due dates flow into financial control and overdue service invoices are surfaced until fully settled or voided.
- A service invoice with linked cash movements cannot be voided; a customer or project with active invoices cannot be deleted.
- Service invoices, projects, customers and their linked treasury movements survive workspace snapshot upload/download as one coherent workspace state.

These are required acceptance tests; they are not a claim that the live Supabase project has already been migrated or that the browser's local workspace has full real-time multi-user synchronization.

- The accepted organization profile catalogue includes services, professional services, technology/software, retail, ecommerce, wholesale/distribution, manufacturing, hospitality, construction, healthcare/wellness and other.


## Service project task acceptance tests

- A task must belong to an existing service project; a task cannot be created against a missing project.
- Validate title length, description length, owner length, allowed status and priority, real calendar start/due dates (reject dates such as 31 February), and due date not earlier than start date.
- New tasks inherit project title/customer references and default owner/due date where available; editing preserves task ID and creation timestamp.
- Tasks can move among Por hacer, En curso, Bloqueada and Hecha; completion records `completedAt`, reopening clears it, and both transitions append activity history.
- Project progress is calculated from completed tasks divided by all linked tasks; projects without tasks show 0/0 and 0% rather than implying completion.
- Overdue unfinished tasks are surfaced ahead of later-due tasks; completed tasks are not marked overdue.
- Search and status/priority filters operate together without deleting or mutating hidden records.
- CSV export includes task, project, customer, responsible person, dates, status, priority and description.
- A project with associated tasks cannot be deleted; existing tasks remain part of the workspace snapshot after reload and organization switching.
- Responsible-person text is not treated as an authenticated user assignment; no notification or background scheduler is claimed.

- Task deletion requires confirmation and appends a dated `service_task_deleted` history event before removing the task record.


## Service project cost and economics acceptance tests

- A project cost must be attached to an existing project and validate a real date, description, allowed expense category, positive bounded amount and payment status.
- A project cost is stored in the shared operating-expense ledger with `projectId`, `projectTitle`, `customerName` and source marker; it appears once in Finance totals, expense listing, CSV export and treasury link options.
- Project economics aggregates non-annulled service invoice totals, confirmed collections, pending collection reservations and project-linked operating expenses independently.
- Remaining receivable equals issued service invoices less confirmed collections and pending reservations, floored at zero; pending reservations remain separately visible and do not count as settled cash.
- The invoiced-minus-direct-cost indicator is labelled as an operational reference, never statutory profit or recognized accounting result.
- Projects with linked costs cannot be deleted; editing the cost through Finance retains its project identifiers, and linked treasury movements continue to protect the expense from unsafe deletion.
- Activity history records project-cost creation; Finance table and CSV export identify the associated project.

- The Finance expense register exposes a direct pre-linked outgoing treasury action for each expense; its default amount is the remaining unreserved amount, and it is disabled when confirmed plus pending movements already reserve the full expense.

- Effective expense payment status is “Pagado” when confirmed linked treasury movements cover the full expense; pending reservations or partial confirmed payments do not mark it fully paid, while manual payment status remains supported.

- A pre-linked expense payment opens as an outgoing movement (Salida), preselects the correct expense and defaults to its unreserved amount; a service invoice collection remains an incoming movement (Entrada).


## Service profile command dashboard acceptance tests

- Services, professional-services, technology/software and healthcare/wellness profiles show the service-first overview and hide product-only overview panels and product quick actions.
- Product-led and other profiles retain the original inventory/supply-chain overview; switching profiles restores the appropriate dashboard content without deleting records.
- Dashboard KPIs count active projects, unfinished tasks, overdue invoices with unpaid balances and receivables after confirmed collections only.
- Pending treasury collections do not reduce receivables or count as settled cash; overdue task and invoice actions appear before later-due items.
- Dashboard actions link to the service module; no background reminder, authenticated assignment or server-side permission is implied.


## Current connected development-project verification — 8 December 2026

The Supabase project `jwadsnhuoiqrrmesmsth` is active on PostgreSQL 17.12 and has the 21 migrations listed in `docs/STOCKPULSE_SUPABASE_DEPLOYMENT.md`. The current database has 27 public tables with RLS enabled. It contains no customer organizations, Auth users or operational records; only four plan-limit seed rows remain.

The following smoke tests have been executed against the connected database using synthetic users and fixtures inside transactions that were rolled back:

- A viewer can read a product in their own organization but cannot see a product in a second organization.
- A viewer cannot write inventory.
- An operator with `inventory.manage` revoked cannot update products and cannot call `apply_stock_movement`.
- A viewer cannot read the permission audit ledger.
- An admin cannot grant a viewer a permission above the viewer role ceiling.
- The permission audit reader returns actor/target information for owner/admin access.

These are targeted SQL smoke tests, not the full acceptance matrix above. The complete matrix with real Supabase Auth sessions, all five roles, two organizations, invitation lifecycle, purchase approvals/receipts, billing webhooks, concurrent quota reservations and external-provider sandbox calls remains outstanding. Do not onboard real customer data until that matrix is completed and reviewed.

The Supabase linter currently reports zero critical issues and zero unindexed foreign-key findings. It retains 19 warnings for SECURITY DEFINER RPCs executable by authenticated users; all 26 SECURITY DEFINER functions have hardened search_path settings and none are executable by anon. The 19 authenticated RPCs have internal authorization checks, while seven functions remain service-role/trigger-only. Review each authenticated RPC individually before production.


## Executable pgTAP security baseline

The repository includes `supabase/tests/security_baseline.sql`. After starting a **local** Supabase stack and applying the migrations locally, run:

```bash
supabase start
supabase test db
```

This pgTAP suite checks the current 26-function SECURITY DEFINER inventory, pinned search paths, no anon execution, caller-identity checks for authenticated RPCs, RLS on all 27 public tables, explicit authenticated grants on 21 application tables, no direct browser access to the six internal control-plane tables, and the purchase-receipt RPC boundary (authenticated RPC execution, no anon execution, and no direct receipt-table writes). It is a regression baseline for this schema version; update the expected counts when a reviewed migration intentionally changes the inventory.

Supabase CLI v3 runs database commands against the local stack by default. Do not append `--remote` when running this local test suite against the connected development database; remote testing requires a separate deliberate review and hosted-mutation confirmation.
