// Pure service-operations rules shared by the Supabase scheduler and Node regression tests.
// This module only creates review tasks; it never sends messages or changes workspace records.
const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const validDay = value => {
  const day = String(value || "").slice(0, 10);
  if (day.length !== 10 || day[4] !== "-" || day[7] !== "-") return null;
  const date = new Date(day + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day ? day : null;
};
const addDays = (day, amount) => { const date = new Date(day + "T00:00:00.000Z"); date.setUTCDate(date.getUTCDate() + amount); return date.toISOString().slice(0, 10); };
const dueAt = day => day ? day + "T23:59:59.999Z" : null;
const neverExists = (_type, _key) => false;
export function buildServiceAutomationTasks({ organizationId, runId, day, payload, exists = neverExists, enabled = {} }) {
  const tasks = [];
  const projects = Array.isArray(payload?.serviceEngagements) ? payload.serviceEngagements : [];
  const serviceTasks = Array.isArray(payload?.serviceTasks) ? payload.serviceTasks : [];
  const invoices = Array.isArray(payload?.serviceInvoices) ? payload.serviceInvoices : [];
  const movements = Array.isArray(payload?.cashMovements) ? payload.cashMovements : [];
  const projectById = new Map(projects.map(project => [String(project.id), project]));
  const activeProject = project => project && !["Completado", "Cancelado"].includes(String(project.status || ""));
  const add = ({ type, localKey, entityType, title, evidence, action, priority, dueDate }) => {
    if (!localKey || exists(type, localKey)) return;
    tasks.push({ organization_id: organizationId, run_id: runId, task_type: type, entity_type: entityType, entity_id: null, title,
      evidence: { ...evidence, local_key: localKey, source: "workspace_snapshot" },
      proposed_action: { action, approval_required: true }, priority, status: "pending", due_at: dueAt(dueDate),
      idempotency_key: day + ":" + type + ":" + localKey });
  };
  for (const task of (enabled.serviceTasks === false ? [] : serviceTasks)) {
    const dueDate = validDay(task.dueDate), project = projectById.get(String(task.projectId));
    if (!dueDate || dueDate >= day || task.status === "Hecha" || (project && !activeProject(project))) continue;
    const id = String(task.id || task.title || ""); if (!id) continue;
    add({ type: "overdue_service_task", localKey: "service-task:" + id, entityType: "service_task",
      title: "Tarea de servicio vencida · " + String(task.title || "Tarea"),
      evidence: { task_id: id, task_title: task.title || "Tarea", project_id: task.projectId || null, project_title: task.projectTitle || project?.title || "", customer_name: task.customerName || project?.customerName || "", owner: task.owner || "", due_date: dueDate, task_status: task.status || "Por hacer" },
      action: "review_overdue_service_task", priority: task.priority === "Urgente" ? "critical" : "high", dueDate });
  }
  for (const project of (enabled.serviceDeadlines === false ? [] : projects)) {
    const dueDate = validDay(project.dueDate); if (!dueDate || !activeProject(project) || dueDate > addDays(day, 3)) continue;
    const id = String(project.id || project.title || ""); if (!id) continue;
    const overdue = dueDate < day;
    add({ type: overdue ? "overdue_service_project" : "service_project_deadline", localKey: "service-project:" + id, entityType: "service_project",
      title: (overdue ? "Hito de proyecto vencido · " : "Próximo hito de proyecto · ") + String(project.title || "Proyecto"),
      evidence: { project_id: id, project_title: project.title || "Proyecto", customer_name: project.customerName || "", owner: project.owner || "", due_date: dueDate, project_status: project.status || "" },
      action: "review_service_project_deadline", priority: overdue ? "high" : "normal", dueDate });
  }
  for (const invoice of (enabled.serviceReceivables === false ? [] : invoices)) {
    if (invoice.status === "Anulada") continue;
    const dueDate = validDay(invoice.dueDate); if (!dueDate || dueDate > addDays(day, 3)) continue;
    const invoiceId = String(invoice.id || invoice.invoiceNumber || ""); if (!invoiceId) continue;
    const linked = movements.filter(m => m.linkedType === "service_invoice" && String(m.linkedId) === String(invoice.id));
    const confirmedPaid = linked.filter(m => m.status === "Confirmado").reduce((sum, m) => sum + Math.max(0, number(m.amount)), 0);
    const reservedPending = linked.filter(m => m.status === "Pendiente").reduce((sum, m) => sum + Math.max(0, number(m.amount)), 0);
    const amount = Math.max(0, number(invoice.amount)), outstanding = Math.max(0, amount - confirmedPaid);
    if (outstanding <= 0.005) continue;
    const overdue = dueDate < day;
    add({ type: overdue ? "overdue_service_invoice" : "service_invoice_due_soon", localKey: "service-invoice:" + invoiceId, entityType: "service_invoice",
      title: (overdue ? "Factura de servicio vencida · " : "Factura próxima a vencer · ") + String(invoice.invoiceNumber || "Factura") + " · " + String(invoice.customerName || "Cliente"),
      evidence: { invoice_id: invoiceId, invoice_number: invoice.invoiceNumber || "", project_id: invoice.projectId || null, project_title: invoice.projectTitle || "", customer_name: invoice.customerName || "", due_date: dueDate, amount_total: amount, confirmed_paid: confirmedPaid, pending_reserved: reservedPending, outstanding_amount: outstanding, currency: "EUR", payment_note: "Solo los cobros confirmados reducen el saldo; las reservas pendientes no son dinero recibido." },
      action: "review_service_receivable", priority: overdue ? "high" : "normal", dueDate });
  }
  return { tasks, scanned: serviceTasks.length + projects.length + invoices.length };
}
