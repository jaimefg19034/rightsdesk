#!/usr/bin/env node
"use strict";
import assert from "node:assert/strict";
import { buildServiceAutomationTasks } from "../supabase/functions/run-automations/service-rules.mjs";
const day = "2026-12-08";
const payload = {
 serviceEngagements:[{id:"p-late",title:"Implantación",customerName:"ACME",owner:"Ana",status:"En curso",dueDate:"2026-12-07"},{id:"p-soon",title:"Auditoría",customerName:"Beta",status:"Planificado",dueDate:"2026-12-10"},{id:"p-done",title:"Cerrado",status:"Completado",dueDate:"2026-12-07"}],
 serviceTasks:[{id:"t-late",title:"Entregar informe",projectId:"p-late",projectTitle:"Implantación",customerName:"ACME",dueDate:"2026-12-06",status:"En curso",priority:"Urgente"},{id:"t-done",title:"Hecha",projectId:"p-late",dueDate:"2026-12-06",status:"Hecha"},{id:"t-closed",title:"Proyecto cerrado",projectId:"p-done",dueDate:"2026-12-06",status:"Por hacer"},{id:"t-future",title:"Próxima",projectId:"p-late",dueDate:"2026-12-09",status:"Por hacer"}],
 serviceInvoices:[{id:"i-partial",invoiceNumber:"FS-001",customerName:"ACME",projectId:"p-late",amount:1000,dueDate:"2026-12-07",status:"Emitida"},{id:"i-soon",invoiceNumber:"FS-002",customerName:"Beta",amount:250,dueDate:"2026-12-10",status:"Emitida"},{id:"i-paid",invoiceNumber:"FS-003",amount:100,dueDate:"2026-12-07",status:"Emitida"},{id:"i-void",invoiceNumber:"FS-004",amount:90,dueDate:"2026-12-07",status:"Anulada"}],
 cashMovements:[{linkedType:"service_invoice",linkedId:"i-partial",amount:400,status:"Confirmado"},{linkedType:"service_invoice",linkedId:"i-partial",amount:200,status:"Pendiente"},{linkedType:"service_invoice",linkedId:"i-paid",amount:100,status:"Confirmado"}]
};
const result=buildServiceAutomationTasks({organizationId:"org-1",runId:"run-1",day,payload});
const byType=type=>result.tasks.filter(task=>task.task_type===type);
assert.equal(result.scanned,11);assert.equal(byType("overdue_service_task").length,1);assert.equal(byType("overdue_service_task")[0].priority,"critical");
assert.equal(byType("overdue_service_project").length,1);assert.equal(byType("service_project_deadline").length,1);assert.equal(byType("overdue_service_invoice").length,1);
assert.equal(byType("overdue_service_invoice")[0].evidence.confirmed_paid,400);assert.equal(byType("overdue_service_invoice")[0].evidence.pending_reserved,200);assert.equal(byType("overdue_service_invoice")[0].evidence.outstanding_amount,600);
assert.equal(byType("service_invoice_due_soon").length,1);assert.ok(result.tasks.every(task=>task.proposed_action.approval_required));assert.ok(result.tasks.every(task=>task.status==="pending"));
assert.ok(result.tasks.every(task=>task.idempotency_key.startsWith(day+":")));
const deduped=buildServiceAutomationTasks({organizationId:"org-1",runId:"run-2",day,payload,exists:(_type,key)=>key==="service-task:t-late"||key==="service-invoice:i-partial"});
assert.equal(deduped.tasks.some(task=>task.evidence.task_id==="t-late"),false);assert.equal(deduped.tasks.some(task=>task.evidence.invoice_id==="i-partial"),false);
assert.equal(buildServiceAutomationTasks({organizationId:"org-1",runId:"run-3",day,payload:{}}).tasks.length,0);
const disabled=buildServiceAutomationTasks({organizationId:"org-1",runId:"run-4",day,payload,enabled:{serviceTasks:false,serviceDeadlines:false,serviceReceivables:false}});
assert.equal(disabled.tasks.length,0,"each service automation category can be disabled independently");
console.log("Service automation regression tests passed.");
