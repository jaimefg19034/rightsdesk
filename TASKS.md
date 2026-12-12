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
