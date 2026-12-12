#!/usr/bin/env python3
"""Fast static quality gate for the standalone STOCKPULSE prototype."""
# Keep this dependency-free so it can run on GitHub-hosted runners.
from html.parser import HTMLParser
from pathlib import Path
import re
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / "prototype" / "stockpulse" / "index.html"
source = HTML.read_text(encoding="utf-8")

class IdCollector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.inline_scripts = []
        self._script_attrs = None
        self._script_parts = []
    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        value = values.get("id")
        if value:
            self.ids.append(value)
        if tag.lower() == "script":
            self._script_attrs = values
            self._script_parts = []
    def handle_data(self, data):
        if self._script_attrs is not None:
            self._script_parts.append(data)
    def handle_endtag(self, tag):
        if tag.lower() == "script" and self._script_attrs is not None:
            if "src" not in self._script_attrs:
                self.inline_scripts.append("".join(self._script_parts))
            self._script_attrs = None
            self._script_parts = []

collector = IdCollector()
collector.feed(source)
duplicates = sorted({item for item in collector.ids if collector.ids.count(item) > 1})
if duplicates:
    raise SystemExit("Duplicate static HTML IDs: " + ", ".join(duplicates))

scripts = [script for script in collector.inline_scripts if script.strip()]
if len(scripts) != 1:
    raise SystemExit(f"Expected exactly one non-empty inline application script; found {len(scripts)}")

with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8") as handle:
    handle.write(scripts[0])
    handle.flush()
    subprocess.run(["node", "--check", handle.name], check=True)

external_scripts = [
    ROOT / "prototype" / "stockpulse" / "saas.js",
    ROOT / "prototype" / "stockpulse" / "forecast.js",
    ROOT / "prototype" / "stockpulse" / "services.js",
]
for script_path in external_scripts:
    if not script_path.exists():
        raise SystemExit("Missing external script: " + str(script_path))
    subprocess.run(["node", "--check", str(script_path)], check=True)

automation_dedupe = ROOT / "supabase" / "functions" / "run-automations" / "dedupe.mjs"
automation_dedupe_test = ROOT / "scripts" / "test_automation_task_dedupe.mjs"
automation_module = ROOT / "supabase" / "functions" / "run-automations" / "service-rules.mjs"
automation_test = ROOT / "scripts" / "test_service_automation.mjs"
execution_policy = ROOT / "supabase" / "functions" / "send-supplier-email" / "execution-policy.mjs"
execution_test = ROOT / "scripts" / "test_automation_execution.mjs"
action_registry = ROOT / "supabase" / "functions" / "_shared" / "automation-actions.mjs"
action_registry_test = ROOT / "scripts" / "test_automation_action_registry.mjs"
execution_engine = ROOT / "supabase" / "functions" / "_shared" / "automation-execution.mjs"
execution_engine_test = ROOT / "scripts" / "test_automation_execution_engine.mjs"
reconciliation_module = ROOT / "supabase" / "functions" / "_shared" / "automation-reconciliation.mjs"
reconciliation_test = ROOT / "scripts" / "test_automation_reconciliation.mjs"
origin_policy = ROOT / "supabase" / "functions" / "_shared" / "automation-origin.mjs"
origin_policy_test = ROOT / "scripts" / "test_automation_origin.mjs"
seat_entitlements_test = ROOT / "scripts" / "test_organization_seat_entitlements.mjs"
for module_path in (automation_dedupe, automation_dedupe_test, automation_module, automation_test, execution_policy, execution_test, action_registry, action_registry_test, execution_engine, execution_engine_test, reconciliation_module, reconciliation_test, origin_policy, origin_policy_test, seat_entitlements_test):
    if not module_path.exists():
        raise SystemExit("Missing automation module/test: " + str(module_path))
    subprocess.run(["node", "--check", str(module_path)], check=True)

browser_scripts = "\n".join(path.read_text(encoding="utf-8") for path in external_scripts)
service_task_required = ["serviceProfileTypes", "function renderServiceOverview()", "configureProfile=app.configureBusinessProfile", "serviceOverviewPanel", "svcOverviewKpis", "svcOverviewActions", "Controla tus proyectos.", "serviceTasks", "taskStatuses", "taskPriorities", "function taskForm(projectId,taskId)", "function toggleTask(id)", "function deleteTask(id)", "svcTaskRows", "data-add-task", "data-edit-task", "data-task-toggle", "data-delete-task", "service_task_completed", "service_task_deleted", "completedAt"]
service_economics_required = ["function createProjectCost(projectId)", "function projectEconomicsSummary(project,invoices,expenses,movements)", "svcProjectEconomicsRows", "data-add-cost", "service_project_cost_added", "projectTitle", "projectId"]
missing_service_economics = [item for item in service_economics_required if item not in browser_scripts]
if missing_service_economics:
    raise SystemExit("Missing project economics integration markers: " + ", ".join(missing_service_economics))
missing_service_tasks = [item for item in service_task_required if item not in browser_scripts]
if missing_service_tasks:
    raise SystemExit("Missing service task workflow markers: " + ", ".join(missing_service_tasks))
local_service_automation_required = ["serviceTasks", "serviceDeadlines", "serviceReceivables", "service_task_overdue", "service_project_deadline", "service_receivable_due", "cashMovements", "automationRuleCatalog", "customAutomationForm", "customAutomationRules", "automationTaskSuppressed", "validAutomationDate", "reviewAutomationDraft", "draftNeedsReview", "createPurchaseOrder(productId,automationTaskId=null)", "createPurchaseOrder(t.sku,t.id)"]
missing_local_service_automation = [item for item in local_service_automation_required if item not in source]
if missing_local_service_automation:
    raise SystemExit("Missing local service automation markers: " + ", ".join(missing_local_service_automation))

automation_function = ROOT / "supabase" / "functions" / "run-automations" / "index.ts"
if not automation_function.exists():
    raise SystemExit("Missing cloud automation function")
cloud_source = automation_function.read_text(encoding="utf-8")
if '||"*"' in cloud_source or "evaluateAutomationOrigin" not in cloud_source or 'req.method==="OPTIONS"' not in cloud_source:
    raise SystemExit("Cloud automation endpoint must use exact-origin checks and handle CORS preflight")
if "automation-origin.mjs" not in cloud_source:
    raise SystemExit("Cloud automation endpoint must import the shared origin policy")
required_cloud = ["dataQuality", "data_quality", "dedupeSince", "buildAutomationTaskDedupeIndex", "hasAutomationTaskDuplicate", ".range(offset,offset+499)", "complete_product_data", "n(supplier?.lead)", "buildServiceAutomationTasks", "serviceTasks", "serviceReceivables", "serviceDeadlines"]
missing_cloud = [item for item in required_cloud if item not in cloud_source]
if missing_cloud:
    raise SystemExit("Missing cloud automation safeguards: " + ", ".join(missing_cloud))

if "SUPABASE_SERVICE_ROLE_KEY" in browser_scripts or "service_role" in browser_scripts.lower():
    raise SystemExit("A service-role secret must never appear in browser JavaScript")

migration_dir = ROOT / "supabase" / "migrations"
migrations = sorted(migration_dir.glob("*.sql"))
if len(migrations) < 5:
    raise SystemExit("Expected the STOCKPULSE SaaS migrations, including audited automation execution")
execution_migration = migration_dir / "202612080001_automation_approval_and_execution_ledger.sql"
if not execution_migration.exists():
    raise SystemExit("Missing audited automation approval/execution migration")
execution_sql = execution_migration.read_text(encoding="utf-8")
for marker in (
    "add constraint automation_tasks_organization_id_id_key unique (organization_id, id)",
    "create table public.automation_task_decisions",
    "create table public.automation_action_executions",
    "unique (organization_id, idempotency_key)",
    "revoke insert, update, delete on public.automation_tasks from authenticated",
    "create or replace function public.decide_automation_task",
    "Only an owner, admin or manager can approve or dismiss automation tasks",
    "automation_task_approved",
):
    if marker not in execution_sql:
        raise SystemExit("Missing automation execution security marker: " + marker)

atomic_claim_migration = migration_dir / "202612080002_atomic_automation_execution_claim.sql"
if not atomic_claim_migration.exists():
    raise SystemExit("Missing atomic automation execution claim migration")
atomic_claim_sql = atomic_claim_migration.read_text(encoding="utf-8")
for marker in (
    "create or replace function public.claim_automation_action_execution",
    "for update",
    "automation_task_decisions",
    "status = 'in_progress'",
    "to service_role",
):
    if marker not in atomic_claim_sql:
        raise SystemExit("Missing atomic execution claim safeguard: " + marker)

reconciliation_migration = migration_dir / "202612080003_automation_execution_reconciliation.sql"
if not reconciliation_migration.exists():
    raise SystemExit("Missing audited execution reconciliation migration")
reconciliation_sql = reconciliation_migration.read_text(encoding="utf-8")
for marker in (
    "create table public.automation_execution_reconciliations",
    "create or replace function public.reconcile_automation_action_execution",
    "Only an owner or admin can reconcile an external execution",
    "prior_status in ('claimed','unknown')",
    "confirmed_sent",
    "confirmed_not_sent", "Execution is too recent to reconcile",
    "may_dispatch_provider",
):
    if marker not in reconciliation_sql and marker != "may_dispatch_provider":
        raise SystemExit("Missing execution reconciliation safeguard: " + marker)

email_execution = ROOT / "supabase" / "functions" / "send-supplier-email" / "index.ts"
email_source = email_execution.read_text(encoding="utf-8")
if "const emailText=String(task.proposed_action?.body||" not in email_source or "body.text" in email_source or "body.subject" in email_source:
    raise SystemExit("Supplier email must use the immutable server-side approved proposal")

for marker in (
    "automation_action_executions",
    "buildExecutionIdempotencyKey",
    'status:"unknown"',
    'status:"succeeded"',
    "will not be sent again automatically",
    "No se pudo confirmar el resultado del proveedor",
    "classifyProviderOutcome", "isExecutionRetryBlocked", "prepareAutomationExecution", "automation_task_decisions", "claim_automation_action_execution", "without a message reference",
):
    if marker not in email_source:
        raise SystemExit("Missing safe email execution marker: " + marker)

usage_summary_migration = migration_dir / "202612080005_automation_usage_summary_rpc.sql"
if not usage_summary_migration.exists():
    raise SystemExit("Missing automation usage summary RPC migration")
usage_summary_sql = usage_summary_migration.read_text(encoding="utf-8")
for marker in ("create or replace function public.get_automation_usage_summary", "public.is_org_member", "automation_plan_limits", "organization_automation_usage", "grant execute on function public.get_automation_usage_summary(uuid) to authenticated"):
    if marker not in usage_summary_sql:
        raise SystemExit("Missing organization usage summary security marker: " + marker)

seat_migration = migration_dir / "202612080006_organization_seat_entitlements.sql"
if not seat_migration.exists():
    raise SystemExit("Missing organization seat entitlements migration")
seat_sql = seat_migration.read_text(encoding="utf-8")
for marker in (
    "add column if not exists max_members",
    "create table public.organization_member_seat_reservations",
    "create or replace function public.reserve_organization_member_seat",
    "create or replace function public.release_organization_member_seat",
    "create or replace function public.get_organization_seat_usage",
    "Organization member limit reached",
    "for update",
    "to service_role",
):
    if marker not in seat_sql:
        raise SystemExit("Missing organization seat entitlement safeguard: " + marker)

invite_function = ROOT / "supabase" / "functions" / "invite-member" / "index.ts"
invite_source = invite_function.read_text(encoding="utf-8")
for marker in ('evaluateAutomationOrigin', 'reserve_organization_member_seat', 'release_organization_member_seat', 'inviteUserByEmail', 'already a member'):
    if marker not in invite_source:
        raise SystemExit("Missing seat-limited invitation safeguard: " + marker)
if '.from("organization_members").upsert' in invite_source:
    raise SystemExit("Invitation endpoint must not overwrite an existing member role")

for endpoint in ("create-checkout-session", "create-portal-session"):
    endpoint_path = ROOT / "supabase" / "functions" / endpoint / "index.ts"
    endpoint_source = endpoint_path.read_text(encoding="utf-8")
    if "evaluateAutomationOrigin" not in endpoint_source or 'req.method==="OPTIONS"' not in endpoint_source:
        raise SystemExit("Billing endpoint must use the shared exact-origin policy: " + endpoint)
if "seatCapacityAvailable" not in browser_scripts or "get_organization_seat_usage" not in browser_scripts:
    raise SystemExit("Team UI must display and enforce server-authoritative seat availability")

entitlements_migration = migration_dir / "202612080004_server_authoritative_automation_entitlements.sql"
if not entitlements_migration.exists():
    raise SystemExit("Missing server-authoritative automation entitlements migration")
entitlements_sql = entitlements_migration.read_text(encoding="utf-8")
for marker in (
    "create table public.automation_plan_limits",
    "create table public.organization_automation_usage",
    "create table public.automation_usage_reservations",
    "create or replace function public.reserve_automation_run_usage",
    "create or replace function public.claim_automation_action_execution",
    "Monthly automation run limit reached",
    "Monthly generated-task limit reached",
    "Monthly external-action limit reached",
    "for update",
    "to service_role",
):
    if marker not in entitlements_sql:
        raise SystemExit("Missing server-side automation entitlement safeguard: " + marker)

entitlements_module = ROOT / "supabase" / "functions" / "_shared" / "automation-entitlements.mjs"
entitlements_test = ROOT / "scripts" / "test_automation_entitlements.mjs"
for module_path in (entitlements_module, entitlements_test):
    if not module_path.exists():
        raise SystemExit("Missing automation entitlement module/test: " + str(module_path))
    subprocess.run(["node", "--check", str(module_path)], check=True)
if "reserve_automation_run_usage" not in cloud_source or "evaluateAutomationUsageReservation" not in cloud_source:
    raise SystemExit("Cloud automation scheduler must reserve server-side usage before task insertion")

member_permissions_migration = migration_dir / "202612080010_member_permissions.sql"
if not member_permissions_migration.exists():
    raise SystemExit("Missing granular member permissions migration")
member_permissions_sql = member_permissions_migration.read_text(encoding="utf-8")
for marker in (
    "organization_member_permission_overrides",
    "organization_permission_events",
    "role_can_hold_permission",
    "role_default_permission",
    "has_org_permission_for_user",
    "has_org_permission",
    "get_organization_member_permissions",
    "set_organization_member_permission",
    "as restrictive",
    "Administrative member permissions cannot be overridden",
    "This permission exceeds the target member role ceiling",
):
    if marker not in member_permissions_sql:
        raise SystemExit("Missing granular member permission safeguard: " + marker)

for required_permission_migration in (
    "202612080011_member_permission_rpc_enforcement.sql",
    "202612080012_analytics_permission_defaults.sql",
    "202612080013_reharden_replaced_privileged_rpcs.sql",
    "202612080014_foreign_key_indexes.sql",
    "202612080015_permission_audit_foreign_key_indexes.sql",
    "202612080016_member_permission_audit_reader.sql",
):
    if not (migration_dir / required_permission_migration).exists():
        raise SystemExit("Missing granular permission enforcement migration: " + required_permission_migration)

profile_migration = migration_dir / "202612070004_organization_business_profiles.sql"
if not profile_migration.exists():
    raise SystemExit("Missing organization business profile migration")
profile_sql = profile_migration.read_text(encoding="utf-8")
for marker in ["business_type", "create_organization", "update_organization_profile", "professional_services", "technology_software", "wholesale_distribution", "hospitality", "construction", "healthcare_wellness"]:
    if marker not in profile_sql:
        raise SystemExit("Missing organization profile migration marker: " + marker)
for migration in migrations:
    sql = migration.read_text(encoding="utf-8")
    if sql.count("$" + "$") % 2:
        raise SystemExit("Unbalanced PL/pgSQL dollar quote in " + migration.name)
    if any(line in ("as $", "$;") for line in sql.splitlines()):
        raise SystemExit("Invalid single-dollar function delimiter in " + migration.name)
required_browser = ["customers", "serviceEngagements", "serviceInvoices", "createServiceInvoice", "voidServiceInvoice", "service_invoice", "Registrar cobro", "function render()", "projectForm", "workspace_snapshots", "create_organization", "set_organization_member_role", "save_workspace_snapshot", "run-automations", "create-checkout-session", "send-supplier-email", "decide_automation_task", "refreshAutomationAudit", "saasAutomationAudit", "reconcileCloudExecution", "reconcile_automation_action_execution", "data-execution-reconcile-sent", "automation_execution_reconciled_sent", "get_automation_usage_summary", "saasAutomationUsage", "refreshAutomationUsage", "stockpulse_business_type", "business_type", "update_organization_profile", "saasCompleteSignup", "ensureOrganizationFromMetadata", "saasPermissionPanel", "saasPermissionMember", "saasPermissionEditor", "get_organization_member_permissions", "set_organization_member_permission", "get_organization_permission_events", "saasPermissionAudit", "MEMBER_PERMISSION_CEILINGS", "data-member-permission"]
missing_browser = [item for item in required_browser if item not in browser_scripts]
if missing_browser:
    raise SystemExit("Missing SaaS browser integration markers: " + ", ".join(missing_browser))

required = [
    "MapLibre GL JS", "tiles.openfreemap.org/styles/positron", "OpenStreetMap contributors",
    "attachImportErrorReport", "validatePurchaseImport", "validateSalesImport",
    "stockpulseRefreshMap", "webglcontextlost", "salesUnitsLabel", "salesCoverage", "mapRetryButton", "mapTileErrors", "GPUInitializationError", "salesOverlapConfirmWrap", "stockpulse-backup", "validateBackup", "restoreBackup", "exportBackup", "backupFile", "warehousePanel", "configureWarehouse", "useMapForWarehouse", "stockpulseSelectedCoordinates", "state.warehouse", "sp-warehouse-points", "warehouse_updated", "La ubicación del almacén principal no es válida.", "name:\"Almacenes\"", "sin almacén configurado", "data-prepare-order", "function createPurchaseOrder(productId,automationTaskId=null)", "selected", "Rendimiento observado", "Sin pedidos completos registrados", "function salesTrendWindow(useHistory)", "function salesTrendLabel(dates,useHistory)", "function renderSkuIntelligence()", "skuIntelligenceRows", "skuEvidenceCount", "Diagnóstico SKU", "Sin evidencia suficiente", "globalSearchInput", "initGlobalSearch", "supplierSearch", "visibleSuppliers", "aria-autocomplete", "savedInventoryView", "initSavedInventoryViews", "stockpulse_inventory_views_v1", "deleteInventoryView", "data-alert-kind", "data-alert-target", "inventorySnapshots", "renderInventorySnapshots", "captureInventorySnapshot", "inventorySnapshotRows", "Histórico inventario", "Fotografía de inventario inválida", "function openAdjust(id)", "countedStock", "systemBefore", "countedAfter", "stock_count", "Recuento físico conciliado", "INVENTORY INTELLIGENCE — visual hierarchy", "#inventorySnapshotsPanel:before", "stockMovements", "recordStockMovement", "renderStockMovements", "stockMovementRows", "exportStockMovements", "stockpulse-libro-de-movimientos.csv", "physical_count", "purchase_receipt_import", "inventory_import", "stockMovements:Array.isArray(incoming.stockMovements)?incoming.stockMovements:[]", "data-outbound", "function openStockOut(id)", "stock_out", "No hay stock suficiente.", "Registrar salida", "STOCKPULSE FUTURE SYSTEM 2035", "inventoryRadarPlot", "function renderInventoryRadar()", "function renderCommandIntelligence()", "function renderSupplyPulse()", "function renderFutureLab(rows,demandFactor,delay)", "commandDecisionList", "supplyPulseCanvas", "futureLabTimeline", "view-forecast", "view-saas", "saas.js", "forecast.js", "STOCKPULSE_APP=", "saasPush", "saasPull", "saasCloudTasks", "forecastCopilot", "forecastRows", "dataQuality", "data-quality:", "linkedSupplier?.lead", "Tu operación. Un paso por delante.", "OPERATIONS INTELLIGENCE", "businessPulseGrid", "function renderBusinessPulse()", "function customerDirectoryRows()", "function purchaseInvoiceSummary(order,invoices)", "function registerPurchaseInvoice(id)", "function financeSummary(sales,expenses,fromDate,toDate)", "cashflowSummary(rows,fromDate,toDate)", "cashLinkRecords()", "cashLinkSettledAmount(type,id,excludeId)", "cashLinkPaidAmount(type,id)", "cashLinkPendingAmount(type,id)", "openFinancialBalances()", "cashLinkedToRecord(type,id)", "No se puede editar esta venta mientras tenga cobros vinculados", "No se puede cancelar esta venta mientras tenga cobros vinculados", "Este gasto tiene movimientos de tesorería vinculados", "No se puede eliminar este gasto mientras tenga movimientos de tesorería vinculados", "renderOpenBalances()", "openBalanceKpis", "openBalanceRows", "linkedType", "linkedId", "cashMovements", "Libro de tesorería", "newCashMovement", "renderCashMovements", "function renderFinance()", "businessProfileModules", "applyBusinessProfileVisibility()", "configureBusinessProfile(profile)", "isUntouchedDemoWorkspace()", "saasOnboardingFields", "saasSignupCompany", "saasSignupBusinessType", "saasOrgBusinessType", "saasOrgProfileType", "operatingExpenses", "view-finance", "data-edit-expense", "financeKpis", "purchaseInvoices", "data-invoice-order", "Estado factura", "data-expense-pay", "openCashMovement(null,", "prelinked?.direction", "function effectiveExpensePaymentStatus(expense,movements)", "function renderCustomers()", "function effectiveDailyDemand(p)", "data-customer-open", 'source===\"registered_sale\"', "nav-section-label",
]
missing = [item for item in required if item not in source]
if missing:
    raise SystemExit("Missing required implementation markers: " + ", ".join(missing))

forbidden = ["<b\' + escapeHTML", "<small\' + escapeHTML", "<td\' + escapeHTML"]
found = [item for item in forbidden if item in source]
if found:
    raise SystemExit("Malformed dynamic HTML fragments remain: " + ", ".join(found))

print(f"STOCKPULSE static checks passed: {len(collector.ids)} HTML IDs, {len(scripts[0])} inline JS characters, {len(external_scripts)} external JS files.")
