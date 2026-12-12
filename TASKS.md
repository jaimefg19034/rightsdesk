# STOCKPULSE — Build and validation board

## Product direction
- [x] Add end-to-end product execution plan: initial segment, complete workflow, exception data contract, automation safety ladder, release gates, discovery and metrics (2026-12-12)
- [ ] Execute P0 reliability/browser QA before adding major feature breadth; record reproducible defects and fixes
- [ ] Validate spreadsheet-first purchasing workflow with 10 operators, 3 permitted sanitized examples and 2 supervised pilot expressions of interest
- [x] Select STOCKPULSE: operations intelligence and exception automation
- [x] Research operator pain, competition, feature gaps and risks
- [x] Define spreadsheet-first purchasing and supplier-exception workflow with transparent calculations
- [x] Build standalone browser demo with fictional data
- [x] Reframe command centre and navigation around operational exceptions and automation
- [x] Add fifth local/cloud automation rule for incomplete product master data
- [x] Add bounded duplicate suppression for dismissed local automation tasks
- [x] Extend CI checks for the operations-first experience and cloud automation safeguards
- [ ] Run manual QA on desktop and mobile browsers
- [ ] Test CSV import against malformed files and edge cases
- [ ] Conduct 10 discovery interviews with product-business operators
- [ ] Obtain 3 sanitized example workflows/exports with explicit permission
- [ ] Secure 2 supervised pilot expressions of interest
- [ ] Measure recommendation acceptance, time saved, forecast error and stockout/overstock impact
- [ ] Make GO / PIVOT / NO-GO decision before live integrations or SaaS infrastructure

## Demo functionality
- [x] Dashboard: panel de calidad de señal con cobertura por SKU, antigüedad del último registro y referencias sin ventas recientes
- [x] Dashboard: demanda semanal y gráfico de tendencia usan fechas locales y ventas importadas cuando existen
- [x] Visual refinement v1: control-room styling, layered panels, improved charts and horizontal mobile navigation
- [x] Visual system v2: shared design tokens, refined hierarchy, surfaces, typography, table density, button states, mobile safe-area and reduced-motion support
- [ ] Visual QA: inspect every view at desktop/tablet/mobile widths and correct overflow, contrast, spacing and interaction inconsistencies
- [x] Command centre and KPI cards
- [x] Demand trend SVG chart and stock-health donut
- [x] Real MapLibre/OpenStreetMap map centered on Iberia with globe view; supplier pins only for verified user-entered coordinates
- [ ] Browser QA: map interactions, touch gestures, zoom boundaries and small-screen layout\n- [x] Map refreshes when suppliers are added/edited and shows every supplier as a selectable node
- [x] Interactive what-if simulator for demand shocks and supplier delays
- [x] Local audit/activity timeline for stock adjustments, reviews, product/supplier changes and CSV imports
- [x] Inventory list, search and filters
- [x] Add/edit products
- [x] Stock adjustments
- [x] Reorder recommendations and review state
- [x] Supplier overview and add supplier
- [x] Insights and category capital view
- [x] CSV inventory export and draft purchase export
- [x] CSV formula-injection guard for suspicious text cells (tab-prefixed in spreadsheet-oriented exports)
- [x] Deterministic operational alert centre for critical stock, reorder point, excess cover and supplier warning signals
- [x] CSV template and import with quoted-field parsing and row validation\n- [x] XLSX/XLS/CSV Data Desk with automatic column mapping, editable mappings and preview\n- [x] Multi-sheet Excel import: choose the worksheet for inventory and sales-history files\n- [x] Multi-sheet Excel export: inventory, sales history and supplier directory\n- [x] Excel export for purchase plan, insights and sales history; CSV fallback remains available
- [x] Local browser persistence and reset demo
- [x] Safe fallback for browser storage failures and legacy demo state
- [ ] QA: edited purchase quantities reflected consistently in every view/export
- [x] Parser unit check: semicolon CSV, quoted commas and escaped quotes
- [ ] Browser QA: malformed CSV/Excel edge cases and full import workflow
- [ ] Verify CSV formula guard behavior in Excel and LibreOffice; tab prefix is a viewing mitigation, not a universal interchange format\n- [x] Upgrade SheetJS to official 0.20.3 browser build and add export error handling / safer file download\n- [ ] Verify XLSX library CDN availability and workbook import/export on desktop/mobile browsers
- [ ] Browser QA: simulator sliders, mobile layout and scenario calculations
- [x] Add Excel/CSV Data Desk with header mapping, preview, row validation and XLSX/CSV export (inventory sheet only)\n- [x] Add sales-history import (date, SKU, quantity) and calculate a transparent 30-calendar-day average demand for matching SKUs\n- [ ] Add configurable history window and incomplete-period warning/coverage checks\n- [ ] Add structured purchase-order and supplier delivery-history imports with validation\n- [ ] Evaluate any future AI assistant against real tasks; never label rule-based calculations as AI


- [x] Fix Spanish-local date parsing (avoid UTC day shift) and validate impossible calendar dates in sales history
- [x] Refresh demand to zero for SKUs present in imported history but with no sales in the last 30 days (avoid stale demo demand)
- [x] Unit-check ISO, Spanish date, invalid date and Excel serial parsing; full browser import QA still pending
- [x] Reject future-dated sales transactions during import validation

- [x] Inventory import preview reports valid rows, rejected rows, new SKUs and existing SKUs to update
- [x] Case-insensitive duplicate SKU detection within inventory imports
- [x] Supplier network highlights low reliability / high delay-rate suppliers with distinct route and node styling
- [x] Insights view and XLSX report include inbound stock value and proposed purchase spend
- [ ] Browser QA: verify alert navigation, supplier-risk styling and six-card financial layout on mobile
- [x] Import validates CSV/XLS/XLSX extensions and applies 20 MB / 100,000-row demo limits
- [x] CSV export guard unit-checked against formula prefixes, ordinary text and numeric cells
- [x] JavaScript syntax check after alert, import, map and financial analytics changes
- [ ] Full browser E2E and real Excel/LibreOffice compatibility test remains outstanding
## CEO and company organisation
- [x] Define responsibilities and governance principles in product/STOCKPULSE_MVP.md
- [x] Add CEO operating model and weekly cadence in company/OPERATING_MODEL.md
- [ ] After validation, map actual people, availability and decision rights (RACI)
- [ ] Define founder/CEO priorities, weekly operating cadence and KPI dashboard
- [ ] Adult/guardian support for contracts, money, legal/accounting and customer-data decisions

## Active files
- [Customer research](research/STOCKPULSE_CUSTOMER_RESEARCH.md)\n- [Product and implementation research](research/STOCKPULSE_PRODUCT_RESEARCH.md)
- [MVP specification and company organisation](product/STOCKPULSE_MVP.md)
- [Functional demo](prototype/stockpulse/index.html)

## Guardrails
- Demo uses fictional data; localStorage only.
- No live supplier connections, supplier portal, external order transmission, POS, accounting or ecommerce integrations. A manual local purchase-order/receipt register exists; it does not send orders.
- No autonomous buying and no claim that simple baseline estimates are AI forecasts.
- No paid APIs, subscriptions, domain, ads or payment setup.
- Founder is a minor; involve a guardian before contracts, paid services, public commercial launch or processing real business data.


## Data reliability update — 2026-12-03
- [x] Sales-history import requires an explicit covered date range and rejects transactions outside it.
- [x] Demand averages use the declared inclusive coverage window rather than assuming every import spans 30 days.
- [x] Partial/unverified sales imports are retained for analysis but do not alter demand or purchase recommendations.
- [x] Separate confirmations distinguish complete history for listed SKUs from a complete catalogue export; only the latter can set absent SKUs to zero demand.
- [x] Dashboard data-quality caveat records the period and completeness assumption.
- [ ] Browser QA: verify both completeness paths with representative partial and full exports, including overlapping imports and duplicate rows.

- [x] Sales imports now require an explicit coverage window; partial exports cannot silently reset demand or turn absent rows into zero sales.
- [x] Imported product and supplier text is HTML-escaped in the principal dashboard, inventory, purchasing, simulator and supplier-card templates to reduce stored markup/script injection risk.
- [ ] Security QA: inject harmless HTML-like strings in SKU, product, supplier and contact fields, then verify every rendered view and exported file treats them as text.


## Network map + visual system v3 — 2026-12-03
- [x] Rework supplier network map with layered ocean/grid/terrain styling, restrained HUD overlays, improved map panel hierarchy and responsive controls.
- [x] Add animated route pulses and a pulsing central hub; retain selectable supplier nodes, risk styling, route toggle, pan/zoom and keyboard selection.
- [x] Keep the map explicitly illustrative; no real coordinates, geocoding, GPS, live tracking or actual route distances are implied.
- [ ] Browser QA: verify MapLibre/WebGL/tile loading, map crop on iPhone and desktop, touch gestures, globe, attribution and supplier marker selection.
- [ ] Visual QA: review every dashboard view at 390px, tablet and desktop widths; compare hierarchy, contrast, density, focus states and empty/error states.


## Real geographic map v4 — 2026-12-03
- [x] Replace the schematic Iberia SVG with MapLibre GL JS and real OpenStreetMap raster cartography.
- [x] Start centered on the Iberian Peninsula; add a world view using MapLibre globe projection, plus zoom, navigation and scale controls.
- [x] Keep visible OpenStreetMap attribution and use the standard HTTPS tile endpoint without bulk download or prefetch.
- [x] Remove fictional supplier city anchors and synthetic routes. Plot supplier markers only when both valid latitude and longitude are explicitly present.
- [x] Add optional WGS84 latitude/longitude fields to the supplier creation form and validate coordinate ranges; empty/null coordinates are not treated as 0,0.
- [x] Add live counts for located and unlocated suppliers; resize the map when the Suppliers view becomes visible.
- [ ] Browser QA: verify MapLibre ESM/CDN load, tile loading/CORS, WebGL on iOS Safari and desktop, globe projection, attribution visibility, map resize, marker selection and offline/error states.
- [ ] Add an optional real warehouse/hub coordinate in company settings before drawing actual supplier-to-warehouse routes.
- [ ] Before commercial launch or meaningful traffic, select a production tile provider or self-host; do not assume public OSM tile servers provide an SLA.
- [ ] Consider address geocoding only after selecting a provider and complying with its usage policy; never bulk geocode the supplier list without authorization.

- [x] Add click-to-select coordinates on the real map; users can pass the selected WGS84 point into the new-supplier form without a separate geocoding service.


## Purchase orders and receipts — 2026-12-03
- [x] Add manual purchase-order line registration with supplier, SKU, quantity, order date, promised date and unit cost.
- [x] Add partial goods-receipt recording with gross, accepted and damaged/rejected quantities.
- [x] Increase on-hand stock only by accepted quantities; reduce inbound and supplier outstanding quantities only by accepted units.
- [x] Keep rejected quantities outstanding until accepted replacement stock arrives.
- [x] Derive line-level on-time completion and actual lead time from fully accepted lines; show sample count.
- [x] Export purchase and receipt history to CSV and multi-sheet XLSX.
- [ ] Browser QA: purchase workbook import in Safari/Chrome, multi-sheet selection, repeated-file idempotency, damaged/replacement receipt edge cases, legacy localStorage migration, and CSV/XLSX exports.
- [x] Add CSV/XLS/XLSX import for purchase-order lines and goods receipts, including sheet selection, column mapping, preview, validation, duplicate checks and local-only processing.
- [x] Add ready-to-use CSV templates for purchase-order lines and goods receipts.
- [ ] Later: aggregate line-level performance to PO-level OTIF; model returns, credit notes, landed cost and supplier-confirmed date changes.


- [x] Migrate legacy purchase records by deriving accepted quantities from saved receipt details when acceptedQty was not previously stored.
- [x] Reconcile replacement deliveries: rejected units stay outstanding, but further gross receipts are blocked once accepted quantity fulfils the order.



## Quality gate + import diagnostics — 2026-12-03
- [x] Add downloadable CSV error reports to inventory, sales-history, purchase-order and goods-receipt validation flows. The report contains rejected-row explanations; valid rows remain separately importable.
- [x] Add a Python static quality checker for duplicate static HTML IDs, expected inline application script, required implementation markers and Node.js syntax validation.
- [x] Add GitHub Actions quality gate for pushes and pull requests touching STOCKPULSE or its checker.
- [x] Add map WebGL context interruption/recovery status messaging.
- [x] GitHub Actions static quality gate passed on the app commit after the import-report syntax fix; duplicate IDs and Node.js syntax checks passed.
- [ ] Run real browser QA on desktop Chrome and iOS Safari; static checks do not prove map rendering, CDN availability, touch behavior or Excel compatibility.


## Rendering safety + sales-period consistency — 2026-12-03
- [x] Repair malformed opening tags in scenario, command-centre, inventory and supplier-card templates; retain HTML escaping for imported product/supplier values.
- [x] Escape modal input values and placeholders before placing imported values into HTML attributes.
- [x] Escape dynamic category options and scenario narrative content.
- [x] Align the sales-history KPI and SKU table with the explicitly declared import coverage window instead of always dividing by 30 days.
- [x] Expand static checks to reject known malformed dynamic HTML fragments and require the sales-coverage UI markers.
- [ ] Browser QA: verify imported text containing harmless HTML-like payloads remains inert in every view and modal.
- [ ] Browser QA: verify the declared coverage dates, per-SKU daily averages and partial-history caveat across multiple imports.


## Map recovery + sales import overlap guard — 2026-12-03
- [x] Add MapLibre compatibility check before map creation and show the actual initialization error in the fallback overlay.
- [x] Add a user-triggered retry action for map initialization and repeated initial tile/network failures.
- [x] Keep retry overlay accessible and provide a non-spinning failure state.
- [x] Detect existing sales-history rows inside a new import's declared date window.
- [x] Require explicit user confirmation before merging an overlapping sales-history period; display the existing record count and warn about potential duplicates.
- [ ] Browser QA: test WebGL2-disabled / hardware-acceleration-disabled cases, CDN failures, OSM tile failures and retry behavior.
- [ ] Browser QA: test same-file re-import, exact overlapping exports, partial overlaps, identical same-day transactions and the confirmation gate.


- [x] Handle MapLibre GPUInitializationError events after map creation and offer recovery messaging if WebGL2 context recreation fails.
- [x] Latest GitHub Actions static-quality run completed successfully after the GPU recovery change: https://github.com/jaimefg19034/rightsdesk/actions/runs/47209330877


## Workspace backup and recovery — 2026-12-03
- [x] Add full local JSON backup export for inventory, suppliers, sales history, purchase orders/receipts, decisions and activity history.
- [x] Add restore flow with file-size cap, format/version checks, required-section checks, row-count limits, product/SKU validation, numeric bounds and supplier coordinate bounds.
- [x] Require explicit confirmation before replacing the current local workspace; imported backup is processed locally and is not uploaded.
- [x] Handle UTF-8 BOM emitted by the browser download helper when reading JSON backups.
- [x] Extend the static quality gate to require backup/restore implementation markers.
- [ ] Browser QA: export a populated workspace, clear/reset, restore, compare all records and check purchases/receipts, sales coverage, history and supplier coordinates; test malformed JSON, unsupported versions, oversized files and cancellation.
- [ ] Add a migration/version strategy before changing the backup schema or introducing multi-warehouse balances.


## Almacén principal y base geográfica — 2026-12-03
- [x] Añadir un almacén principal opcional al estado local, manteniendo compatibilidad con espacios de trabajo antiguos sin ese campo.
- [x] Permitir configurar/editar nombre, referencia de dirección y coordenadas WGS84 verificadas manualmente.
- [x] Validar latitud y longitud dentro de sus rangos y exigir ambas coordenadas antes de guardar.
- [x] Representar el almacén con un marcador visual distinto de los proveedores en el mapa real.
- [x] Mostrar sus datos y permitir centrar el mapa en el hub.
- [x] Añadir la ubicación del almacén al registro local de actividad.
- [ ] Browser QA: crear, editar y eliminar el almacén; comprobar persistencia al recargar, marcador y vista móvil.
- [ ] Añadir modelo de múltiples almacenes y saldos por almacén con migración/versionado explícito; no modificar el stock agregado hasta que la conciliación esté probada.
- [ ] Implementar transferencias entre almacenes con estados, stock en tránsito, recepción parcial y reversión segura antes de exponerlas como operativa.
- [ ] Seleccionar proveedor de geocodificación y routing antes de dibujar rutas viarias o mostrar distancias/ETAs. Las coordenadas actuales son manuales y no hay rutas.


- [x] Include the primary warehouse and supplier coordinates in the full workspace backup/restore payload; validate the warehouse coordinate pair and address type before replacing local data.
- [x] Add an "Almacenes" worksheet to the general XLSX export and include supplier WGS84 columns in the supplier worksheet.
- [ ] Browser QA: verify the Almacenes worksheet opens correctly in Excel/LibreOffice and that legacy backups without a warehouse still restore cleanly.


- [x] Reuse the map's manually selected coordinate for warehouse configuration, with a separate action from the supplier workflow; keep the point visibly user-selected until saved.


## Reposición a pedido — 2026-12-03
- [x] Add a "Preparar pedido" action to each replenishment recommendation.
- [x] Prefill SKU, assigned supplier, suggested quantity and unit cost in the purchase-order form; allow review/edit before registration.
- [x] Generate a draft reference and prevent duplicate order reference + SKU lines.
- [x] Require a registered supplier assignment; do not silently assign a different supplier.
- [ ] Browser QA: check prefilled values, edit quantities, missing supplier, duplicate reference, and ensure the order only changes inbound stock after explicit registration.


- [x] Display observed supplier delivery performance on supplier cards when completed purchase lines exist, separately from manually declared reliability/orders/delays.
- [x] Calculate observed on-time share only for completed lines with promised dates and show actual average lead time only where dates are available.
- [ ] Browser QA: compare supplier card metrics with purchasing tab calculations; verify zero-sample, missing-date and late-delivery cases.


## Ventana temporal de tendencias — 2026-12-04
- [x] Anclar los gráficos de ventas de 7 días al final del periodo de cobertura declarado en el último historial importado; si no existe cobertura declarada, usar la última fecha de transacción válida.
- [x] Mantener el gráfico demo anclado al día actual.
- [x] Mostrar en ambos gráficos el rango de fechas exacto y distinguir ventas importadas de datos demo.
- [ ] Browser QA: importar un historial antiguo, comprobar que ambos gráficos muestran los últimos siete días de su periodo y no siete días actuales vacíos; repetir con cobertura actual, historial sin cobertura declarada, fechas no válidas y estado demo.


## Diagnóstico de inventario por SKU — 4 de diciembre de 2026
- [x] Añadir tabla por referencia con unidades observadas en el periodo, demanda diaria utilizada, cobertura estimada y capital a coste.
- [x] Diferenciar historial completo declarado, ventas observadas con cobertura parcial, ausencia de evidencia y SKU sin ventas en un periodo completo declarado.
- [x] No etiquetar el cálculo como rotación histórica: no existen snapshots de stock medio.
- [x] Añadir hoja "Diagnóstico SKU" al informe Excel, manteniendo explícitamente el estado no verificado.
- [ ] Browser QA: validar importación all-SKU, cobertura completa por SKU, cobertura parcial, SKU ausente, SKU con línea de cantidad cero y SKU sin historial; revisar la hoja XLSX con Excel/LibreOffice.


## Procedencia visible de los datos — 4 de diciembre de 2026
- [x] Sustituir la etiqueta DEMO fija por un indicador dinámico que diferencia inventario importado de demostración e historial de ventas importado.
- [x] Aclarar en el panel lateral que el procesamiento se realiza en el dispositivo y que no existe sincronización en la nube.
- [ ] Browser QA: importar solo inventario, solo ventas y ambos; comprobar etiqueta, título accesible, restauración de backup y reinicio demo.


- [x] Corregir separadores literales `\\n` que se habían quedado dentro de dos bloques de reglas CSS; normalizados como saltos de línea reales para que los selectores del centro de alertas y la visualización de red se interpreten correctamente.
- [ ] Browser QA: comprobar visualmente la red logística y el centro de alertas en escritorio y móvil después de la limpieza CSS.


## Sistema visual unificado v3 — 4 de diciembre de 2026
- [x] Consolidar superficies, jerarquía tipográfica, estados interactivos y tokens de interfaz para dashboard, inventario, compras, proveedores, simulador, datos e insights.
- [x] Corregir la cuadrícula de métricas para que pase a dos columnas en tablet/móvil; apilar dashboards analíticos y tarjetas de proveedores en pantallas estrechas.
- [x] Mejorar formularios, foco visible, estados deshabilitados, diálogos, tablas desplazables y áreas táctiles.
- [ ] Browser QA visual: 1440 px, 1024 px, 390 px y 320 px; revisar scroll horizontal de tablas, navegación inferior, modales con teclado iOS, mapa y paneles analíticos.
- [ ] Auditoría real WCAG 2.2 AA: medir contraste de texto/controles, comprobar teclado y VoiceOver; no declarar conformidad hasta completar las pruebas.

- [x] Añadir enlace de salto al contenido, nombre accesible de navegación principal y `aria-current` dinámico para la sección activa.
- [ ] Browser QA: recorrer todas las secciones con teclado/VoiceOver y verificar que el foco llega al contenido principal y el lector anuncia la sección activa.


## 2026-12-04 — Rediseño visual futurista global
- Aplicada una nueva dirección visual de mayor impacto en toda la aplicación: navegación lateral tipo centro de operaciones, superficies de cristal oscuro, acentos cian/menta, jerarquía tipográfica más marcada, métricas más grandes, paneles con profundidad, tablas y formularios con contraste reforzado y estados interactivos coherentes.
- El rediseño alcanza dashboard, inventario, compras, proveedores, insights, simulador, Data Desk, modales y mapa; no se limita al mapa.
- Mantiene la lógica funcional y los datos existentes: se ha añadido una capa de presentación CSS sin sustituir controladores ni estructuras de datos.
- Pendiente de verificación visual real en navegador y dispositivos. El commit en GitHub no implica que exista una publicación web automática; confirmar despliegue/preview antes de validar el aspecto final.


## 2026-12-04 — Navegación y búsqueda global
- [x] Añadir búsqueda global de productos, SKU y proveedores desde la cabecera.
- [x] Permitir abrir una referencia directamente en Inventario con el SKU filtrado, o localizar un proveedor en su directorio.
- [x] Incorporar acceso rápido con Ctrl/⌘ + K, cierre con Escape, resultados vacíos y etiquetas accesibles.
- [x] Añadir filtro por nombre/categoría en el directorio de proveedores y mantener la consulta al volver a renderizar.
- [x] Adaptar la cabecera y el directorio a escritorio, tablet y móvil.
- [x] Ampliar el quality gate estático para exigir la presencia de la búsqueda y el filtro.
- [ ] Browser QA: probar Ctrl/⌘ + K, Enter, Escape, clic fuera, resultados sin coincidencias, IDs de producto, proveedores con nombres repetidos y anchos 1440/1024/390/320 px.
- [ ] Validar el combobox/listbox con teclado y VoiceOver; la semántica añadida requiere comprobación con lector real.
- [ ] No declarar el rediseño visual terminado hasta comparar capturas reales de navegador con los mockups de referencia.


## 2026-12-04 — Vistas de inventario guardadas
- [x] Añadir selector de vistas guardadas a la tabla de inventario.
- [x] Permitir guardar los filtros actuales de texto, categoría y estado con nombre personalizado.
- [x] Permitir recuperar o eliminar vistas.
- [x] Persistir las vistas en localStorage separado del inventario y limitar el máximo a 20.
- [x] Escapar nombres guardados y adaptar la barra a escritorio y móvil.
- [x] Añadir marcadores al quality gate estático.
- [ ] Browser QA: guardar, aplicar, eliminar, duplicados, cancelar el diálogo de nombre, storage bloqueado/lleno, filtros con categorías cambiantes, caracteres especiales y móvil 320–390 px.


## 2026-12-04 — Alertas con navegación directa
- [x] Convertir las acciones del Centro de alertas en enlaces contextuales a la referencia afectada.
- [x] Al abrir una alerta de producto, navegar a Inventario y filtrar por su SKU; al abrir una alerta de proveedor, abrir el directorio con ese proveedor filtrado.
- [x] Escapar etiquetas, referencias, destinos y textos de acción antes de insertarlos en HTML dinámico.
- [x] Ampliar el quality gate estático para exigir los atributos de navegación contextual.
- [ ] Browser QA: probar SKU con caracteres especiales, proveedores con nombres repetidos, resultados vacíos, filtros previos y retorno desde otras secciones.


## Histórico de inventario por fotografías — 5 de diciembre de 2026
- Añadida captura manual de una fotografía del saldo que STOCKPULSE muestra en ese momento: fecha, SKU, nombre, unidades y coste unitario.
- Se impide duplicar un corte en el mismo día y se limita el histórico a 365 fotografías. Se confirma expresamente que la captura no es un recuento físico.
- Insights muestra los últimos cortes, unidades registradas, capital a coste y variación de capital respecto al corte anterior.
- Las fotografías se incluyen en la copia JSON, se validan al restaurar y se exportan en una hoja XLSX propia.
- Los espacios de trabajo y copias antiguas sin inventorySnapshots siguen siendo compatibles.
- Límite importante: son instantáneas manuales del saldo local, no un libro de movimientos ni un registro de recuentos físicos. No atribuyen variaciones a ventas, recepciones, ajustes o transferencias; no calculan rotación real ni precisión de inventario.
- QA pendiente: guardar dos cortes en fechas distintas, modificar stock/coste entre ellos, revisar diferencias, duplicado diario, límite, copia/restauración antigua y nueva, exportación XLSX y localStorage lleno/bloqueado. No se ha hecho prueba de navegador real.


## Recuento físico y conciliación de existencias — 5 de diciembre de 2026
- La acción de ajuste de una referencia ahora solicita la cantidad realmente contada, muestra el saldo de sistema y calcula la diferencia antes de aplicar el nuevo saldo.
- Exige cantidad finita y no negativa; si el recuento coincide no crea un movimiento.
- Guarda evento `stock_count` con SKU, nombre, saldo anterior, cantidad contada, diferencia, motivo y fecha. El registro de actividad muestra la conciliación.
- Motivos: recuento físico, mercancía dañada, pérdida/merma, error de registro u otro.
- Límite: flujo manual de una referencia cada vez; no congela movimientos concurrentes, no tiene aprobación, doble conteo ni evidencia adjunta. No equivale a un módulo WMS de inventario cíclico.
- QA pendiente: valores cero, decimales, negativos, vacíos, diferencias positivas/negativas, coincidencia, referencias eliminadas y exportación/backup del historial.


## Libro de movimientos de stock — 5 de diciembre de 2026
- Añadido un registro estructurado de cambios de existencias con ID local, fecha, SKU, producto, tipo, saldo anterior, saldo posterior, variación firmada, motivo y referencia de documento.
- Instrumentados los cambios de stock cubiertos por la aplicación: alta con saldo inicial declarado, edición manual del saldo, conciliación de recuento físico, recepciones aceptadas de pedidos y recepciones importadas, y actualizaciones/importaciones de inventario.
- Las recepciones registran únicamente unidades aceptadas; las rechazadas no aumentan el saldo.
- Se muestran los últimos 100 movimientos en Insights; se conserva un máximo de 10.000 eventos locales y se ofrece exportación CSV y hoja XLSX «Movimientos».
- Se separa la fecha del documento/operación de la fecha en que STOCKPULSE registró el evento; las recepciones conservan la fecha de recepción importada o introducida.
- El libro se incluye en la copia JSON y en la restauración. Las copias antiguas sin stockMovements siguen siendo compatibles.
- No se reconstruyen movimientos históricos anteriores a la función. Los saldos de partida se identifican como «Saldo inicial» y no se presentan como recepciones o ventas históricas.
- Límite: el registro vive en localStorage, no es inmutable, no tiene usuario/roles ni aprobación, y no sincroniza entre dispositivos. No debe presentarse como auditoría legal o libro contable.
- QA pendiente: verificar altas y ediciones manuales (incluido delta negativo), recuentos con delta positivo/negativo/cero, recepción parcial y rechazada, importación de inventario sobre SKU existente y nuevo, recepciones importadas, backup antiguo/nuevo, límite 10.000, exportaciones CSV/XLSX y almacenamiento lleno/bloqueado. No se ha realizado QA real en navegador.


## Salidas manuales de stock — 5 de diciembre de 2026
- Añadida acción «Salida» por referencia en Inventario.
- Modal solicita unidades, motivo, fecha del documento/operación y referencia opcional.
- Motivos disponibles: venta registrada manualmente, consumo interno, mercancía dañada, pérdida/merma, devolución al proveedor y otro.
- Valida cantidad finita y estrictamente positiva; bloquea salidas superiores al saldo disponible; permite llegar exactamente a cero.
- Actualiza el saldo y registra un evento `stock_out` en el libro de movimientos, conservando fecha de operación y fecha de registro.
- No se conecta a TPV ni se alimenta automáticamente de las ventas importadas: registrar una salida aquí es una acción manual explícita. No importar ventas como salidas automáticas evita descontar dos veces movimientos cuyo efecto sobre el stock no está definido por el fichero de origen.
- QA pendiente: cantidad cero, negativa, decimal, vacía, mayor que disponible, exacta al disponible, producto inexistente, fecha vacía/incorrecta, motivos, referencia, CSV/XLSX y backup/restauración.


## Aurora glass visual refinement — 2026-12-05
- [x] Apply one global visual layer across the existing SaaS workspace without changing navigation, data models or workflows.
- [x] Add ambient midnight/cyan/violet lighting and a subtle technical grid texture to the application background.
- [x] Refine sidebar and command search with translucent glass, backdrop blur and restrained edge reflections.
- [x] Unify KPI cards, panels, alerts, supplier cards, simulator modules and intelligence strips with layered gradients, specular top edges and deeper multi-layer elevation.
- [x] Upgrade buttons with a controlled light-sweep hover, lift/press states and clearer primary CTA contrast.
- [x] Improve form fields, tables, modal glass, selection/focus visibility and reduced-motion behavior.
- [x] Preserve existing information architecture, controls, responsive breakpoints and product functionality; CSS-only visual pass.
- [ ] Browser visual QA still required: compare overview, inventory, purchasing, suppliers/map, insights, simulator and Data Desk at desktop, tablet and mobile widths; check text contrast, scroll behavior, modal stacking, map overlays and reduced-motion mode.
- [ ] Confirm backdrop-filter and WebGL map coexistence on target browsers; provide graceful appearance where blur is unsupported.


## Automatización de operaciones de servicios — 8 de diciembre de 2026
- [x] Ampliar el motor cloud para detectar tareas de servicio vencidas que sigan abiertas y pertenezcan a proyectos activos.
- [x] Detectar hitos de proyectos vencidos y próximos dentro de una ventana de tres días.
- [x] Detectar facturas de servicios vencidas y próximas a vencer con saldo pendiente.
- [x] Calcular el saldo de facturas restando únicamente movimientos de cobro confirmados; mostrar las reservas pendientes por separado.
- [x] Exigir revisión/aprobación humana para todas las recomendaciones; no modificar proyectos, facturas, tareas ni enviar mensajes automáticamente.
- [x] Añadir controles independientes en `automationSettings`: `serviceTasks`, `serviceDeadlines` y `serviceReceivables` (activados por defecto y compatibles con snapshots antiguos).
- [x] Añadir pruebas deterministas para vencimientos, proyectos cerrados, cobros parciales, reservas, anulaciones, deduplicación y controles de activación.
- [x] Añadir las pruebas al quality gate de GitHub Actions y validar sintaxis del módulo y test.
- [x] Unificar cuentas por cobrar: solo movimientos confirmados reducen el saldo abierto; reservas pendientes aparecen por separado, reservan capacidad para evitar duplicidades y pasan a cobrado al confirmarse.
- [x] Ejecutar CI, regresiones de servicios, comprobaciones estáticas, Deno type-check y build React; resultados correctos en el commit `1d8fa4739f3073388483a94ee65014a3dd1e42c7`.
- [ ] QA manual con snapshots reales anonimizados, zona horaria, facturas con notas de crédito/ajustes y cambio de organización.
- [x] Crear migración para decisiones de automatización con actor, decisión, motivo opcional y fecha; solo owner/admin/manager pueden aprobar o descartar mediante RPC transaccional.
- [x] Retirar permisos directos de INSERT/UPDATE/DELETE de automation_tasks al navegador; la cola cliente queda en lectura y las transiciones pasan por la función auditada.
- [x] Crear ledger de ejecuciones con clave idempotente única, huella de solicitud, actor, estado, referencia del proveedor y timestamps; escritura exclusiva desde Edge Functions.
- [x] Proteger el envío de correo con una clave determinista por tarea; impedir reenvíos por doble clic, reintentos del navegador o respuestas ambiguas del proveedor.
- [x] Diferenciar resultados succeeded/failed/unknown; ante fallo de red no devolver la tarea a aprobada porque el proveedor podría haber aceptado el mensaje.
- [x] Añadir historial cloud de aprobaciones, descartes y resultados de ejecución al centro SaaS.
- [x] Ampliar el quality gate para exigir migración, RPC, permisos y salvaguardas de ejecución.
- [ ] Aplicar la nueva migración en Supabase y probar RPC/RLS con owner, admin, manager, operator y viewer en dos organizaciones.
- [ ] Probar envío real en entorno de pruebas de Resend, incluidos doble clic, timeout, rechazo del proveedor y reconciliación manual.
- [ ] Definir procedimiento administrativo de reconciliación para ejecuciones `unknown`; no reintentar automáticamente.


- [x] Conectar las tres nuevas reglas también al centro de automatizaciones local, con interruptores visibles en el catálogo existente: tareas de servicio vencidas, hitos de proyecto y facturas por cobrar.
- [x] Añadir señales locales con contexto de cliente, proyecto, responsable y fecha, sin modificar los registros de origen.
- [x] Contabilizar proyectos, tareas y facturas de servicios dentro del total de registros analizados.
- [x] Ampliar el quality gate estático para exigir la presencia de las reglas locales y cloud de servicios.
- [ ] Verificar en navegador que los interruptores se guardan, que el escaneo local respeta los tres controles y que la subida de snapshot transmite los mismos ajustes al motor cloud.


## Central action governance — 2026-12-08
- [x] Add a shared, fail-closed registry for automation action types, version, supported task types, allowed execution roles, approval policy, risk class, side-effect boundary, provider, idempotency requirement and retry policy.
- [x] Require the supplier-email executor to resolve its action through the registry rather than relying on a function-local role/task allowlist.
- [x] Require a persisted approved decision record as well as the approved task status before sending an external email.
- [x] Add regression coverage for unknown actions, unsupported task types, role denial, missing approval, pending tasks and external-side-effect policy.
- [x] Include the registry test in the GitHub Actions quality gate and static syntax checks.
- [ ] Extend the registry only when a new action has a reviewed input/output contract, permission matrix, approval policy, idempotency strategy, audit event and recovery procedure.
- [ ] Add database-backed integration tests for concurrent decisions, cross-organization access and RLS after the migration is applied to a real Supabase test project.
- [ ] Add a reconciliation console for claimed/unknown executions; do not unlock or retry ambiguous external side effects automatically.


## Central execution engine — 2026-12-08
- [x] Add a side-effect-free execution planner shared by Edge Functions.
- [x] Route supplier-email execution through the shared planner after server-side role and persisted-approval checks.
- [x] Validate action registration, compatible task type, task status, role, approval record, idempotency key and SHA-256 request fingerprint before creating a provider request.
- [x] Validate the supplier email contract (recipient, subject and body size) centrally before provider dispatch.
- [x] Reject dry-run requests for actions that do not implement a provider-safe dry-run.
- [x] Add replay guard semantics: an existing execution ledger entry blocks automatic replay regardless of terminal/ambiguous state.
- [x] Add central execution engine regression tests to static checks and GitHub Actions for both push and pull requests.
- [ ] Add provider-specific reconciliation before considering any retry of failed/unknown external communication.
- [ ] Add transactional/concurrency integration tests against Supabase (including simultaneous dispatch attempts).
- [ ] Expand action contracts only alongside concrete server-side handlers; registry entries alone never make an action executable.


## Integridad del payload aprobado y reconciliación de ejecuciones — 8 de diciembre de 2026
- [x] El ejecutor de correo obtiene destinatario, asunto y cuerpo exclusivamente de la propuesta persistida en la tarea aprobada; ignora cualquier override enviado por el navegador.
- [x] Añadir política pura de reconciliación: solo admite ejecuciones `claimed` o `unknown`, exige evidencia y exige referencia del proveedor para confirmar un envío.
- [x] Añadir ledger append-only de reconciliaciones con organización, ejecución, actor, estado anterior, resultado, evidencia, referencia del proveedor y fecha.
- [x] Añadir RPC transaccional owner/admin que bloquea ejecución y tarea, registra la reconciliación, actualiza ambos estados y crea el evento de actividad.
- [x] Una confirmación de envío cierra la tarea como completada; una confirmación de no envío la cierra como fallida. Ninguna desbloquea el envío ni vuelve a llamar al proveedor.
- [x] Añadir pruebas deterministas de reconciliación y guardas estáticas para impedir overrides del payload aprobado.
- [x] Ejecutar CI completo en `a4f12dbf56df3bb98ad0ad46ff7c70a0e86af6d9`: checks estáticos, todas las suites de regresión, Deno type-check y build React correctos.
- [ ] Aplicar migraciones 001–003 en Supabase de pruebas y validar funciones, permisos y RLS reales.
- [ ] Probar reconciliación con dos organizaciones y roles owner/admin/manager/operator/viewer.
- [ ] Simular timeout antes/después de aceptación del proveedor y comprobar que la reconciliación requiere evidencia externa.
- [x] Crear interfaz administrativa para revisar ejecuciones ambiguas y lanzar la RPC con evidencia; solo owner/admin pueden reconciliar desde la consola.
- [ ] QA manual de navegador y revisión de auditoría en datos de prueba.


## Plan entitlements, organization seats and endpoint hardening — 8 December 2026
- [x] Add server-owned monthly automation-run, generated-task, per-run task and external-action allowances for Trial, Starter, Growth and Scale.
- [x] Reserve monthly usage transactionally under an organization lock before inserting generated tasks; retries cannot expand a prior reservation.
- [x] Enforce external-action allowance in the same transaction that claims the approved email execution and moves the task to in-progress.
- [x] Add a read-only membership-checked usage summary RPC and display live plan consumption in the subscriptions panel.
- [x] Add provisional organization seat caps: Trial 2, Starter 3, Growth 10, Scale 30.
- [x] Reserve an invitation seat before calling Supabase Auth; serialize competing invites by organization, reject duplicate in-progress invitations and release reservations after membership insertion.
- [x] Prevent the invitation endpoint from upserting an existing membership or overwriting an existing member's role; reject an email already in the organization.
- [x] Add a read-only seat-usage RPC and display members used / limit plus pending invitations; disable invitations if capacity cannot be verified or is exhausted.
- [x] Share exact-origin validation across cloud automation, invitations, checkout and billing-portal endpoints; reject browser origins unless they match APP_BASE_URL and handle OPTIONS preflight.
- [x] Add regression coverage for origin policy and seat reservation/invitation flow; include both in static checks and GitHub Actions.
- [x] Run CI #447 on `84c299131b47e29afde856ce1fb81f5f9db729ba`: static checks, all regression suites, Deno type-check and React build passed.
- [x] Re-run CI #449 after the invitation conflict-status correction on `57879661d9b27c13794b00fa6f30affb8fa5a2b9`: static checks, all regression suites, Deno type-check and React build passed.
- [ ] Apply migrations 004–006 to a Supabase test project and run concurrent quota/invitation tests, cross-tenant checks and subscription state transitions.
- [ ] Configure APP_BASE_URL to the exact production/preview frontend origin before enabling browser requests to these Edge Functions.
- [ ] Validate the provisional member caps and automation allowances against real plan costs and packaging before publishing pricing.
- [x] Add server-side feature entitlements for Demand Intelligence (Growth/Scale), multi-warehouse capacity (Growth 5 / Scale 50), and advanced integrations (Scale); enforce with Postgres triggers so direct API writes cannot bypass the UI.
- [x] Add membership-checked `get_organization_entitlements` RPC and serialize warehouse-capacity checks using the organization row lock.
- [x] Keep multi-company disabled on every plan until cross-organization ownership, billing and data-isolation semantics are implemented.
- [x] Extend the SECURITY DEFINER search-path audit to 20 distinct function signatures and add CI regression tests for feature entitlements.
- [x] Correct the literal escaped newline in migration 008 and add a regression assertion so the SQL file cannot silently retain it.
- [x] Add migration 009 with a tenant-scoped read-only command-center RPC aggregating inventory, purchasing, automation and recent activity.
- [x] Add the cloud command-center panel to the overview, with manual refresh and refresh hooks after automation decisions, runs and email execution.
- [x] Extend the SECURITY DEFINER audit to 21 signatures and add command-center SQL/UI regression coverage.
- [x] Run CI #480 on code head `1401d7b972a6a89ec822815f21aa3545195c3788`: static quality (all regression suites and Deno type-check) and React + TypeScript build passed.
- [x] Apply migrations 007–009 to the connected Supabase development project; validate SQL execution, RLS, tenant isolation and direct PostgREST bypass smoke tests. Full trigger-concurrency tests remain pending.
- [x] Apply migrations 007–008 to the connected Supabase development project; validate SQL execution, RLS and direct PostgREST bypass smoke tests. Trigger-concurrency and downgrade tests remain pending.
- [x] Connect the entitlement RPC to the classic SaaS billing panel; render server-returned feature flags and warehouse usage, and remove the unsupported multi-company claim from the Scale card.


## Integración Supabase y permisos granulares — 8 de diciembre de 2026
- [x] Conectar el proyecto Supabase activo `jwadsnhuoiqrrmesmsth` y verificar PostgreSQL 17.12.
- [x] Aplicar y registrar las migraciones STOCKPULSE `202612070001`–`202612070004` y `202612080001`–`202612080016` (20 migraciones en total).
- [x] Crear 27 tablas públicas con RLS habilitado; revisar las 107 políticas existentes y añadir 52 políticas restrictivas para permisos efectivos por miembro.
- [x] Añadir catálogo de permisos, techos por rol, defaults, overrides individuales, RPC de lectura/escritura y ledger de auditoría.
- [x] Proteger funciones SECURITY DEFINER de escritura con 18 triggers de permiso y validaciones explícitas en movimientos de stock, aprobación/recepción de compras, decisiones de automatización y ejecución de emails.
- [x] Exigir `automation.run` en la Edge Function manual de análisis y en el RPC atómico de claim de acciones externas.
- [x] Integrar el editor de permisos individuales y el historial de cambios en Team & Permissions; los cambios se guardan mediante RPC y no con escrituras directas desde el navegador.
- [x] Añadir RPC de lectura del historial de permisos limitado a owner/admin, con email de actor y miembro afectado.
- [x] Corregir la firma real de `create_organization(text,text,text)` en el hardening de search_path y mantener sincronizada la migración fuente en GitHub.
- [x] Endurecer el search_path de las 26 funciones SECURITY DEFINER activas a `pg_catalog, public, auth, pg_temp`.
- [x] Añadir índices para las 23 claves foráneas que carecían de cobertura; el linter de rendimiento ya no reporta foreign keys sin índice.
- [x] Ejecutar pruebas transaccionales con fixtures sintéticos revertidos: viewer solo ve su organización; viewer no puede escribir inventario; operator con `inventory.manage` revocado no puede modificar productos ni llamar a `apply_stock_movement`; viewer no puede leer el historial de permisos; y un admin no puede elevar un viewer por encima del techo de su rol.
- [x] Confirmar que no quedan usuarios, organizaciones, productos ni fixtures de prueba persistidos; solo los cuatro registros del catálogo de límites de plan.
- [ ] Ejecutar pruebas completas con usuarios Auth reales de prueba para owner/admin/manager/operator/viewer en dos organizaciones y verificar todas las rutas de escritura, invitaciones y aprobaciones.
- [ ] Ejecutar pruebas de concurrencia de cuotas, reservas de asiento, decisiones y claims contra la base real.
- [ ] Configurar `APP_BASE_URL` con el origen definitivo del frontend y los secretos necesarios antes de desplegar Edge Functions.
- [ ] Desplegar y probar Edge Functions con proveedores sandbox; no se han enviado emails ni iniciado cobros reales.
- [x] Auditar los 26 SECURITY DEFINER del esquema vivo: todos tienen search_path endurecido; ninguno es ejecutable por anon; 19 RPCs expuestos a authenticated incluyen comprobaciones internas de auth/membership/rol/permiso; siete son solo service-role/trigger. [ ] Revisar individualmente los 19 RPCs antes de producción.
- [x] Ejecutar CI #511 tras incorporar las migraciones 010–016 y la interfaz de permisos: https://github.com/jaimefg19034/StockPulse/actions/runs/48146320415.
- [x] Ejecutar CI #531 en el HEAD actual: https://github.com/jaimefg19034/StockPulse/actions/runs/48156787198 (static-quality, regresión de deduplicación, contrato de despliegue, Deno type-check y React build).


## Robustez de scheduler y Data API — 8 de diciembre de 2026
- [x] Corregir deduplicación de automatizaciones: las tareas activas siguen bloqueando duplicados aunque tengan más de siete días; las tareas cerradas mantienen una ventana de enfriamiento de siete días.
- [x] Paginar las consultas de tareas activas/recientes en bloques de 500 para evitar perder cobertura por límites de filas de PostgREST.
- [x] Añadir módulo puro y pruebas de regresión para estados pending/approved/in_progress, tareas cerradas recientes/antiguas, timestamps inválidos y aislamiento por tipo/local key.
- [x] Añadir la suite de deduplicación al static gate y GitHub Actions.
- [x] Verificar en PostgreSQL los permisos reales del Data API tras el cambio de Supabase de octubre de 2026: 21 tablas de aplicación con grants para authenticated, seis tablas internas sin grants directos y cero grants de tablas públicas a anon.
- [x] Actualizar README y runbook de despliegue para reflejar el proyecto conectado, 20 migraciones aplicadas + migración 017 pendiente y las restricciones actuales; ya no describen falsamente que Supabase no existe.
- [x] Aplicar y verificar en Supabase conectado la migración 017 de transición de recepción; comprobar que `operator` tiene `purchasing.receive=true` y `purchasing.manage=false`, y que el trigger activo enruta los cambios de recepción a `purchasing.receive`.
- [ ] Completar pruebas de concurrencia y matriz Auth real antes de invitar empresas.


## Baseline ejecutable de seguridad y CLI v3 — 8 de diciembre de 2026
- [x] Añadir `supabase/tests/security_baseline.sql` con 14 aserciones pgTAP: grants anon/authenticated, RLS de 27 tablas, search_path y autorización de las 26 funciones SECURITY DEFINER, además del acceso controlado al RPC de recepción y la prohibición de escrituras directas a su ledger.
- [x] Documentar ejecución local mediante `supabase test db`; no se instala pgTAP ni se cambia el proyecto conectado solo para ejecutar la prueba.
- [x] Actualizar runbook para Supabase CLI v3: destino remoto explícito `--remote=<project-ref>` en deploys y aviso de que las operaciones alojadas requieren confirmación.
- [ ] Ejecutar pgTAP en un stack local con las 20 migraciones antes de cerrar el paquete de seguridad.


## Permiso de recepción y validación integrada — 8 de diciembre de 2026
- [x] Corregir el trigger SQL para que `purchasing.receive` autorice las transiciones de recepción de pedidos aprobados sin conceder `purchasing.manage`.
- [x] Aplicar la migración 017 al proyecto Supabase conectado y verificar que el trigger está activo y mantiene `search_path` endurecido.
- [x] Ejecutar una prueba rollback-only del trigger de estado con operador sintético: transición de recepción permitida y cambio ajeno a recepción denegado; comprobar que no quedan usuarios ni datos de prueba. Esta prueba no invocó el RPC completo ni contabilizó stock.
- [x] Añadir regresión automatizada y actualizar matriz de aceptación, README y runbook.
- [x] CI #548 superada en `4ec5f294937513a9443ef332e131b440b87d8e53`: static quality, suites de regresión, contrato de despliegue, Deno y build React.
- [ ] Completar matriz Auth de cinco roles y dos organizaciones, pruebas de concurrencia y QA manual de navegador antes de producción.

## Product workflow — command-centre action queue — 8 December 2026
- [x] Add overdue purchase orders to the local command-centre decision queue, grouped by order reference so multi-SKU orders appear once with total outstanding units and oldest promised date.
- [x] Add direct action from the decision queue to the purchasing workspace, pre-filtered to the selected order reference.
- [x] Add regression coverage for mixed order lines, fully received orders, on-time orders, aggregate outstanding quantity and direct navigation.
- [x] CI #560 passed: https://github.com/jaimefg19034/StockPulse/actions/runs/48163688604 (static quality, all regression suites, Deno type-check and React build).
- [ ] Browser QA: verify the action on desktop/mobile and with imported multi-line purchase orders.
- [x] Auditar el recorrido completo del RPC: `purchasing.receive` autoriza la recepción, pero la contabilización de unidades aceptadas llama a `apply_stock_movement()` y requiere también `inventory.manage`; el operador tiene ambos permisos por defecto.
- [x] Aclarar la matriz: retirar `inventory.manage` bloquea la contabilización del stock aunque se mantenga `purchasing.receive`; no se ha relajado el límite de inventario.
- [x] Ampliar el baseline pgTAP de 11 a 14 aserciones: el RPC de recepción no es ejecutable por anon, sí por authenticated con validación interna, y no se permiten escrituras directas al ledger de recepciones.
- [x] CI #555 superada en `2250d0eb8a63551fbc29c77c4c196f15cc290cee`: static-quality (incluidas las regresiones de permisos y contrato de despliegue), Deno type-check y React build. Run: https://github.com/jaimefg19034/StockPulse/actions/runs/48162525162.
- [ ] Ejecutar integración rollback-only del RPC completo y pruebas concurrentes sobre la misma línea y líneas distintas del mismo pedido.
- [ ] Ejecutar integración rollback-only de `receive_purchase_order_line()` con `purchasing.receive=true` y `inventory.manage=true`, y comprobar rechazo/rollback cuando se revoque `inventory.manage`; verificar receipt, stock movement, balance, idempotencia y ausencia de efectos parciales.
- [ ] Probar concurrencia de recepción: dos transacciones sobre la misma línea y sobre líneas distintas del mismo pedido; verificar límite de cantidad, ledger idempotente y estado final del pedido. Revisar explícitamente el bloqueo de la fila `purchase_orders` frente a actualizaciones concurrentes.


## Product workflow — service exceptions in the command centre — 8 December 2026
- [x] Surface overdue open service tasks in the main decision queue; urgent tasks receive critical priority.
- [x] Surface overdue project milestones and milestones due within the next three days; completed/cancelled projects are excluded.
- [x] Surface overdue service invoices and invoices due within the next three days only while an outstanding receivable remains.
- [x] Calculate the service-invoice balance from confirmed cash movements only; pending reservations remain disclosed separately and never count as collected cash.
- [x] Add record-specific actions for service tasks, projects and invoices; open Clientes y proyectos and filter the matching record.
- [x] Add invoice search by invoice number, project, customer or record ID to support exact deep links.
- [x] Extend deterministic command-centre regression tests for priority, exact identifiers, partial collection and fixture isolation.
- [x] CI #569 passed on code head `2c4e0e910f76b6830623e4f817c48f1d04bd47e7`: static-quality (all connected regression suites, deployment contracts and Deno type-check) and React + TypeScript build succeeded. Run: https://github.com/jaimefg19034/StockPulse/actions/runs/48165032083.
- [ ] Browser QA: verify task/project/invoice deep links with populated service data, keyboard interaction, profile visibility and narrow mobile widths.
- [x] Rank signals by severity first, then overdue age, due-date proximity and bounded business impact; use deterministic tie-breaks.
- [x] Validate ISO calendar dates before generating date-driven signals, preventing malformed imported dates from appearing as overdue.
- [x] Keep the compact top-four queue but disclose the total signal count and visible subset in the summary.
- [x] Add regression coverage for six simultaneous service signals, oldest-first ordering within the same severity, top-four rendering and invalid dates.
- [x] CI #573 passed on head `00c2bea5f5cf369f78e63e566dbd19f6007f08a7`: static checks, all connected regression suites, deployment contracts, Deno type-check and React + TypeScript build. Run: https://github.com/jaimefg19034/StockPulse/actions/runs/48165647486.
- [x] Add an accessible “Mostrar todas / Mostrar menos” control so operators can inspect the complete ranked queue without leaving the command centre; the collapsed view remains limited to four items.
- [x] Add regression coverage for expand/collapse state, total item count, accessible `aria-expanded` state and full-list rendering.
- [x] CI #576 passed on head `673f17e1178550b8be779ecc9f9b3ecb7a60f661`: static checks, all business/service/automation regression suites, deployment contracts, Deno type-check and React + TypeScript build. Run: https://github.com/jaimefg19034/StockPulse/actions/runs/48165882809.
- No production deploy, PR merge, automatic customer reminder or provider email was performed.


## Service operations — overview deep links — 8 December 2026
- [x] Make every task and invoice in the service overview actionable rather than leaving the next-action table as read-only text.
- [x] Task actions open Clientes y proyectos with the task search prefilled; invoice actions open the same workspace with the exact invoice identifier prefilled.
- [x] Keep overdue and upcoming classification, owner/customer, due date and status visible in the overview.
- [x] Add regression guards for task/invoice target attributes, filter application and navigation wiring.
- [ ] Browser QA: verify overview deep links on desktop and mobile, including repeated task titles and invoices with similar numbers.


## Service task lifecycle — 8 December 2026
- [x] Add an explicit blocking reason to service tasks; require a meaningful explanation before saving the `Bloqueada` state.
- [x] Show the blocking reason in the task list and service command-centre action row; include it in task search.
- [x] Record status transitions in the local activity history with previous and next states; clear stale blocking context when a task is completed or reopened.
- [x] Add static regression assertions for the required reason, transition history, overview visibility and cleanup.
- [ ] Run the complete GitHub Actions quality gate and perform browser QA for blocked → in progress → completed → reopened transitions, keyboard use and mobile layout.
- The activity history remains browser-local and is not an immutable multi-user audit log.


## Connected project, customer and financial references — 8 December 2026
- [x] When a project is renamed or reassigned to another customer, synchronize its linked task, service-invoice and direct-cost display context by stable project ID.
- [x] When a customer name changes, propagate the new name through linked projects, tasks, service invoices and project costs; retain customer IDs as the relationship key.
- [x] Store the customer ID on newly created project-cost records so later customer edits can keep the relationship intact.
- [x] Add static regression assertions for all linked-record synchronization paths.
- [ ] Run the complete PR quality gate and browser QA with a project containing multiple tasks, invoices, partial collections and costs; verify that renaming project/customer leaves every module consistent.
- Existing records without customer IDs continue to synchronize through their stable project ID where available.


## Exact service task navigation — 8 December 2026
- [x] Change command-centre task links to carry the stable task ID rather than the visible title.
- [x] Include task IDs in the workspace search so a deep link resolves to one record even when several tasks share the same title.
- [x] Add regression assertions for ID-based navigation and exact search support.
- [ ] Browser QA: create two tasks with identical titles in different projects and verify each command-centre link opens only its intended record.


## Project economics — collection and contribution ratios — 10 December 2026
- [x] Add a collection ratio per project: confirmed cash movements divided by non-voided issued service invoices; pending reservations remain excluded from collected cash.
- [x] Add a contribution ratio per project: (issued service invoices − linked direct project costs) divided by issued service invoices. It is explicitly a management indicator, not statutory profit or net margin.
- [x] Keep the expected project value, billed amount, confirmed collections, direct costs, contribution amount and open receivable as separate measures.
- [x] Add a stable-ID action from the economics table to open the matching project in the service workspace.
- [x] Extend deterministic regression assertions for both ratios and the project-specific navigation contract.
- [ ] Run the complete PR quality gate and perform browser QA with real-looking sample records, including zero-invoice projects, negative contribution, partial collections, over-collection and duplicate project titles.
- No production deployment, PR merge, invoice issuance, payment collection or external provider action was performed.


## Project cost settlement visibility — 10 December 2026
- [x] Split project-linked direct expenses into paid, pending and unclassified amounts while retaining the complete direct-cost total for contribution calculations.
- [x] Show a partial cash contribution indicator (confirmed service-invoice collections less project costs explicitly marked paid), separate from billed contribution.
- [x] Keep historical/unknown payment statuses unclassified rather than assuming they are paid or pending.
- [x] Extend deterministic regressions for paid, pending and unclassified costs, cash contribution and the full economics table width.
- [ ] Browser QA: check wide-table horizontal scrolling at mobile widths and verify old expense records without a payment status remain visible under «Sin estado».
- No production deployment, PR merge, invoice issuance or payment action was performed.


## Project lifecycle audit trail — 10 December 2026
- [x] Record project status changes with the previous and next states in local activity history, alongside the existing project update event.
- [x] Add a deterministic source-level regression assertion for the transition event contract.
- [ ] Browser QA: change a project through proposal, in progress, paused, completed and reopened states; verify history ordering and that linked tasks/invoices/costs retain their IDs and display context.
- Activity history remains browser-local and is not an immutable multi-user audit trail.


## Project lifecycle and financial tail — 12 December 2026
- [x] Add one deterministic project-level snapshot combining unfinished/blocked/overdue tasks, open and overdue service receivables, confirmed vs pending collections, pending costs and legacy costs without payment status.
- [x] Surface that cross-module snapshot directly in each project row, so project health is not inferred from task completion percentage alone.
- [x] Flag projects marked completed/cancelled that still contain unfinished tasks.
- [x] Prevent reopening or restarting a task while its project is completed/cancelled; allow operators to finish residual tasks and edit task details without changing the state. Reactivating the project restores normal task transitions.
- [x] Add deterministic regression coverage for project isolation, voided/settled invoices, confirmed and pending collections, legacy cost states, overdue work and closed-project task transitions.
- [ ] Browser QA: verify the project row at desktop/mobile widths, close a project with residual tasks, finish the residual work, reactivate a project and reopen a task; verify the financial tail updates after collection/cost changes.
- The snapshot is a local operational summary, not an immutable multi-user audit record or accounting statement.


## Automation engine — custom rules and execution safety — 12 December 2026
- [x] Add a no-code local rule builder for stock thresholds, overdue purchase deliveries, supplier reliability, overdue service tasks and overdue service invoices.
- [x] Allow compatible human-reviewed actions: create a review task, propose a purchase order (manual confirmation required), or prepare a supplier follow-up draft (never sent automatically).
- [x] Persist custom rules in the local workspace; support enable/disable and deletion without deleting execution history.
- [x] Fix deduplication so open, in-progress and drafted signals remain unique indefinitely; completed/dismissed signals retain a seven-day cooldown.
- [x] Refresh the evidence and recommendation on an existing open signal instead of creating duplicates; flag a supplier draft for review if its underlying order data changes.
- [x] Validate calendar dates strictly before creating date-driven signals.
- [x] Bind purchase-order approval to the exact automation task and SKU; cancelling the modal no longer leaves a stale global task pointer that could complete a different task later.
- [x] Prevent duplicate follow-up drafts, verify that the source order still has outstanding units, and allow the operator to edit recipient, subject and message before saving the draft.
- [x] Add regression coverage for deduplication/cooldown, invalid dates, custom-rule triggers, exact approval binding, and draft review safeguards.
- [ ] Browser QA: create, pause, resume and delete custom rules; exercise every trigger against representative workspace data; verify modal cancellation, exact order linkage, stale-draft warning, keyboard operation and mobile layout.
- [ ] Implement authenticated server-side scheduling, tenant isolation, durable run logs, retry/backoff and external connector execution before describing these as cloud or always-on automations.
- The current builder and rule execution remain browser-local and run only when an operator clicks «Analizar operaciones». No automatic email, purchase dispatch, webhook or background schedule is active.
