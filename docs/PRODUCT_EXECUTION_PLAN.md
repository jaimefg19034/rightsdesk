# STOCKPULSE — Product execution plan

**Date:** 12 December 2026  
**Status:** internal working plan; hypotheses, not validated customer facts.  
**North star:** turn one messy purchasing workflow into a reliable, measurable resolution loop.

## 1. Strategic decision

Do not expand into a generic ERP, inventory suite or autonomous AI agent. The initial customer is a small or mid-sized wholesaler/distributor or product business whose purchasing team currently coordinates stock, supplier commitments and exceptions in spreadsheets, email and messaging.

**Initial job to be done:** “Tell me which purchase or supplier issue needs attention today, show me the records behind it, prepare the next action, and help me close the loop.”

The product is spreadsheet-first and complements existing accounting, POS, ecommerce and ERP systems. Inventory is supporting context, not the headline.

## 2. The first complete workflow

1. **Connect data safely:** import a product catalogue, sales history, supplier directory, open purchase orders and goods receipts. Clearly label each source, import time, coverage dates and completeness.
2. **Validate before calculating:** detect duplicate identifiers, unknown supplier/SKU links, invalid units, impossible dates, negative quantities, overlapping periods and missing lead times. Never silently “repair” commercially meaningful values.
3. **Detect:** run deterministic rules for stockout exposure, overdue or incomplete deliveries, supplier performance, excess cover and incomplete master data.
4. **Explain:** every alert must show the triggering records, calculation, units, date window, assumptions, confidence/data-quality caveat and last refresh.
5. **Recommend:** offer a concrete next step with estimated quantities/impact and a reason. Show alternatives when the data is insufficient.
6. **Approve:** user can accept, edit, defer or dismiss. Purchase commitments and supplier communications always require explicit human approval.
7. **Track:** create or link a purchase order, record partial receipts and discrepancies, and preserve the audit trail.
8. **Verify:** close the exception only when a defined condition is met; record outcome and whether the recommendation was followed.

A recommendation is not an executed action. A draft email is not a sent email. A purchase order in the local demo is not transmitted to a supplier.

## 3. Product information architecture

Keep navigation organized around a single operational journey, not a collection of unrelated modules:

- **Centro de mando:** ranked exceptions, today's priorities, decisions awaiting review and data freshness.
- **Bandeja de trabajo:** actionable queue with owner, priority, due date, status, evidence and next action.
- **Centro de compras:** purchase suggestions, draft orders, approval and order status.
- **Proveedores:** reliability and lead-time evidence, delivery history, contacts and open issues.
- **Productos y stock:** SKU master, on-hand/inbound/available stock, coverage and source quality.
- **Recepciones:** accepted, damaged and outstanding quantities; reconciliation to order lines.
- **Red operativa:** verified warehouse/supplier coordinates only; no invented routes, ETAs or geocoding.
- **Análisis:** demand, supplier performance, cash tied in stock and scenario analysis.
- **Data Desk:** imports, mappings, validation reports, exports and backup/restore.
- **Configuración:** company profile, units, thresholds, locations, users and data retention.

Use progressive disclosure: the command centre stays simple; detailed evidence appears when an operator opens an exception.

## 4. Exception record contract

Every operational exception should have a stable record shape, whether stored locally or later in the cloud:

- ID; type; severity; status; created/updated timestamps.
- Company/workspace scope; optional owner and due date.
- Affected SKU, supplier, warehouse, purchase-order line and receipt references.
- Triggering source records and their import/batch identifiers.
- Calculation name/version, inputs, units, date range and assumptions.
- Estimated impact with currency/unit and explicit “estimate” label.
- Recommended action and alternatives.
- Confidence/data-quality state; reason for uncertainty.
- Decision: accepted, edited, deferred, dismissed; actor; timestamp; rationale.
- Execution reference and verification condition.
- Resolution timestamp and measured outcome, when known.

Do not store only a rendered alert string. Preserve structured evidence so it can be inspected, tested and audited.

## 5. Rules and calculation policy

- Separate **observed facts**, **derived metrics**, **recommendations** and **user decisions** in the UI.
- Show formula and units for stock cover, average demand, reorder quantity, delay rate and supplier reliability.
- Demand averages must use the declared coverage window; incomplete history must not be presented as complete.
- Distinguish zero demand from missing sales data.
- Never assume absent SKUs mean zero sales unless the user confirms a complete catalogue export.
- Avoid false precision: round to commercially meaningful units and show the source sample size.
- Treat supplier metrics as descriptive evidence, not a universal supplier score; display sample count and date window.
- Make thresholds configurable and explain defaults.
- If key inputs are missing or stale, downgrade confidence or suppress the recommendation rather than inventing a value.

## 6. Automation ladder

Build automation in safe increments:

**Level 0 — Observe:** detect, explain, rank and notify inside the workspace.  
**Level 1 — Prepare:** draft a purchase order, supplier follow-up or task; nothing leaves the workspace.  
**Level 2 — Human-approved execution:** after a future integration exists, require a clear preview and explicit approval for each external action.  
**Level 3 — Bounded policy automation:** only after pilot evidence, customer-defined limits, role permissions, audit logs, rollback/reconciliation and exception escalation are proven.

Never enable unattended buying, payment, contract changes or supplier messages by default. Each automation needs trigger, prerequisites, action, approval policy, idempotency key, retry policy, failure state and audit event.

## 7. MVP acceptance criteria

A workflow is not “done” because a button exists. It is done when:

- An operator can import representative files and understand every rejected row.
- Re-importing the same file cannot silently duplicate sales, orders or receipts.
- Partial-period data cannot silently overwrite a complete demand baseline.
- Every alert can be traced to source records and a reproducible calculation.
- A user can edit or reject a recommendation without losing the original evidence.
- Partial receipts update accepted, rejected and outstanding quantities correctly.
- A replacement delivery cannot over-receive an already fulfilled order line.
- Exported workbooks reconcile with the visible totals and preserve identifiers/dates.
- Backup and restore round-trip a populated workspace without losing relationships.
- Keyboard, touch, screen-reader labels, focus, contrast and narrow viewport behavior are usable.
- Errors are actionable and do not leave the interface in a false-success state.

## 8. Prioritized delivery sequence

### P0 — Trust and reliability (before adding breadth)
1. Complete desktop Chrome and iOS Safari browser QA on the existing prototype.
2. Test import/export using real-world-shaped but anonymized CSV/XLSX fixtures.
3. Verify idempotency and duplicate handling for sales, purchase orders and receipts.
4. Audit every dynamic rendering path for HTML/attribute escaping and safe file handling.
5. Test backup/restore, legacy state migration and storage-quota/private-browsing failures.
6. Add visible data freshness, source coverage and calculation explanations to every important KPI/alert.
7. Fix all critical/high defects and record reproducible test cases.

### P1 — Close the purchasing loop
1. Add configurable stock policies and lead-time assumptions.
2. Add a clear exception detail view with source evidence and decision history.
3. Improve purchase recommendation editing, approval and order-line reconciliation.
4. Add supplier follow-up drafts linked to the exact exception/order.
5. Add ownership, due dates, snooze/escalation and resolution conditions to the work queue.
6. Measure outcomes without claiming causality where it is not established.

### P2 — Prepare for real pilot usage
1. Validate multi-warehouse requirements with interviewees before changing stock data structures.
2. Design a versioned migration and reconciliation plan before introducing per-warehouse balances.
3. Define roles, workspace boundaries, data deletion/export and audit retention.
4. Only then deploy and test multi-tenant cloud persistence and integrations.
5. Define incident response, backup recovery and support process.

### Explicitly defer
Native mobile app, AI chat, autonomous purchasing, broad ERP replacement, live GPS tracking, paid data APIs, complex forecasting, public marketplace and elaborate billing tiers.

## 9. Customer discovery plan

Interview 10 operators in the same initial segment before broadening it. Ask about the last real incident, not whether they “like the idea”.

Questions:
- Walk me through the last supplier delay or stockout risk you handled.
- Which files and systems did you open, and in what order?
- How did you know the information was current and complete?
- What decision did you make, who approved it and how was it communicated?
- What happens when a delivery is partial or damaged?
- How often does this happen, and what is the operational consequence?
- Which part is repetitive, and which part requires human judgement?
- What would make you distrust an automated recommendation?
- Could you show a sanitized example of the workflow, with permission?
- Would you test a prototype on a controlled sample? What would need to be true?

Record segment, role, workflow, frequency, current workaround, impact, data sources, objections and next step. Do not collect customer files or personal data without explicit permission and appropriate adult/professional safeguards.

**Validation gates:** 10 completed interviews; 3 permitted sanitized workflow examples; 2 supervised pilot expressions of interest; at least one measurable recurring workflow. If operators do not identify this pain as frequent and costly, narrow or pivot before adding features.

## 10. Metrics that matter

Product reliability:
- Import completion rate and rejected-row rate by source.
- Duplicate/re-import incident rate.
- Percentage of alerts with complete evidence and reproducible calculations.
- Data freshness and coverage by workspace.
- Critical defects per release.

Workflow value:
- Time from import to first useful action.
- Time from exception detection to decision and resolution.
- Recommendation acceptance/edit/rejection rate.
- False-positive rate from operator review.
- Purchase order and receipt reconciliation errors.
- Follow-up tasks completed on time.

Business validation:
- Qualified interviews and pilot conversion.
- Weekly active operators in a pilot.
- Repeat usage of the core workflow.
- Willingness to pay tested through actual pilot conversations, not guessed pricing.
- Measured time saved or operational impact with baseline and methodology.

Do not optimize vanity metrics such as number of dashboard cards, alerts generated or features shipped.

## 11. Packaging hypotheses (not prices)

Keep three future packages modular, not artificially restrictive:

- **Essential:** operational exception inbox, core data imports, transparent rules, tasks and basic reports.
- **Advanced:** purchasing workflow, supplier performance, approvals, scenario analysis and richer reporting.
- **Network:** multi-warehouse balances, transfers, advanced permissions, integrations and multi-site visibility.

A company should not pay for warehouse/inventory complexity it does not need. During onboarding ask company type and operating model, then reveal only relevant capabilities. Validate willingness to pay and support costs before setting prices or promising features.

## 12. Design and interaction principles

- Premium, coherent command-centre experience; readable before decorative.
- One clear primary action per view; consistent spacing, typography, surfaces and interaction states.
- Sidebar must scroll independently on short screens; content must never become trapped behind a fixed panel.
- Every view needs loading, empty, error, success and permission-denied states.
- Avoid fake live indicators, decorative metrics, synthetic supplier locations and placeholder “AI” claims.
- Map only verified coordinates and keep attribution visible.
- Respect reduced motion, keyboard navigation, focus visibility and mobile safe areas.
- Spanish (Spain) copy; consistent terms: excepción, decisión, pedido, recepción, proveedor, almacén.

## 13. Security, privacy and founder safeguards

- Demo records remain clearly fictional and browser-local.
- Do not use real company data in public demos or AI services without explicit permission and reviewed safeguards.
- Validate and constrain every imported field; escape all rendered user-controlled content; prevent spreadsheet formula injection in exports.
- Before cloud pilots: enforce tenant isolation server-side, least privilege, secure secrets, backups, auditability and deletion/export processes.
- Do not claim cloud persistence, email delivery, billing or integrations until deployed and end-to-end tested.
- The founder is a minor: involve a parent/guardian and qualified professionals before contracts, payments, paid services, public commercial operations or processing real business data.

## 14. Release definition

A release note must state what changed, what was tested, what remains untested and whether it affects existing local data. Run static checks plus real browser checks. A successful build is not proof of correct imports, maps, touch behavior or business calculations.

**Immediate next action:** finish P0 QA and use the findings to fix defects before adding another large feature.
