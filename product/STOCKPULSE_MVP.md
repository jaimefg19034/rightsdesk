# STOCKPULSE — Product specification and build plan

## Product promise
Turn operational data into prioritized, explainable work. STOCKPULSE helps an operations or purchasing manager detect exceptions, understand their impact, choose a next action, approve consequential actions and verify the outcome. It is an operations intelligence and exception-automation layer, not a replacement ERP.

## Demo and connected infrastructure status — 12 December 2026
The browser prototype uses fictional seed data and localStorage. It includes local automation rules and a human-review queue. The cloud SaaS foundation is connected to the provisioned Supabase project, with 21 migrations applied as of this status update. This is not a production launch: Edge Functions are not deployed, `APP_BASE_URL`, Resend and Stripe provider secrets are not configured, and no external email or payment flow is active. The standalone browser prototype's operational data remains in localStorage and is not synchronized with the Supabase organization database. It does not autonomously send supplier emails or dispatch purchase orders. Forecasting is a transparent baseline, not validated AI/ML.

## Primary user
Purchasing or operations manager at a wholesaler, distributor or multi-SKU product business that relies on spreadsheets or a lightweight system, manages supplier lead times and partial deliveries, and needs to reduce avoidable exceptions and manual follow-up.

## MVP navigation
1. **Command centre:** prioritized exceptions, urgent decisions, automation queue and operational health; inventory KPIs are secondary. Overdue purchase-order lines are grouped by order reference, show the aggregate units still due and open the exact order in the purchasing workspace. Service tasks, project milestones and service receivables are also surfaced with critical/warning/upcoming priority and record-specific links into Clientes y proyectos. Invoice balances subtract confirmed collections only; pending treasury reservations remain separate.
2. **Automations:** transparent rules for replenishment risk, overdue deliveries, supplier risk, excess stock and incomplete product data; task history, human review and follow-up drafts.
3. **Buy plan / Centro de compras:** recommendations through approved purchase orders and partial receipts.
4. **Suppliers:** delivery performance, supplier data quality, contact details and open issues.
5. **Sales / Demand Intelligence:** demand inputs and transparent forecast assumptions.
6. **Insights:** operational outcomes and trends, with source and date window.
7. **Inventory:** searchable SKU-level stock, movements, coverage and adjustments as supporting operational data.
8. **Data desk:** spreadsheet mapping, preview, validation, import audit, export and reset demo.
9. **Scenario simulator and map:** supporting tools, not the primary daily workflow.
10. **SaaS & Conexiones:** organization, access and billing administration once configured.

## Functional requirements
- All navigation and visible controls must work.
- Add/edit product.
- Record stock adjustment and sale.
- Search, category/status filters and sorting.
- Recalculate reorder recommendations after changes.
- Edit reorder quantity and mark recommendation approved/dismissed.
- Export selected purchase suggestions as CSV.
- Import CSV with clear validation errors and preview.
- Persist changes locally using localStorage.
- Reset demo data with confirmation.
- Show a clear demo-data notice and data freshness.
- Responsive desktop/mobile layout; accessible labels and keyboard focus.
- No fake buttons, fake integrations or automatic order sending.

## Calculation model (transparent baseline)
- Average daily demand = units sold in selected history / days in history.
- Lead-time demand = average daily demand × supplier lead time.
- Safety stock = average daily demand × editable buffer days (baseline buffer, not statistical service-level safety stock).
- Reorder point = lead-time demand + safety stock.
- Suggested quantity = max(0, target cover days × average daily demand - available stock - incoming stock).
- Days of cover = available stock / average daily demand; if demand is zero, show "Sin ventas recientes".
- Slow stock flag: no sales in configurable period or cover exceeds target; do not infer obsolescence without owner review.
- Use whole units for discrete items; preserve decimals only where product unit requires it.
- Explain every suggestion and show assumptions; no guarantee of future demand.

## CEO and company organisation — later phase
Do not appoint fictional executives or pretend the business is incorporated. Once product and pilot are validated, define responsibilities:
- Founder / CEO: strategy, customer discovery, sales, priorities, budget and final decisions.
- Product & technology lead: architecture, reliability, security, releases and roadmap.
- Operations & customer success: onboarding, data quality, support and pilot outcomes.
- Growth & partnerships: acquisition channels, content, referrals and partnerships.
- Finance & administration: cash tracking, pricing, unit economics and legal/accounting coordination.
Initially one founder may cover several roles; use advisors/contractors only when justified. As founder is a minor, guardian/adult support is required for legal, finance, contracts and customer-data decisions.
Create a RACI/decision-rights table only after the actual people and availability are known.

## Validation before commercialization
- Interview 10 operators; collect no personal/business data without explicit permission.
- Test on fictional/sanitized CSV first.
- Secure 2 pilot expressions of interest.
- Measure forecast error, recommendation acceptance, time saved and stockout/overstock impact.
- No pricing claims until tested.


## Visual prototype update (3 December 2026)
The standalone demo includes a responsive operational command centre, demand and stock-health charts, and a real MapLibre/OpenStreetMap map centered on the Iberian Peninsula with an optional globe view. Supplier pins require explicit valid WGS84 coordinates; no fictional supplier locations or routes are drawn. Demo analytics use fictional records unless the user imports their own data, which remains in browser-local storage.


## Scenario simulator update (3 December 2026)
A sixth workspace view allows users to stress-test demand from 50% to 200% and add up to 21 days of supplier delay. It recomputes stock coverage, critical/reorder status, suggested replenishment quantities and estimated purchase value per SKU without modifying inventory. Results are illustrative and depend entirely on the current demo or imported data.

The activity timeline is stored locally in the browser alongside the demo state. It is not a multi-user audit log and should not be treated as an immutable compliance record.


## Excel / CSV Data Desk update (3 December 2026)
The Data Desk accepts .xlsx, .xls and .csv files, supports worksheet selection in multi-sheet workbooks, suggests Spanish/English column mappings, previews source rows, validates fields and rejects invalid or duplicate rows. Inventory, sales history, purchase-order lines and goods receipts each have dedicated import flows; valid rows can be imported while rejected-row reasons are downloadable as CSV reports. The Excel reader is loaded client-side from SheetJS; files are processed in the browser and are not uploaded to a STOCKPULSE backend. Exports include CSV and multi-sheet XLSX workbooks. A browser connection is needed to load the library, and no backend storage or company accounts exist yet.

## AI integrity rule
Do not label formulas, rule-based alerts or scenario calculations as AI. Genuine AI assistance would require a model/backend, explicit data-processing consent, security controls, cost limits and evaluation against real business workflows. Prioritise trustworthy source data, traceable calculations and measurable accuracy before adding a generative assistant.


## Sales history import (3 December 2026)
The Data Desk now accepts a second workbook/CSV flow for sales transactions. Required columns are SKU, date and quantity; common Spanish/English headers are suggested and can be remapped. Valid rows are stored in browser localStorage, with repeat-import protection for identical file rows. Units are divided by the user-declared inclusive coverage window to calculate average daily demand for matching inventory SKUs; the workflow distinguishes complete history for listed SKUs from a complete catalogue export and avoids silently zeroing absent SKUs when coverage is partial. The demand trend chart uses imported transaction dates when any sales history exists. Users can export the transaction history as CSV. This calculation assumes the imported file is a complete sales record for the selected period; partial exports will understate demand. It is not a forecast and does not infer missing sales. Manual browser QA remains required.


## Purchase order and goods receiving — 3 December 2026

The Data Desk now includes a local purchase-order and receiving register. Each record is one SKU line with order reference, supplier, quantity, order date, promised date and unit cost. Users can register multiple partial receipts, including accepted and damaged/rejected quantities. Only accepted units increase on-hand stock; only accepted units reduce inbound stock and the outstanding obligation. Rejected units remain due from the supplier until accepted replacement stock arrives. This is intentionally a manual prototype workflow: it does not email suppliers, issue official purchase orders, or connect to external systems.

Completed lines contribute to a supplier performance panel showing on-time completion and actual elapsed lead time with sample count. It is a provisional line-level OTIF measure and must not be treated as a robust supplier rating when the sample is small. CSV and multi-sheet XLSX exports include order lines and receipt history. Records persist in localStorage and are not synchronized across devices or users.

Manual browser QA remains outstanding. The workflow does not yet import external PO/receipt workbooks, aggregate multiple SKU lines into a single PO lifecycle, handle returns/credit notes, landed costs, multi-currency, supplier acknowledgements or replacement-order linkage.


## Purchase workbook import — 3 December 2026

The purchase and receiving register now accepts CSV, XLSX and XLS workbooks (20 MB / 100,000 data-row demo limits). The user chooses whether the selected sheet contains purchase-order lines or goods receipts, can select a worksheet in multi-sheet workbooks, maps columns manually with Spanish/English header suggestions, and reviews a sample before validation. Order imports require an existing product SKU and supplier; duplicate order-reference/SKU lines are rejected. Receipt imports require a unique order-reference/SKU match and validate dates, integer quantities, damaged units and outstanding accepted quantities. Re-imported receipt rows are protected by deterministic source keys; order rows are checked against existing reference/SKU pairs. Invalid rows are skipped and reported, valid rows are imported. The workflow runs in the browser and does not upload source files.

Reconciliation logic permits replacement deliveries for previously rejected units while ensuring accepted stock never exceeds the ordered quantity. On-hand stock and inbound stock change only by accepted quantities. Legacy local purchase records derive accepted quantities from their saved receipt details when possible. The user must still verify that the workbook covers the intended supplier/order period and that column mappings are correct.

Not yet included: automatic order-to-receipt sheet matching, multiple currencies, returns/credit notes, purchase-order status from supplier systems, multi-SKU document-level OTIF, partial shipment promises, and integrations. Manual browser QA and spreadsheet round-trip testing remain outstanding.



## Import diagnostics and real-map status — 3 December 2026
Inventory, sales-history, purchase-order and goods-receipt validation now offer a downloadable CSV report explaining rejected rows. The user can correct source data and retry rather than relying only on a short on-screen error summary. The valid rows remain independently importable. The standalone app also reports WebGL context interruption and recovery states for the map.

The supplier map uses MapLibre GL JS with real OpenStreetMap raster tiles. It opens on the Iberian Peninsula and can switch to a globe view. Supplier pins are shown only for explicitly stored, range-validated WGS84 coordinates; no demo supplier is assigned a fabricated location. A user can select a map point and copy its coordinates into a new supplier record. This does not geocode an address, calculate road routes, or track shipments. Public OSM tiles are a prototype dependency, not a production SLA.

A GitHub Actions static quality gate now checks duplicate static HTML IDs, the inline application script, expected implementation markers and JavaScript syntax with Node.js. It is not a browser test. The app still needs hands-on desktop and iOS Safari testing, including Excel round-trip checks. The demo remains localStorage-only with fictional data unless a user imports their own file; imported files are processed in the browser and are not uploaded to a STOCKPULSE server.


## Rendering hardening and coverage-aligned sales panel — 3 December 2026
A targeted template review found malformed opening tags in several dynamic product rows and supplier cards. These templates have been repaired, and product names, SKUs, categories, supplier names, contacts, modal input values and placeholders are escaped before being interpolated into HTML. Scenario narrative content is escaped as well. This reduces injection and rendering risk but is not a full security audit; every render path still requires browser testing with harmless HTML-like test strings.

The sales-history panel now follows the declared coverage window stored with the most recent sales import. Its unit total, SKU grouping and per-day average use the same inclusive number of days as the declared period, instead of always presenting a 30-day denominator. Without an imported coverage declaration, the panel falls back to the last 30 calendar days and labels that fallback. This is a reporting alignment improvement, not verification that the source export was complete.


## Map failure recovery and sales-history overlap warning — 3 December 2026
The map initialization path now checks MapLibre compatibility before creating the map, surfaces the initialization error in the overlay, and offers a retry action. Initial tile/network failures are counted and can trigger a retry state. This improves failure visibility but does not replace browser testing. MapLibre GL JS v6 requires WebGL2; if the device or browser cannot create a usable context, the map cannot render. Official reference: https://maplibre.org/maplibre-gl-js/docs/guides/v5-to-v6-migration-guide/ .

Sales-history import now checks whether the declared coverage window already contains imported transactions. When it does, the user sees the number of existing records and must explicitly confirm merging before the import button is enabled. This is a guardrail, not automatic deduplication: overlapping source exports may still contain legitimate repeated transactions or duplicated lines, so users must reconcile the source files before confirming. Exact transaction identity cannot always be inferred from SKU/date/quantity alone.


MapLibre GPU context errors are also handled after map creation: when MapLibre reports a GPUInitializationError, STOCKPULSE changes the map status, explains that the device cannot render the map, and offers a retry. The static quality workflow passed after this change. This still does not verify the actual map in Safari or Chrome on physical devices.


## Full workspace backup and restore — 3 December 2026
The Data Desk can export a versioned JSON snapshot containing the current local workspace: products, suppliers, sales history and coverage declaration, purchase orders and receipt details, decisions and activity history. Restore checks the format/version, required sections, row-count and file-size limits, product identifiers/SKUs, basic non-negative numeric fields and supplier coordinate ranges. It shows a summary and requires confirmation because restoring replaces the existing local workspace. The file is read in the browser and is not uploaded. The feature is a recovery convenience, not encrypted backup storage or a cloud-sync mechanism; users should store exported files securely. Manual round-trip and malformed-file browser tests remain outstanding.


## Almacén principal y geolocalización operativa — 3 diciembre 2026
El módulo de proveedores permite configurar un almacén principal opcional con nombre, referencia de dirección y coordenadas WGS84 introducidas manualmente. La aplicación valida los rangos geográficos y muestra el hub como marcador diferenciado en el mapa real de MapLibre/OpenStreetMap. El marcador puede seleccionarse para consultar los datos y centrar la cámara. La ubicación se guarda en el mismo almacenamiento local que el resto del espacio de trabajo y aparece en el registro de actividad.

Este hito solo registra una ubicación de referencia: no crea balances por almacén, no distribuye el stock existente, no gestiona transferencias y no calcula rutas. El inventario sigue siendo agregado a nivel de empresa. No se asignan coordenadas automáticamente a partir de direcciones ni se dibujan conexiones logísticas ficticias. La ampliación a múltiples almacenes requiere un esquema de balances por SKU y ubicación, migración versionada desde el stock agregado y un flujo de transferencias con stock en tránsito y recepción controlada. Antes de esa migración se necesita probar conciliación y recuperación de datos. QA de creación/edición/eliminación, persistencia, marcador, vista móvil y restauración de copias sigue pendiente en navegador.


La ubicación del hub principal también queda incluida en la copia JSON completa y se valida al restaurar: nombre no vacío, coordenadas numéricas dentro de rango y dirección textual. El XLSX general incluye ahora una hoja "Almacenes" y las coordenadas de proveedores en su hoja correspondiente. Los backups antiguos que no incluyan el campo de almacén siguen siendo compatibles. La exportación de Excel necesita todavía una prueba real de apertura y round-trip en Excel/LibreOffice.


El usuario también puede seleccionar un punto directamente en el mapa y reutilizar esas coordenadas al configurar el almacén, sin tener que copiarlas manualmente. El guardado sigue requiriendo confirmación en el formulario y el usuario debe verificar que el punto corresponde al emplazamiento real.


## Convertir una recomendación en pedido
Cada recomendación de reposición ofrece ahora "Preparar pedido". La acción abre el formulario de pedido con SKU, proveedor asignado, cantidad sugerida y coste unitario precargados; el usuario puede revisar y modificar todos los campos antes de registrar la línea. Si el producto no tiene un proveedor que exista en el directorio, se solicita asignarlo primero y no se elige otro automáticamente. Se genera una referencia de pedido y se bloquea la combinación duplicada referencia + SKU. Registrar el pedido aumenta el stock entrante, no el stock disponible; las existencias solo aumentan al registrar unidades aceptadas en una recepción. Esta acción registra el pedido en el prototipo local: no lo envía al proveedor.


Las tarjetas de proveedores muestran ahora el rendimiento observado a partir de líneas de pedido completamente recibidas: porcentaje de entregas completas a tiempo, tamaño de muestra y plazo real medio cuando las fechas permiten calcularlo. Se mantiene separado de la fiabilidad, pedidos y retrasos declarados manualmente; no se mezclan ambos conjuntos de datos. Las líneas sin fecha prometida no entran en el denominador de puntualidad. La muestra y la comparabilidad de fechas siguen siendo importantes para interpretar el porcentaje.


## Ventana temporal de tendencias — 4 de diciembre de 2026
Los dos gráficos de ventas del panel principal comparten ahora una ventana de siete días coherente con la fuente: cuando hay historial importado, se anclan al final del periodo de cobertura declarado; si no hay una cobertura declarada, usan la última fecha válida de transacción. En modo demo siguen anclados al día actual. El subtítulo muestra el rango de fechas concreto y diferencia datos importados de demo. Así se evita que un Excel histórico aparezca como siete días recientes sin ventas por comparar fechas distintas. Esta corrección no verifica que el archivo importado esté completo ni sustituye la revisión de actualidad/calidad de datos. QA manual en navegador sigue pendiente.


## Diagnóstico de inventario por SKU — 4 de diciembre de 2026
La vista Insights incluye un diagnóstico por referencia con unidades de venta del periodo declarado, demanda diaria que usa el motor de reposición, cobertura estimada según stock actual y demanda vigente, y capital a coste. La evidencia distingue entre historial completo según la declaración de importación, ventas observadas con cobertura parcial, falta de evidencia y ausencia de ventas cuando el usuario declaró un catálogo completo o un historial completo para el SKU. Los datos no confirmados no se convierten en ventas cero ni en una conclusión de obsolescencia. El informe XLSX incorpora una hoja "Diagnóstico SKU". El indicador de cobertura es una estimación puntual, no rotación contable: no se conservan snapshots históricos de inventario ni se calcula inventario medio. La integridad del archivo original depende de lo que confirme el usuario; STOCKPULSE no puede verificarla por sí solo. QA manual y apertura real del XLSX siguen pendientes.


## Procedencia de datos en la cabecera — 4 de diciembre de 2026
La cabecera diferencia ahora el origen del catálogo (inventario importado o catálogo de demostración) y añade por separado la presencia de historial de ventas importado. Así no se presenta todo el espacio de trabajo como ficticio cuando el usuario ya ha cargado datos reales, ni se confunde importar ventas con sustituir el inventario. La etiqueta se basa en los eventos de importación locales conservados en el historial; si se elimina ese historial fuera del flujo normal, la clasificación puede dejar de reflejar el origen original. El panel lateral aclara que los cálculos se realizan en el dispositivo y que no hay sincronización en la nube. Pruebas de navegador pendientes.


## Automatización de servicios y cuentas por cobrar — 8 de diciembre de 2026
El motor cloud puede leer, desde la copia de trabajo de una organización, tareas de servicio, proyectos, facturas y movimientos de tesorería. Genera recomendaciones para tareas vencidas aún abiertas, hitos de proyecto vencidos o próximos (ventana de tres días), y facturas de servicios vencidas o próximas a vencer con saldo pendiente. Las facturas anuladas y las tareas completadas se excluyen; las tareas asociadas a proyectos completados o cancelados no generan alertas. El saldo pendiente resta exclusivamente movimientos con estado «Confirmado»; los movimientos «Pendiente» se muestran como reservas independientes y no como dinero recibido.

Cada recomendación se guarda como tarea cloud con evidencia, prioridad, vencimiento, clave de idempotencia y una acción propuesta que requiere aprobación. Las decisiones de aprobar/descartar se realizan mediante `decide_automation_task`, una función transaccional que verifica el rol owner/admin/manager, bloquea la tarea mientras decide, cambia el estado y añade una fila inmutable a `automation_task_decisions` y un evento de auditoría. El navegador ya no tiene permisos directos de INSERT/UPDATE/DELETE sobre `automation_tasks`; solo consulta la cola y solicita transiciones por RPC. Las ejecuciones externas se registran en `automation_action_executions`, con clave única por organización, huella de la solicitud, actor, estado, referencia del proveedor y timestamps. El único ejecutor habilitado en esta fase es el envío manualmente autorizado de un email de seguimiento a proveedor; no se ejecutan automáticamente acciones sobre clientes, proyectos, facturas o inventario. Si la conexión con el proveedor falla y no se puede saber si aceptó el mensaje, la ejecución queda `unknown` y bloqueada para evitar duplicados; requiere reconciliación manual, nunca reintento automático. El centro SaaS muestra el historial de decisiones y resultados. Los controles independientes `automationSettings.serviceTasks`, `serviceDeadlines` y `serviceReceivables` permiten desactivar cada categoría; si el campo no existe en snapshots antiguos, la categoría queda activada por defecto. Se han añadido pruebas deterministas para reglas, deduplicación, cobros parciales, reservas pendientes, anulaciones y controles de activación. La nueva migración SQL debe aplicarse y probarse con los cinco roles y dos organizaciones; el envío real debe validarse en un entorno de pruebas de Resend antes de considerar disponible el flujo en producción.


El centro de automatizaciones local también incluye tres reglas visibles y configurables desde el catálogo existente: tareas de servicio vencidas, hitos de proyecto próximos/vencidos y facturas de servicio próximas/vencidas. Las reglas generan señales en la cola local con contexto y recomendación; no actualizan el estado del proyecto, no cambian vencimientos, no registran cobros y no contactan con clientes. Sus controles se guardan dentro de `automationSettings`; al subir una copia de trabajo a cloud, el motor programado utiliza esos mismos ajustes. La cola local y la cola cloud son superficies distintas: una analiza el estado local al pulsar «Analizar operaciones» y la otra analiza la última copia cloud cuando se ejecuta la Edge Function.


## Central automation action governance — 8 December 2026

Cloud automation actions are registered in a shared, fail-closed catalogue at `supabase/functions/_shared/automation-actions.mjs`. Each entry declares a version, compatible task types, execution roles, approval roles, risk class, external side-effect boundary, provider, idempotency requirement, retry policy and dry-run support. An unregistered action is denied by default.

The supplier-email Edge Function now uses this registry and additionally requires a persisted `approved` decision in `automation_task_decisions`, not merely a task status string, before calling the external email provider. The action registry is a policy boundary, not a workflow engine: it does not claim that other action types are executable, and it does not grant capabilities to the browser. New actions must add explicit tests and a provider-specific recovery strategy.

Current email action policy: external communication, explicit human approval, owner/admin/manager/operator execution, deterministic idempotency key, no automatic retry, and manual reconciliation when the provider outcome is ambiguous. A dry-run mode is not advertised as available until it can guarantee that no provider side effect occurs.


## Shared execution planner — 8 December 2026

A shared side-effect-free planner now lives at `supabase/functions/_shared/automation-execution.mjs`. Edge Functions must use it to validate a registered action, supported task type, execution role, approved task state, persisted approval, idempotency key, request fingerprint and versioned payload contract before dispatching a provider request. The planner does not perform I/O or claim that an action succeeded.

The supplier-email function has been routed through this planner. It validates recipient, subject and message size before claiming the execution ledger entry. A dry-run is denied because the current Resend integration has no provider-safe simulation contract. Existing ledger entries remain blocked from automatic replay; a provider-specific reconciliation process is required before retries can be introduced.

The current registry contains only the supplier email action. This is intentional: new action types are not considered executable until their handler, schema, permissions, audit events, idempotency and recovery procedure exist together.


## Aprobación inmutable y reconciliación de ejecuciones — 8 de diciembre de 2026

El envío de correo utiliza exclusivamente el destinatario, asunto y cuerpo almacenados en la propuesta aprobada de la tarea. El navegador no puede sustituir el contenido después de la aprobación. Antes del efecto externo, una RPC transaccional bloquea la tarea, comprueba pertenencia y rol, verifica el tipo y el estado aprobado, exige una decisión persistida e inserta la reserva idempotente. Dos solicitudes concurrentes no pueden reclamar el mismo envío.

Las ejecuciones cuyo resultado queda ambiguo o interrumpido permanecen bloqueadas. La reconciliación es una operación administrativa separada: solo owner/admin pueden ejecutarla, debe aportar evidencia y, para confirmar que el correo se envió, una referencia del proveedor. La RPC bloquea ejecución y tarea, escribe un registro append-only y un evento de auditoría, y cierra los estados de forma transaccional. Si se confirma el envío, la ejecución queda `succeeded` y la tarea `completed`; si se confirma que no se envió, ambas quedan `failed`. La reconciliación nunca llama al proveedor ni reactiva el envío original. No se ofrece todavía una consola UI para esta operación.

La migración `202612080003_automation_execution_reconciliation.sql` y las migraciones anteriores están en la rama de desarrollo, pero no se han aplicado en Supabase. GitHub Actions valida las políticas puras, los tests de regresión, el tipado de Edge Functions y el build React; esto no sustituye pruebas de RLS, RPC, concurrencia ni proveedor en un proyecto Supabase de pruebas.


## Server-authoritative automation plans and usage — 8 December 2026

The organization subscription's server-side `plan_key` is now connected to automation entitlements. A new plan-limit catalogue defines provisional internal defaults for trial, Starter, Growth and Scale. These numbers are validation defaults only; they are not published prices, final packaging or a commercial promise. The database is the source of truth, and browser-supplied plan values are not accepted by the quota functions.

The scheduler reserves one monthly automation run and its candidate task volume through a transaction before inserting generated tasks. Postgres serializes reservations on the organization row and enforces monthly run count, monthly generated-task count and maximum candidate tasks per run. A repeated reservation for the same run is idempotent. A denied reservation prevents the candidate tasks from being inserted.

The external supplier-email claim now checks the organization's subscription status and monthly external-action allowance in the same transaction that reserves the idempotency key and moves the approved task to `in_progress`. This prevents concurrent executions from exceeding the configured external-action cap. Organizations without a subscription row use the trial policy; subscriptions outside `active` or `trialing` are blocked. An unknown plan key or missing policy fails closed.

Current provisional defaults (internal testing only): Trial 25 runs / 100 generated tasks / 25 tasks per run / 5 external actions; Starter 250 / 1,500 / 100 / 100; Growth 1,500 / 10,000 / 500 / 1,000; Scale 10,000 / 100,000 / 5,000 / 10,000. These limits need product, cost and customer validation before they are exposed in pricing pages. User seats, storage, integrations and AI usage are not yet metered by this migration.

The new migration is `202612080004_server_authoritative_automation_entitlements.sql`. It has not been applied to Supabase. GitHub Actions checks the migration's security markers and tests the Edge Function's handling of reservation responses; live database concurrency, billing-state transitions and quota reset behavior still require a dedicated Supabase test project.


The subscriptions panel now requests a read-only usage summary from `get_automation_usage_summary` and displays the organization's current plan, billing period, reserved runs, generated-task allowance, external-action allowance and per-run task cap. The RPC checks organization membership server-side; the browser only renders the returned counters and cannot change the limits. The panel clearly reports when the subscription state blocks automation or when the summary migration is not yet installed.


## Organization seats and invitation controls — 8 December 2026

The plan catalogue now includes a provisional maximum-member allowance: Trial 2, Starter 3, Growth 10 and Scale 30. These numbers mirror the current proposed commercial cards for Starter/Growth/Scale and remain subject to product and cost validation. They are enforced by the server, not by a client-side display.

The invitation Edge Function reserves a seat before creating an Auth invitation. A Postgres transaction locks the organization row, resolves the current subscription plan, counts active members and pending reservations, and rejects invitations when the allowance is full. Reservations are unique per organization/email and expire after 30 minutes if the invitation process is interrupted. A second simultaneous invitation for the same email is rejected rather than reusing the first request's reservation. On success, the member row is inserted (not upserted), then the reservation is released. Existing organization members are rejected, preventing the invitation endpoint from silently overwriting a member's role or even demoting an owner.

A membership-checked `get_organization_seat_usage` RPC returns current members, pending invitations, the plan limit and available seats. The Team & Permissions panel displays `used / limit`, pending invitations and disables the Invite button if the server cannot verify capacity or no seats remain.

The same exact-origin policy is now shared by the cloud automation, invitation, checkout and billing-portal endpoints. Browser origins are accepted only when they match the normalized origin of `APP_BASE_URL`; browser requests are rejected if the setting is missing or mismatched. Requests without an Origin header remain available for server-to-server use. The automation endpoint also handles OPTIONS preflight requests explicitly.

Migration `202612080006_organization_seat_entitlements.sql` has been added but has not been applied to Supabase. GitHub regression checks verify the migration safeguards and invitation sequence; live concurrent invitation tests still require a Supabase test project.


## Server-authoritative plan feature entitlements — 8 December 2026

Migration `202612080008_plan_feature_entitlements.sql` adds provisional, server-owned feature allowances to the plan catalogue. Current engineering defaults: Trial and Starter support one warehouse; Growth supports up to five; Scale supports up to fifty. Demand Intelligence is enabled for Growth and Scale. Advanced integration connections are enabled for Scale only. These values are internal implementation defaults and must be validated against actual support, infrastructure and unit costs before pricing or marketing claims.

A membership-checked `get_organization_entitlements` RPC returns plan, subscription status, feature flags, limits and current usage. Database triggers protect warehouse creation/capacity, sales-history writes and integration-connection creation/updates, so direct PostgREST writes cannot bypass the client UI. Warehouse capacity checks serialize on the organization row to avoid concurrent inserts exceeding the plan cap. Existing records are preserved after downgrade, while new premium usage is blocked.

Multi-company is deliberately disabled for all plans. It must not be presented as a Scale feature until parent/child organization ownership, cross-company roles, consolidated billing and strict tenant isolation are designed and tested. The RPC is connected to the classic SaaS billing panel, which displays server-returned capabilities and warehouse usage. The display is unavailable until migration 008 is applied.

Migration 007 hardens all 20 audited SECURITY DEFINER function signatures, including the two new functions introduced by migration 008. Both migrations remain unapplied to Supabase. GitHub static/regression checks do not replace running the SQL against a disposable Supabase project and testing actual RLS, triggers, concurrency and downgrade behavior.


## Organization command center — 8 December 2026

Migration `202612080009_command_center_summary.sql` adds a read-only, organization-scoped RPC for the overview dashboard. It checks authentication and organization membership before aggregating active products, stockouts, low stock, open/overdue purchase orders, open/high-priority automation tasks, the last 30 days of automation runs, ambiguous executions and the latest eight activity events. It exposes no cross-tenant data and performs no writes.

The success-rate denominator is explicitly limited to finished runs (`succeeded + partial + failed`); queued and running runs are excluded. The displayed numerator counts fully succeeded runs, so partial runs are not silently presented as full successes. The browser refreshes the command center when the organization changes and after automation decisions, automation runs, reconciliations and approved email execution.

The RPC is read-only and membership-checked, but its migration has not been applied to Supabase. Actual SQL execution, RLS behavior, tenant-isolation testing and runtime rendering still require a disposable Supabase environment. The dashboard should show a clear unavailable state until migration 009 exists.


Migration 008 had a malformed literal newline in its multi-company comment/assignment during development. This was corrected in the branch and the plan-entitlement regression test now rejects that escaped-newline pattern. The current CI run includes the corrected migration.


## Supabase operativo y permisos granulares — 8 de diciembre de 2026
El proyecto Supabase conectado ya contiene el esquema STOCKPULSE: 20 migraciones aplicadas, 27 tablas públicas con RLS, catálogo de límites de plan, ledger de decisiones/ejecuciones, centro de mando, cuotas, reservas de miembros y auditoría de permisos. Las tablas de uso, cuotas y reservas internas no conceden acceso directo a los roles del navegador.

El acceso de cada miembro se calcula a partir de su rol y de overrides individuales. Los overrides se limitan al techo del rol: un viewer no puede recibir permisos de escritura, un operator no puede aprobar automatizaciones ni administrar el equipo, y los permisos de administración, facturación, equipo e integraciones no se delegan desde el editor granular. Owner/admin pueden consultar y ajustar los permisos delegables de miembros no administrativos. Cada cambio registra actor, miembro afectado, permiso, valor anterior/nuevo y fecha. Un RPC owner/admin permite consultar el historial con correo del actor y del miembro afectado desde Team & Permissions.

Las políticas restrictivas RLS se combinan con las políticas históricas de rol, de modo que estas últimas ya no amplían por sí solas el acceso. Además, 18 triggers y comprobaciones en RPCs SECURITY DEFINER protegen las rutas de escritura que podrían saltarse RLS. El análisis manual de automatizaciones y el claim de emails aprobados comprueban `automation.run` también en servidor.

Verificación realizada con fixtures sintéticos dentro de transacciones revertidas: un viewer consulta un producto de su organización pero no ve el de otra organización; no obtiene permiso de escritura; y un operator al que el owner/admin le revoca `inventory.manage` no puede ejecutar `apply_stock_movement`. No quedan usuarios, organizaciones ni datos de prueba persistidos.

Las 26 funciones SECURITY DEFINER activas tienen search_path fijado a `pg_catalog, public, auth, pg_temp`. Se añadieron índices para las 23 claves foráneas que carecían de cobertura. El linter ya no informa claves foráneas sin índice; conserva avisos por funciones SECURITY DEFINER expuestas a authenticated, correspondientes a RPCs deliberados que contienen controles internos, y por índices todavía no utilizados porque la base está vacía.

Pendiente antes de un piloto: pruebas completas con usuarios Auth reales y dos organizaciones, concurrencia de cuotas/invitaciones/claims, configurar el origen exacto `APP_BASE_URL`, completar secretos de proveedores y desplegar/probar Edge Functions. No se han enviado emails, iniciado pagos, desplegado funciones ni realizado un deploy de frontend.


Verificación adicional de permisos y CI — 8 de diciembre de 2026:
- Pruebas SQL con usuarios y organizaciones sintéticos dentro de transacciones revertidas: viewer solo consulta su organización; operator al que se revoca `inventory.manage` no puede actualizar productos ni registrar movimientos por RPC; viewer no puede consultar el historial de permisos; y admin no puede elevar a viewer por encima del techo de su rol.
- La auditoría de permisos devuelve actor y miembro objetivo, con sus correos, y está limitada a owner/admin.
- Supabase linter: cero incidencias críticas y cero claves foráneas sin índice. Persisten 19 avisos de SECURITY DEFINER expuestas a authenticated; son RPCs de aplicación con comprobaciones internas, pero deben revisarse individualmente antes de producción.
- GitHub Actions CI #511 pasó en el code head `f88eedc61ee887f2049b12f65db63fc32a8bc21c`: static checks, pruebas de negocio y automatizaciones, regresión de permisos, auditoría de 26 SECURITY DEFINER, Deno type-check y build React + TypeScript. https://github.com/jaimefg19034/StockPulse/actions/runs/48146320415
- Las Edge Functions siguen sin desplegarse: faltan el origen definitivo del frontend y secretos de proveedores. No se han enviado correos ni procesado pagos.


Robustez del scheduler y exposición Data API — 8 de diciembre de 2026:
- La deduplicación del scheduler ahora consulta tareas activas sin límite temporal y tareas recientes de siete días; paginación en bloques de 500 evita que el límite de filas deje fuera tareas abiertas antiguas.
- Las tareas pending, approved e in_progress permanecen deduplicadas hasta resolverse; tareas cerradas mantienen siete días de enfriamiento antes de poder generar una nueva recomendación.
- El proyecto Supabase aplica grants explícitos para el Data API: 21 tablas de aplicación accesibles según RLS, seis tablas internas sin acceso directo desde el navegador y ninguna tabla pública concedida a anon. Las 27 tablas mantienen RLS.
- README y runbook de despliegue reflejan el estado real de la base conectada. Las funciones Edge continúan sin desplegar y Stripe/Resend siguen desactivados.


Baseline de seguridad reproducible:
- Se incorpora `supabase/tests/security_baseline.sql` con 11 aserciones pgTAP para RLS, grants del Data API, permisos anon/authenticated, identidad del caller y search_path de SECURITY DEFINER.
- La suite se ejecuta en el stack local con `supabase test db`; no se instala pgTAP ni se modifica el proyecto Supabase conectado para este test.
- El runbook usa Supabase CLI v3 y exige indicar el proyecto remoto explícitamente al desplegar funciones.


## Decision queue prioritization — 8 December 2026

The local command centre combines inventory, supplier, purchase-order and service-operation exceptions in one compact action queue. Signals are ranked first by severity, then by overdue age, proximity to an upcoming due date and bounded business impact (such as units pending or receivable size). Deterministic tie-breaks keep the order stable. Date-driven signals require a valid ISO calendar date; malformed imported dates are ignored rather than shown as overdue. The panel defaults to a compact top-four view, explicitly reports the total and visible counts, and offers an accessible “Mostrar todas / Mostrar menos” control so operators can inspect the complete ranked queue without leaving the command centre. This is a transparent rules-based ranking, not an AI prediction or an automatic action. CI #576 validates six simultaneous service signals, overdue-age ordering, top-four rendering, invalid-date handling and expand/collapse behavior: https://github.com/jaimefg19034/StockPulse/actions/runs/48165882809.


## Service overview actions — 8 December 2026

The service-oriented overview's next-action table is actionable: selecting a task opens the Clientes y proyectos workspace with its task title prefilled in the task search; selecting an invoice opens the same workspace with its exact invoice ID prefilled. The table retains task/invoice type, owner or customer, due date and status. This is local prototype navigation and filtering, not a notification, payment collection or background reminder. Browser QA remains pending.


## Service task blocking and status history — 8 December 2026

Service tasks now require a meaningful blocking reason before they can be saved as `Bloqueada`. The reason is visible in the task workspace and in the service overview action queue, and is searchable alongside the task title and project context. Editing a task records a status-change event with the previous and new state in the browser-local activity history. Completing or reopening a task clears any stale blocking reason. This history is a local workspace aid, not an immutable or multi-user audit log. Static regression assertions have been added; the full GitHub Actions quality gate and desktop/mobile browser QA remain outstanding.


## Linked record consistency — 8 December 2026

Project and customer names are denormalized into service tasks, invoices and direct-cost entries for readable tables and exports. Editing a project now propagates its current title and customer identity to linked tasks, service invoices and project costs using the stable project ID. Renaming a customer updates its linked projects and child records while retaining the customer ID as the relationship key; new direct project costs also store that ID. Regression assertions cover these propagation paths. Full PR CI and browser QA with populated cross-module records remain pending.


## Exact task deep links — 8 December 2026

The service command-centre now carries the stable task record ID in its task action instead of relying on the visible title. The task workspace search includes the record ID, so tasks with identical titles in different projects can be addressed independently. Invoice deep links already use the exact invoice ID. Regression assertions cover the ID-based task path; browser QA with duplicate task titles remains outstanding.


## Indicadores económicos por proyecto — 10 de diciembre de 2026

La vista de proyectos distingue valor previsto, facturación emitida, cobros confirmados, costes directos registrados, contribución facturada y saldo pendiente. Añade dos ratios de gestión: tasa de cobro (cobros confirmados / facturación emitida) y contribución sobre facturación ((facturación emitida − costes directos) / facturación emitida). Ambos quedan sin porcentaje cuando todavía no hay facturación. Las reservas pendientes no se cuentan como cobro. La contribución no se presenta como beneficio contable ni margen neto: no incluye impuestos, costes indirectos ni ajustes no registrados. Cada fila permite abrir el proyecto exacto mediante su ID estable. La regresión determinista cubre ambos ratios y el contrato de navegación; QA de navegador y CI completa siguen pendientes.


## Project cost settlement visibility — 10 December 2026

Project-level direct costs now show their total and a settlement breakdown: paid, pending and unclassified (for legacy or unexpected statuses). The contribution measure continues to subtract all linked direct costs. A separate partial cash contribution subtracts only explicitly paid project costs from confirmed service-invoice collections; it is not total cash flow or accounting profit. Unknown legacy statuses are never inferred as paid. Mobile table behavior remains subject to browser QA.


## Historial de estados de proyectos — 10 de diciembre de 2026

Cada cambio de estado de un proyecto registra en el historial local el estado anterior y el nuevo, junto con el cliente y el momento del cambio. Se conserva además el evento general de edición del proyecto. Este historial es local al navegador y no debe presentarse como una auditoría inmutable ni multiusuario.


## Project lifecycle cockpit — 12 December 2026

The project list now combines delivery and financial tail indicators in the same project row: unfinished and overdue tasks, open receivables after confirmed collections, pending collection reservations, pending direct costs and costs whose payment status is unknown. A completed/cancelled project with unfinished tasks is explicitly flagged rather than appearing fully closed based only on its status. Tasks in a closed project cannot be reopened or moved back into active work until the project is reactivated; operators may still complete residual tasks and edit their details without changing status. Voided invoices and unrelated project records are excluded. This remains a browser-local operational view, not a statutory accounting report or immutable multi-user audit log. Deterministic regression tests cover project isolation and lifecycle transitions; browser QA remains outstanding.


## Automation builder and safe local execution — 12 December 2026

The browser prototype now includes a no-code builder for custom rules. Supported triggers are stock at/below a configured threshold, overdue purchase delivery, supplier reliability at/below a configured percentage, overdue service tasks and overdue service invoices. Compatible actions create a review task, propose preparing a purchase order, or prepare a supplier follow-up draft. Purchase orders still require an operator to complete and confirm the purchasing form. Supplier messages remain editable drafts and are never sent by this prototype.

The local engine now suppresses duplicate open/in-progress/drafted tasks indefinitely, applies a seven-day cooldown to recently completed or dismissed signals, refreshes the evidence on existing open tasks, and flags drafts when the underlying order changes. Date-driven rules reject impossible calendar dates. Purchase approval is tied to the exact originating task and SKU, and cancelling a purchase modal cannot leave a stale task reference. Draft review validates and saves the recipient, subject and body without sending.

**Important boundary:** these rules are stored in the browser's local workspace and run only when the operator manually starts an analysis. This is not a background scheduler or a multi-tenant cloud automation service. Authenticated server-side scheduling, tenant isolation, durable execution logs, retries, provider integrations and explicit external-action approvals remain required before production automation.
