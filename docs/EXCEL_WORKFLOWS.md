# STOCKPULSE · Excel workflows

## What works in the current prototype

Excel is a first-class local data workflow, not a live Microsoft 365 connection.

- Import .xlsx, .xls and .csv from the Data desk. The user selects a sheet, maps columns, reviews validation errors and confirms the import.
- Import sales history separately, with date/SKU/quantity validation and coverage checks.
- Import purchase orders and receipts through the purchasing workflow.
- Export inventory, sales, purchasing, insights and automation reports to .xlsx.
- Download the operational workbook template. It contains Inventory, Sales, Suppliers, Rules and LEEME sheets.
- Export a complete local JSON backup before bulk changes.

Files are read in the browser. The original workbook is not modified or uploaded as part of local import. The local prototype stores its data in the current browser profile. Cloud automation uses a separate workspace snapshot; after local edits, the user must upload the latest workspace snapshot before cloud rules can evaluate those changes.

## Recommended operating cycle

1. Download stockpulse-plantilla-operativa.xlsx.
2. Fill Inventory with one unique SKU per row. Keep numeric stock, cost, daily demand, lead time, incoming quantity and buffer values as numbers.
3. Add Sales rows with a date, SKU and units. Import sales from the Sales workflow rather than mixing them into the inventory import.
4. Ensure supplier names match the supplier assigned to each product.
5. Import each sheet from its matching STOCKPULSE workflow. Review the column mapping and rejected-row report before confirming.
6. Review detected exceptions in the automation centre. Approve actions manually.
7. Export stockpulse-automatizaciones.xlsx to share a review pack containing task evidence, proposed actions, current rules, inventory context and local run history.
8. If using the SaaS cloud engine, upload the updated workspace snapshot before running cloud automations.

## Data safety and limitations

- Never treat a suggested purchase as a purchase order sent to a supplier. STOCKPULSE keeps approval in the loop.
- Check SKU uniqueness, units, decimal separators, dates and supplier spelling before confirming imports.
- The prototype currently imports one selected sheet at a time; the multi-sheet workbook is a set of coordinated templates, not a one-click bulk import of every sheet.
- Excel/OneDrive automatic synchronization, Microsoft Graph OAuth, background file watching and two-way conflict resolution are not implemented yet. They require a registered Microsoft Entra application, tenant consent, secure server-side token storage, explicit workbook selection and a tested sync policy.
- Until those pieces are deployed and tested, do not describe OneDrive as connected or Excel as automatically synchronized.
