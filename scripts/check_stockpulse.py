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

browser_scripts = "\n".join(path.read_text(encoding="utf-8") for path in external_scripts)
service_task_required = ["serviceProfileTypes", "function renderServiceOverview()", "configureProfile=app.configureBusinessProfile", "serviceOverviewPanel", "svcOverviewKpis", "svcOverviewActions", "Controla tus proyectos.", "serviceTasks", "taskStatuses", "taskPriorities", "function taskForm(projectId,taskId)", "function toggleTask(id)", "function deleteTask(id)", "svcTaskRows", "data-add-task", "data-edit-task", "data-task-toggle", "data-delete-task", "service_task_completed", "service_task_deleted", "completedAt"]
service_economics_required = ["function createProjectCost(projectId)", "function projectEconomicsSummary(project,invoices,expenses,movements)", "svcProjectEconomicsRows", "data-add-cost", "service_project_cost_added", "projectTitle", "projectId"]
missing_service_economics = [item for item in service_economics_required if item not in browser_scripts]
if missing_service_economics:
    raise SystemExit("Missing project economics integration markers: " + ", ".join(missing_service_economics))
missing_service_tasks = [item for item in service_task_required if item not in browser_scripts]
if missing_service_tasks:
    raise SystemExit("Missing service task workflow markers: " + ", ".join(missing_service_tasks))
automation_function = ROOT / "supabase" / "functions" / "run-automations" / "index.ts"
if not automation_function.exists():
    raise SystemExit("Missing cloud automation function")
cloud_source = automation_function.read_text(encoding="utf-8")
required_cloud = ["dataQuality", "data_quality", "dedupeSince", "complete_product_data", "n(supplier?.lead)", 'req.method==="OPTIONS"', "staleRunning", "15*60*1000", 'req.headers.get("x-cron-secret")', "replenishmentReviewDays", "excessCoverageDays", "supplierReliabilityThreshold", "supplierMinOrders", "supplierLateRatioThreshold", "lateGraceDays", "notifySlackForNewTasks", "notifyTeamsForNewTasks"]
missing_cloud = [item for item in required_cloud if item not in cloud_source]
if missing_cloud:
    raise SystemExit("Missing cloud automation safeguards: " + ", ".join(missing_cloud))
for marker in ["recentlyResolvedTasks", "openTasks", "range(offset,offset+999)", '["pending","approved","in_progress"]', '["completed","dismissed"]']:
    if marker not in cloud_source:
        raise SystemExit("Missing automation deduplication safeguard: " + marker)

email_function = ROOT / "supabase" / "functions" / "send-supplier-email" / "index.ts"
if not email_function.exists():
    raise SystemExit("Missing approved supplier email function")
email_source = email_function.read_text(encoding="utf-8")
required_email = ['status!=="approved"', 'status:"in_progress"', 'status:"completed"', '"Idempotency-Key":"stockpulse-task-"+taskId', "email_sent_at", "tracking_warning", "eventError", "Only an approved late-delivery follow-up task can send an email"]
missing_email = [item for item in required_email if item not in email_source]
if missing_email:
    raise SystemExit("Missing supplier email delivery safeguards: " + ", ".join(missing_email))

integration_function = ROOT / "supabase" / "functions" / "integration-hub" / "index.ts"
integration_migration = ROOT / "supabase" / "migrations" / "202612120001_secure_integration_credentials.sql"
integration_docs = ROOT / "docs" / "INTEGRATIONS_SETUP.md"
for required_path in [integration_function, integration_migration, integration_docs]:
    if not required_path.exists():
        raise SystemExit("Missing integration implementation file: " + str(required_path))
integration_source = integration_function.read_text(encoding="utf-8")
for marker in ["AES-GCM", "INTEGRATION_ENCRYPTION_KEY", "integration_credentials", "connect_woocommerce", "sync_woocommerce", "connect_slack", "test_slack", 'redirect: "error"', "AbortSignal.timeout", "workspace_snapshots", "snapshot.version", "consumer_secret", "hooks.slack.com", "connect_shopify", "sync_shopify", "connect_teams", "test_teams", "connect_google_sheets", "sync_google_sheets", "googleAccessToken", "spreadsheets.readonly", "validSpreadsheetId", "memberAuthorized", "scheduledIntegrationSync", "microsoftOneDriveSync", "XLSX.read", "Files.Read", "AUTOMATION_CRON_SECRET", "x-cron-secret"]:
    if marker not in integration_source:
        raise SystemExit("Missing secure integration marker: " + marker)
microsoft_oauth_function = ROOT / "supabase" / "functions" / "microsoft-oauth" / "index.ts"
if not microsoft_oauth_function.exists():
    raise SystemExit("Missing Microsoft OAuth callback function")
microsoft_oauth_source = microsoft_oauth_function.read_text(encoding="utf-8")
for marker in ["MICROSOFT_CLIENT_ID", "MICROSOFT_CLIENT_SECRET", "MICROSOFT_REDIRECT_URI", "integration_oauth_states", "Files.Read", "state_hash", "consumed_at", "INTEGRATION_ENCRYPTION_KEY"]:
    if marker not in microsoft_oauth_source:
        raise SystemExit("Missing Microsoft OAuth security marker: " + marker)
oauth_migration = ROOT / "supabase" / "migrations" / "202612120002_secure_integration_oauth_states.sql"
if not oauth_migration.exists():
    raise SystemExit("Missing secure integration OAuth state migration")

integration_sql = integration_migration.read_text(encoding="utf-8")
for marker in ["integration_credentials", "enable row level security", "revoke all", "service_role", "secret_ciphertext"]:
    if marker not in integration_sql:
        raise SystemExit("Missing integration credential security migration marker: " + marker)
integration_docs_text = integration_docs.read_text(encoding="utf-8")
for marker in ["Read", "AES-256-GCM", "INTEGRATION_ENCRYPTION_KEY", "sync", "Slack", "500"]:
    if marker not in integration_docs_text:
        raise SystemExit("Missing integration setup documentation marker: " + marker)

cloud_ui = (ROOT / "prototype" / "stockpulse" / "saas.js").read_text(encoding="utf-8")
required_cloud_ui = ["data?.ok!==true", "no cloud workspace snapshot", "Sube primero el espacio de trabajo", "result.scanned", "window.stockpulseSaasIsReady", "window.stockpulseSaasRunAutomations"]
required_task_approval = ['select("id").maybeSingle()', "La tarea ya no está pendiente", "automation_task_approved", "automation_task_dismissed"]
required_integrations_ui = ["integrationAction", "connectWooCommerce", "connectSlack", "syncWooCommerce", "testSlack", "refreshIntegrations", "saasWooConnectForm", "saasSlackConnectForm", "saasShopifyConnectForm", "saasTeamsConnectForm", "saasGoogleSheetsForm", "saasOneDriveForm", "startOneDriveOAuth", "connectShopify", "connectTeams", "connectGoogleSheets", "syncGoogleSheets", "sync_microsoft_onedrive", "data-integration-sync", "data-integration-test"]
required_rule_config = ["data-auto-config", "supplierReliabilityThreshold", "supplierMinOrders", "excessCoverageDays", "replenishmentReviewDays", "lateGraceDays"]
for marker in required_rule_config:
    if marker not in source:
        raise SystemExit("Missing configurable automation rule marker: " + marker)
for marker in required_integrations_ui:
    if marker not in cloud_ui and marker not in source:
        raise SystemExit("Missing integration UI marker: " + marker)
missing_task_approval = [item for item in required_task_approval if item not in cloud_ui]
if missing_task_approval:
    raise SystemExit("Missing cloud task approval safeguards: " + ", ".join(missing_task_approval))
missing_cloud_ui = [item for item in required_cloud_ui if item not in cloud_ui]
if missing_cloud_ui:
    raise SystemExit("Missing cloud automation UI safeguards: " + ", ".join(missing_cloud_ui))

integration_scheduler = ROOT / ".github" / "workflows" / "stockpulse-integration-sync.yml"
if not integration_scheduler.exists():
    raise SystemExit("Missing hourly integration sync workflow")
integration_scheduler_text = integration_scheduler.read_text(encoding="utf-8")
for marker in ['cron: "15 * * * *"', "SUPABASE_URL", "AUTOMATION_CRON_SECRET", "/functions/v1/integration-hub", "x-cron-secret"]:
    if marker not in integration_scheduler_text:
        raise SystemExit("Missing hourly integration sync workflow marker: " + marker)

scheduler_workflow = ROOT / ".github" / "workflows" / "stockpulse-automation-scheduler.yml"
scheduler_doc = ROOT / "docs" / "AUTOMATION_SCHEDULER_SETUP.md"
if not scheduler_workflow.exists() or not scheduler_doc.exists():
    raise SystemExit("Missing scheduled cloud automation workflow or setup documentation")
scheduler_yaml = scheduler_workflow.read_text(encoding="utf-8")
scheduler_docs = scheduler_doc.read_text(encoding="utf-8")
for marker in ["schedule:", 'cron: "0 6 * * *"', "workflow_dispatch:", "SUPABASE_URL", "AUTOMATION_CRON_SECRET", "x-cron-secret:", "/functions/v1/run-automations", "curl"]:
    if marker not in scheduler_yaml:
        raise SystemExit("Missing scheduled automation workflow marker: " + marker)
for marker in ["06:00 UTC", "supabase functions deploy run-automations", "supabase secrets set AUTOMATION_CRON_SECRET", "Settings → Secrets and variables → Actions", "human approval"]:
    if marker not in scheduler_docs:
        raise SystemExit("Missing scheduler setup documentation marker: " + marker)

automation_html_required = ['id="runCloudAutomationScan"', 'id="cloudAutomationRunNote"', 'id="openCloudSettings"', "La ejecución diaria automática está preparada en GitHub Actions"]
excel_workflow_required = ["function downloadExcelTemplate()", "stockpulse-plantilla-operativa.xlsx", "name:\"Inventario\"", "name:\"Ventas\"", "name:\"Proveedores\"", "name:\"Reglas\"", "Informe automatizaciones Excel", "name:\"Ejecuciones\""]
for marker in excel_workflow_required:
    if marker not in source:
        raise SystemExit("Missing Excel workflow capability: " + marker)
missing_automation_html = [item for item in automation_html_required if item not in source]
if missing_automation_html:
    raise SystemExit("Missing operations-centre cloud controls: " + ", ".join(missing_automation_html))

if "SUPABASE_SERVICE_ROLE_KEY" in browser_scripts or "service_role" in browser_scripts.lower():
    raise SystemExit("A service-role secret must never appear in browser JavaScript")

migration_dir = ROOT / "supabase" / "migrations"
migrations = sorted(migration_dir.glob("*.sql"))
if len(migrations) < 4:
    raise SystemExit("Expected the four STOCKPULSE SaaS migrations, including organization business profiles")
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
required_browser = ["customers", "serviceEngagements", "serviceInvoices", "createServiceInvoice", "voidServiceInvoice", "service_invoice", "Registrar cobro", "function render()", "projectForm", "workspace_snapshots", "create_organization", "set_organization_member_role", "save_workspace_snapshot", "run-automations", "create-checkout-session", "send-supplier-email", "stockpulse_business_type", "business_type", "update_organization_profile", "saasCompleteSignup", "ensureOrganizationFromMetadata"]
missing_browser = [item for item in required_browser if item not in browser_scripts]
if missing_browser:
    raise SystemExit("Missing SaaS browser integration markers: " + ", ".join(missing_browser))

required = [
    "MapLibre GL JS", "tiles.openfreemap.org/styles/positron", "OpenStreetMap contributors",
    "attachImportErrorReport", "validatePurchaseImport", "validateSalesImport",
    "stockpulseRefreshMap", "webglcontextlost", "salesUnitsLabel", "salesCoverage", "mapRetryButton", "mapTileErrors", "GPUInitializationError", "salesOverlapConfirmWrap", "stockpulse-backup", "validateBackup", "restoreBackup", "exportBackup", "backupFile", "warehousePanel", "configureWarehouse", "useMapForWarehouse", "stockpulseSelectedCoordinates", "state.warehouse", "sp-warehouse-points", "warehouse_updated", "La ubicación del almacén principal no es válida.", "name:\"Almacenes\"", "sin almacén configurado", "data-prepare-order", "function createPurchaseOrder(productId)", "selected", "Rendimiento observado", "Sin pedidos completos registrados", "function salesTrendWindow(useHistory)", "function salesTrendLabel(dates,useHistory)", "function renderSkuIntelligence()", "skuIntelligenceRows", "skuEvidenceCount", "Diagnóstico SKU", "Sin evidencia suficiente", "globalSearchInput", "initGlobalSearch", "supplierSearch", "visibleSuppliers", "aria-autocomplete", "savedInventoryView", "initSavedInventoryViews", "stockpulse_inventory_views_v1", "deleteInventoryView", "data-alert-kind", "data-alert-target", "inventorySnapshots", "renderInventorySnapshots", "captureInventorySnapshot", "inventorySnapshotRows", "Histórico inventario", "Fotografía de inventario inválida", "function openAdjust(id)", "countedStock", "systemBefore", "countedAfter", "stock_count", "Recuento físico conciliado", "INVENTORY INTELLIGENCE — visual hierarchy", "#inventorySnapshotsPanel:before", "stockMovements", "recordStockMovement", "renderStockMovements", "stockMovementRows", "exportStockMovements", "stockpulse-libro-de-movimientos.csv", "physical_count", "purchase_receipt_import", "inventory_import", "stockMovements:Array.isArray(incoming.stockMovements)?incoming.stockMovements:[]", "data-outbound", "function openStockOut(id)", "stock_out", "No hay stock suficiente.", "Registrar salida", "STOCKPULSE FUTURE SYSTEM 2035", "inventoryRadarPlot", "function renderInventoryRadar()", "function renderCommandIntelligence()", "function renderSupplyPulse()", "function renderFutureLab(rows,demandFactor,delay)", "commandDecisionList", "supplyPulseCanvas", "futureLabTimeline", "view-forecast", "view-saas", "saas.js", "forecast.js", "STOCKPULSE_APP=", "saasPush", "saasPull", "saasCloudTasks", "forecastCopilot", "forecastRows", "dataQuality", "data-quality:", "linkedSupplier?.lead", "Tu operación. Un paso por delante.", "OPERATIONS INTELLIGENCE", "businessPulseGrid", "function renderBusinessPulse()", "function customerDirectoryRows()", "function purchaseInvoiceSummary(order,invoices)", "function registerPurchaseInvoice(id)", "function financeSummary(sales,expenses,fromDate,toDate)", "cashflowSummary(rows,fromDate,toDate)", "cashLinkRecords()", "cashLinkSettledAmount(type,id,excludeId)", "cashLinkPaidAmount(type,id)", "cashLinkPendingAmount(type,id)", "openFinancialBalances()", "cashLinkedToRecord(type,id)", "No se puede editar esta venta mientras tenga cobros vinculados", "No se puede cancelar esta venta mientras tenga cobros vinculados", "Este gasto tiene movimientos de tesorería vinculados", "No se puede eliminar este gasto mientras tenga movimientos de tesorería vinculados", "renderOpenBalances()", "openBalanceKpis", "openBalanceRows", "linkedType", "linkedId", "cashMovements", "Libro de tesorería", "newCashMovement", "renderCashMovements", "function renderFinance()", "businessProfileModules", "applyBusinessProfileVisibility()", "configureBusinessProfile(profile)", "isUntouchedDemoWorkspace()", "saasOnboardingFields", "saasSignupCompany", "saasSignupBusinessType", "saasOrgBusinessType", "saasOrgProfileType", "operatingExpenses", "view-finance", "data-edit-expense", "financeKpis", "purchaseInvoices", "data-invoice-order", "Estado factura", "data-expense-pay", "openCashMovement(null,", "prelinked?.direction", "function effectiveExpensePaymentStatus(expense,movements)", "function renderCustomers()", "function effectiveDailyDemand(p)", "data-customer-open", 'source===\"registered_sale\"', "nav-section-label",
]
missing = [item for item in required if item not in source]
if missing:
    raise SystemExit("Missing required implementation markers: " + ", ".join(missing))

forbidden = ["<b\' + escapeHTML", "<small\' + escapeHTML", "<td\' + escapeHTML"]
found = [item for item in forbidden if item in source]
if found:
    raise SystemExit("Malformed dynamic HTML fragments remain: " + ", ".join(found))

print(f"STOCKPULSE static checks passed: {len(collector.ids)} HTML IDs, {len(scripts[0])} inline JS characters, {len(external_scripts)} external JS files.")
