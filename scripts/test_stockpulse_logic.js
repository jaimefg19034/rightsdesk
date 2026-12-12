#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const html = fs.readFileSync("prototype/stockpulse/index.html", "utf8");
const serviceSource = fs.readFileSync("prototype/stockpulse/services.js", "utf8");

function block(name, nextName) {
  const start = html.indexOf("function " + name);
  if (start < 0) throw new Error("Missing function: " + name);
  const end = html.indexOf("\nfunction " + nextName, start);
  if (end < 0) throw new Error("Missing boundary after: " + name);
  return html.slice(start, end);
}
const source = [
  block("effectiveDailyDemand(p)", "calc(p)"),
  block("calc(p)", "renderScenario()"),
  block("businessPulseData()", "renderBusinessPulse()"),
  block("renderCommandIntelligence()", "renderSupplyPulse()"),
  block("customerDirectoryRows()", "renderCustomers()"),
  block("purchaseInvoiceSummary(order,invoices)", "registerPurchaseInvoice(id)"),
  block("effectiveExpensePaymentStatus(expense,movements)", "financeSummary(sales,expenses,fromDate,toDate)"),
  block("financeSummary(sales,expenses,fromDate,toDate)", "openExpense(id)"),
  block("cashLinkRecords()", "openCashMovement(id,prelinkedType,prelinkedId)")
].join("\n") + "\nthis.effectiveDailyDemand=effectiveDailyDemand;this.calc=calc;this.businessPulseData=businessPulseData;this.customerDirectoryRows=customerDirectoryRows;this.purchaseInvoiceSummary=purchaseInvoiceSummary;this.effectiveExpensePaymentStatus=effectiveExpensePaymentStatus;this.financeSummary=financeSummary;this.cashflowSummary=cashflowSummary;this.cashLinkRecords=cashLinkRecords;this.cashLinkSettledAmount=cashLinkSettledAmount;this.cashLinkedToRecord=cashLinkedToRecord;this.cashLinkPaidAmount=cashLinkPaidAmount;this.cashLinkPendingAmount=cashLinkPendingAmount;this.openFinancialBalances=openFinancialBalances;this.renderCommandIntelligence=renderCommandIntelligence;";

const key = d => d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const today = key(new Date());
const yesterdayDate = new Date(); yesterdayDate.setDate(yesterdayDate.getDate()-1);
const yesterday = key(yesterdayDate);
const state = {
  products: [{id:1,sku:"SKU-1",name:"Producto 1",daily:2,stock:2,incoming:0,lead:5,buffer:1,cost:4}],
  suppliers: [{name:"Proveedor 1"}],
  warehouse:{name:"Almacén central"},
  purchaseOrders:[],
  salesOrders:[],
  salesHistory:[]
};
const commandNodes = {
  commandDecisionList: {innerHTML:"",dataset:{}},
  commandSignalCount: {textContent:""},
  commandSignalBasis: {textContent:""},
  commandSignalToggle: {hidden:true,textContent:"",setAttribute(name,value){this[name]=value}}
};
const context = {
  state,
  parseSalesDate: value => key(new Date(value)),
  isoToday: () => today,
  orderOutstanding: order => Math.max(0,Number(order.quantity||0)-Number(order.acceptedQty||0)),
  salesOrdersActive: () => state.salesOrders,
  calc: product => ({status:product.testStatus||"healthy",cover:product.testCover||4,lead:product.lead||5,point:10}),
  num: (value,digits=1) => Number(value||0).toFixed(digits),
  money: value => "€"+Number(value||0).toFixed(0),
  escapeHTML: value => String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch])),
  document: {getElementById:id=>commandNodes[id]||null}
};
vm.createContext(context);
vm.runInContext(source, context);

assert.equal(context.effectiveDailyDemand(state.products[0]), 2, "base demand should be preserved without registered sales");
state.salesHistory = [{sku:"SKU-1",date:today,quantity:84,source:"registered_sale"}];
assert.equal(context.effectiveDailyDemand(state.products[0]), 3, "registered sales should raise demand conservatively");
assert.equal(context.calc(state.products[0]).daily, 3, "inventory calculations should use the shared demand signal");
state.salesHistory = [{sku:"SKU-1",date:today,quantity:200,source:"partial_import"}];
assert.equal(context.effectiveDailyDemand(state.products[0]), 2, "partial imported history must not silently replace base demand");
state.salesHistory = [];

state.salesOrders = [
  {status:"completed",customer:"ACME",sku:"SKU-1",quantity:2,unitPrice:10,unitCost:4,date:today},
  {status:"completed",customer:"acme",sku:"SKU-2",quantity:1,unitPrice:20,unitCost:4,date:today},
  {status:"completed",customer:"Venta directa",sku:"SKU-1",quantity:3,unitPrice:5,unitCost:4,date:today},
  {status:"cancelled",customer:"Otro",sku:"SKU-1",quantity:9,unitPrice:100,unitCost:4,date:today}
];
const customers = context.customerDirectoryRows();
assert.equal(customers.length, 1, "customer names should be grouped case-insensitively and direct sales excluded");
assert.equal(customers[0].orders, 2);
assert.equal(customers[0].units, 3);
assert.equal(customers[0].revenue, 40);
assert.equal(customers[0].margin, 28);

state.purchaseOrders = [
  {orderRef:"PO-1",quantity:10,acceptedQty:5,expectedDate:yesterday},
  {orderRef:"PO-1",quantity:2,acceptedQty:1,expectedDate:yesterday}
];
const pulse = context.businessPulseData();
assert.equal(pulse.openOrders, 1, "multi-line purchase orders should count as one order");
assert.equal(pulse.lateOrders, 1, "late multi-line purchase orders should count once");
assert.equal(pulse.incoming, 6);
assert.equal(pulse.revenue, 55);
assert.equal(pulse.margin, 31);
assert.equal(pulse.risk, 1, "business pulse should include inventory risk");
assert.equal(pulse.customers, 1);

const invoiceOrder = {id:"PO-INV-1",quantity:10,acceptedQty:7,unitCost:12};
let invoiceState = context.purchaseInvoiceSummary(invoiceOrder,[]);
assert.equal(invoiceState.status,"Sin factura");
assert.equal(invoiceState.pending,7);
const invoiceRows = [
 {id:"INV-1",orderId:"PO-INV-1",invoiceNumber:"F-001",quantity:4,unitCost:12,varianceTotal:0},
 {id:"INV-2",orderId:"PO-INV-1",invoiceNumber:"F-002",quantity:3,unitCost:13,varianceTotal:3}
];
invoiceState = context.purchaseInvoiceSummary(invoiceOrder,invoiceRows);
assert.equal(invoiceState.invoicedQty,7);
assert.equal(invoiceState.pending,0);
assert.equal(invoiceState.varianceTotal,3);
assert.equal(invoiceState.status,"Revisar diferencia","invoice price deviations must be surfaced even when fully invoiced");
assert.equal(context.purchaseInvoiceSummary({...invoiceOrder,acceptedQty:0},invoiceRows).status,"Pendiente de recepción");
const finance = context.financeSummary([
 {status:"completed",date:"2026-12-01",quantity:2,unitPrice:20,unitCost:8},
 {status:"cancelled",date:"2026-12-02",quantity:9,unitPrice:50,unitCost:20},
 {status:"completed",date:"2026-10-01",quantity:1,unitPrice:10,unitCost:4}
],[
 {date:"2026-12-03",amount:5,paymentStatus:"Pagado"},
 {date:"2026-12-04",amount:7,paymentStatus:"Pendiente"},
 {date:"2026-10-05",amount:3,paymentStatus:"Pagado"}
],"2026-11-01","2026-12-07");
assert.equal(finance.revenue,40,"only completed sales inside the selected period count");
assert.equal(finance.costOfGoods,16);
assert.equal(finance.grossProfit,24);
assert.equal(finance.operatingExpenses,12);
assert.equal(finance.operatingResult,12);
assert.equal(finance.paidExpenses,5);
assert.equal(finance.pendingExpenses,7);
assert.equal(finance.salesCount,1);
const futureFinance=context.financeSummary([{status:"completed",date:"2026-12-08",quantity:1,unitPrice:100,unitCost:50}],[{date:"2026-12-09",amount:25,paymentStatus:"Pendiente"}],"2026-11-01","2026-12-07");
assert.equal(futureFinance.revenue,0,"future-dated sales must not be reported as actual revenue");
assert.equal(futureFinance.operatingExpenses,0,"future-dated expenses must not be reported in a closed period");
const expensePayment={id:"E-PAY",amount:120,paymentStatus:"Pendiente"};
assert.equal(context.effectiveExpensePaymentStatus(expensePayment,[{linkedType:"expense",linkedId:"E-PAY",amount:120,status:"Confirmado"}]),"Pagado","fully confirmed linked treasury payments should reconcile the expense status");
assert.equal(context.effectiveExpensePaymentStatus(expensePayment,[{linkedType:"expense",linkedId:"E-PAY",amount:60,status:"Confirmado"},{linkedType:"expense",linkedId:"E-PAY",amount:60,status:"Pendiente"}]),"Pendiente","partial or pending treasury allocations must not mark the expense fully paid");
assert.equal(context.effectiveExpensePaymentStatus({...expensePayment,paymentStatus:"Pagado"},[]),"Pagado","manual paid confirmation remains supported without a treasury link");

console.log("STOCKPULSE logic tests passed: demand, customer and business pulse, supplier invoice reconciliation and finance P&L.");

const cash = context.cashflowSummary([
 {date:"2026-12-01",direction:"Entrada",amount:120,status:"Confirmado"},
 {date:"2026-12-02",direction:"Salida",amount:45,status:"Confirmado"},
 {date:"2026-12-03",direction:"Entrada",amount:80,status:"Pendiente"},
 {date:"2026-12-04",direction:"Salida",amount:25,status:"Pendiente"},
 {date:"2026-12-08",direction:"Entrada",amount:999,status:"Confirmado"}
],"2026-12-01","2026-12-07");
assert.equal(cash.count,4,"treasury summary must respect the selected date range");
assert.equal(cash.inflows,120,"only confirmed inflows count as settled cash");
assert.equal(cash.outflows,45,"only confirmed outflows count as settled cash");
assert.equal(cash.net,75,"net settled movement is inflows less outflows");
assert.equal(cash.pendingIn,80,"pending inflows must remain separate from settled cash");
assert.equal(cash.pendingOut,25,"pending outflows must remain separate from settled cash");
assert.equal(cash.confirmed,2);
assert.equal(cash.pending,2);
console.log("STOCKPULSE treasury regression tests passed: confirmed cash movements, pending separation and date boundaries.");

state.salesOrders=[{id:"S1",ref:"V-001",status:"completed",quantity:2,unitPrice:25,customer:"Cliente A"}];
state.purchaseInvoices=[{id:"I1",invoiceNumber:"F-001",quantity:3,unitCost:10}];
state.serviceInvoices=[{id:"SI1",invoiceNumber:"FS-001",customerName:"Cliente servicios",projectTitle:"Consultoría",amount:900,dueDate:"2026-12-01",status:"Emitida"}];
state.operatingExpenses=[{id:"E1",description:"Alquiler",amount:100,projectId:"P1",projectTitle:"Proyecto Uno"}];
state.cashMovements=[
 {id:"C1",linkedType:"sale",linkedId:"S1",amount:20,status:"Confirmado"},
 {id:"C2",linkedType:"sale",linkedId:"S1",amount:5,status:"Pendiente"},
 {id:"C3",linkedType:"invoice",linkedId:"I1",amount:10,status:"Confirmado"}
];
const links=context.cashLinkRecords();
assert.equal(links.length,4,"completed sales, service invoices, supplier invoices and registered expenses should be linkable");
assert.equal(links.find(x=>x.type==="service_invoice").amount,900,"service invoices should create receivables for their full invoice value");
assert.equal(links.find(x=>x.type==="service_invoice").direction,"Entrada");
assert.equal(links.find(x=>x.type==="service_invoice").dueDate,"2026-12-01","service invoice due dates must flow into receivables");
assert.ok(links.find(x=>x.type==="expense").label.includes("Proyecto Uno"),"treasury expense links should preserve project context");
assert.equal(links.find(x=>x.type==="sale").amount,50);
assert.equal(context.cashLinkSettledAmount("sale","S1"),25,"pending and confirmed movements reserve the linked amount to prevent duplicate collection");
assert.equal(context.cashLinkSettledAmount("invoice","I1"),10);
assert.equal(context.cashLinkSettledAmount("service_invoice","SI1"),0);
assert.equal(context.cashLinkSettledAmount("expense","E1"),0);
assert.equal(context.cashLinkedToRecord("sale","S1").length,2,"financial source records with any linked cash movement must be protected from unsafe edits");
assert.equal(context.cashLinkedToRecord("invoice","I1").length,1);
assert.equal(context.cashLinkedToRecord("service_invoice","SI1").length,0);
assert.equal(context.cashLinkedToRecord("expense","E1").length,0);
console.log("STOCKPULSE integration tests passed: treasury links to sales, supplier invoices and operating expenses.");
assert.ok(serviceSource.includes('data-overview-invoice="')&&serviceSource.includes('data-overview-task="'),"service overview must expose distinct task and invoice deep-link attributes");
assert.ok(serviceSource.includes('input.dispatchEvent(new Event("input",{bubbles:true}))'),"service overview deep links must apply their search filter before navigating");
assert.ok(serviceSource.includes('navButton.click()'),"service overview deep links must navigate into the service workspace");
assert.ok(serviceSource.includes('data-overview-task="\'+esc(x.taskId)'),"service overview task actions must target the unique task ID, not a potentially duplicated title");
assert.ok(serviceSource.includes('String(t.id||"")'),"service task search must support exact record-ID navigation");
assert.ok(serviceSource.includes("includes(taskQuery))).sort"),"service task search must filter the target task by title and related context");
assert.ok(serviceSource.includes('name:"blockedReason",label:"Motivo del bloqueo (obligatorio si está bloqueada)"'),"blocked tasks must capture a clear reason");
assert.ok(serviceSource.includes('d.status==="Bloqueada"&&blockedReason.length<3'),"blocked tasks must not be saved without a meaningful reason");
assert.ok(serviceSource.includes('type:"service_task_status_changed"'),"task status transitions must be recorded in the local activity history");
assert.ok(serviceSource.includes('type:"Tarea bloqueada"'),"blocked tasks without a due date must still appear in the service command centre");
assert.ok(serviceSource.includes('t.status==="Bloqueada"?(t.blockedReason||"Motivo no registrado"):""'),"overdue blocked tasks must retain their blocking reason in the overview");
assert.ok(serviceSource.includes('t.blockedReason=""'),"completing or reopening a task must clear stale blocking context");
assert.ok(serviceSource.includes('(x.blockedReason?\'<br><small>\'+esc(x.blockedReason)'),"the service overview must expose the reason a task is blocked");
assert.ok(serviceSource.includes('(t.blockedReason||"")'),"blocked reasons must be searchable from the task workspace");
assert.ok(serviceSource.includes('state.serviceTasks.forEach(task=>{if(String(task.projectId)===pid){task.projectTitle=title;task.customerName=customer.name;task.customerId=customer.id||""}}'),"renaming a project or changing its customer must synchronize linked task context");
assert.ok(serviceSource.includes('state.serviceInvoices.forEach(invoice=>{if(String(invoice.projectId)===pid){invoice.projectTitle=title;invoice.customerName=customer.name;invoice.customerId=customer.id||""}}'),"project edits must synchronize linked service invoice context");
assert.ok(serviceSource.includes('state.operatingExpenses.forEach(expense=>{if(String(expense.projectId)===pid){expense.projectTitle=title;expense.customerName=customer.name;expense.customerId=customer.id||""}}'),"project edits must synchronize linked project-cost context");
assert.ok(serviceSource.includes('if(previousStatus!==d.status){state.history=Array.isArray(state.history)?state.history:[];state.history.push({type:"service_project_status_changed",name:title,detail:customerName+" · "+previousStatus+" → "+d.status,date:row.updatedAt})}'),"project status changes must record the previous and next states in local activity history");
assert.ok(serviceSource.includes('state.serviceTasks.forEach(task=>{if(String(task.projectId)===pid){task.customerName=name;task.customerId=row.id}}'),"customer renames must propagate to tasks linked through their project");
assert.ok(serviceSource.includes('customerId:project.customerId||"",customerName:project.customerName,source:"service_project_cost"'),"new project costs must retain the customer relationship");


const originalServiceTasks=state.serviceTasks,originalServiceEngagements=state.serviceEngagements,originalServiceInvoices=state.serviceInvoices;
state.products = [{id:1,sku:"SKU-CRIT",name:"Producto crítico",daily:2,stock:2,incoming:0,lead:5,buffer:1,cost:10}];
state.suppliers = [];
state.purchaseOrders = [
  {id:"PO-L1",orderRef:"PO-LATE-1",supplier:"Proveedor Uno",sku:"SKU-A",quantity:10,acceptedQty:2,expectedDate:yesterday},
  {id:"PO-L2",orderRef:"PO-LATE-1",supplier:"Proveedor Uno",sku:"SKU-B",quantity:5,acceptedQty:1,expectedDate:yesterday},
  {id:"PO-DONE",orderRef:"PO-DONE",supplier:"Proveedor Dos",quantity:8,acceptedQty:8,expectedDate:yesterday},
  {id:"PO-ONTIME",orderRef:"PO-ONTIME",supplier:"Proveedor Tres",quantity:4,acceptedQty:0,expectedDate:today}
];
state.serviceTasks=[];state.serviceEngagements=[];state.serviceInvoices=[];state.cashMovements=[];
context.renderCommandIntelligence();
assert.equal(commandNodes.commandSignalCount.textContent,"02","command centre should include one stock signal and one grouped overdue purchase order");
assert.equal((commandNodes.commandDecisionList.innerHTML.match(/Entrega de compra atrasada/g)||[]).length,1,"multiple overdue lines from one purchase order must produce one decision");
assert.ok(commandNodes.commandDecisionList.innerHTML.includes("12 unidades pendientes en 2 líneas"),"overdue order signal should aggregate outstanding units across lines");
assert.ok(commandNodes.commandDecisionList.innerHTML.includes('data-ai-order="PO-LATE-1"'),"overdue order action should carry its order reference for direct navigation");
assert.ok(html.includes('else if(action.dataset.aiOrder){showView("orders")'),"command centre overdue-order action should open the purchasing workspace");
state.products=[];state.suppliers=[];state.purchaseOrders=[];
state.serviceTasks=[{id:"ST-1",title:"Entregar propuesta",projectId:"PR-1",projectTitle:"Implantación ERP",customerName:"ACME",owner:"Ana",priority:"Urgente",status:"Por hacer",dueDate:yesterday}];
state.serviceEngagements=[{id:"PR-1",title:"Implantación ERP",customerName:"ACME",owner:"Ana",status:"En curso",dueDate:yesterday},{id:"PR-2",title:"Auditoría",customerName:"Beta",status:"Planificado",dueDate:today}];
state.serviceInvoices=[{id:"SI-1",invoiceNumber:"FS-001",projectTitle:"Implantación ERP",customerName:"ACME",amount:1000,dueDate:yesterday,status:"Emitida"},{id:"SI-2",invoiceNumber:"FS-002",projectTitle:"Auditoría",customerName:"Beta",amount:300,dueDate:today,status:"Emitida"}];
state.cashMovements=[{linkedType:"service_invoice",linkedId:"SI-1",amount:200,status:"Confirmado"},{linkedType:"service_invoice",linkedId:"SI-1",amount:100,status:"Pendiente"}];
context.renderCommandIntelligence();
assert.ok(commandNodes.commandDecisionList.innerHTML.includes('data-ai-service-task="ST-1"'),"overdue urgent service tasks should link to their exact task");
assert.ok(commandNodes.commandDecisionList.innerHTML.includes('data-ai-service-project="PR-1"'),"overdue project milestones should link to their exact project");
assert.ok(commandNodes.commandDecisionList.innerHTML.includes('data-ai-service-invoice="SI-1"'),"overdue service invoices should link to their exact invoice");
assert.ok(commandNodes.commandDecisionList.innerHTML.includes("€800"),"service receivable signal should subtract confirmed collections but not pending reservations");
assert.ok(html.includes('else if(action.dataset.aiServiceTask){showView("serviceops")')&&html.includes('field.value=task?.title||action.dataset.aiServiceTask'),"service task action should open service operations and search by the exact task title");
assert.ok(html.includes('else if(action.dataset.aiServiceInvoice){showView("serviceops")'),"service invoice action should open service operations and filter the exact invoice");
assert.ok(fs.readFileSync("prototype/stockpulse/services.js","utf8").includes('id="svcInvoiceSearch"'),"service invoice search should exist for exact deep links");
// More than four simultaneous signals must be ranked by severity and overdue age, with the hidden remainder disclosed.
const fortyDaysAgo=new Date();fortyDaysAgo.setDate(fortyDaysAgo.getDate()-40);
const oldDueDate=key(fortyDaysAgo);
state.serviceTasks=[
 {id:"ST-OLD",title:"Incidencia más antigua",priority:"Normal",status:"Por hacer",dueDate:oldDueDate},
 {id:"ST-2",title:"Incidencia 2",priority:"Normal",status:"Por hacer",dueDate:yesterday},
 {id:"ST-3",title:"Incidencia 3",priority:"Normal",status:"Por hacer",dueDate:yesterday},
 {id:"ST-4",title:"Incidencia 4",priority:"Normal",status:"Por hacer",dueDate:yesterday},
 {id:"ST-5",title:"Incidencia 5",priority:"Normal",status:"Por hacer",dueDate:yesterday},
 {id:"ST-6",title:"Incidencia 6",priority:"Normal",status:"Por hacer",dueDate:yesterday},
 {id:"ST-INVALID",title:"Fecha inválida",priority:"Urgente",status:"Por hacer",dueDate:"no-es-fecha"}
];
state.serviceEngagements=[];state.serviceInvoices=[];state.cashMovements=[];
context.renderCommandIntelligence();
assert.equal(commandNodes.commandSignalCount.textContent,"06","the total signal count must include items beyond the visible four");
assert.ok(commandNodes.commandSignalBasis.textContent.includes("mostrando 4 de 6"),"the command centre must disclose how many signals are visible and how many exist");
assert.equal((commandNodes.commandDecisionList.innerHTML.match(/class="command-item"/g)||[]).length,4,"the decision queue should keep a compact top-four view");
assert.ok(commandNodes.commandDecisionList.innerHTML.indexOf('data-ai-service-task="ST-OLD"')<commandNodes.commandDecisionList.innerHTML.indexOf('data-ai-service-task="ST-2"'),"older overdue work should rank ahead of newer signals with the same severity");
assert.ok(!commandNodes.commandDecisionList.innerHTML.includes("ST-INVALID"),"invalid due dates must not create operational alerts");
assert.equal(commandNodes.commandSignalToggle.hidden,false,"the expand control should appear when more than four signals exist");
assert.equal(commandNodes.commandSignalToggle.textContent,"Mostrar todas (6)","the expand control should disclose the total number of hidden signals");
assert.equal(commandNodes.commandSignalToggle["aria-expanded"],"false","the collapsed queue should expose its accessible state");
commandNodes.commandDecisionList.dataset.expanded="true";
context.renderCommandIntelligence();
assert.equal((commandNodes.commandDecisionList.innerHTML.match(/class="command-item"/g)||[]).length,6,"expanding the queue should reveal every signal");
assert.ok(commandNodes.commandSignalBasis.textContent.includes("mostrando 6 de 6"),"the summary should reflect the expanded queue");
assert.equal(commandNodes.commandSignalToggle.textContent,"Mostrar menos","the expanded queue should offer a collapse action");
assert.ok(html.includes('data-command-toggle')&&html.includes('aria-controls="commandDecisionList"'),"the expand control should be accessible and wired to the queue");

state.serviceTasks=originalServiceTasks;state.serviceEngagements=originalServiceEngagements;state.serviceInvoices=originalServiceInvoices;
console.log("STOCKPULSE command centre tests passed: overdue purchase orders and service exceptions are grouped and directly actionable.");

state.cashMovements=[
 {id:"C1",linkedType:"sale",linkedId:"S1",amount:20,status:"Confirmado"},
 {id:"C2",linkedType:"sale",linkedId:"S1",amount:5,status:"Pendiente"},
 {id:"C3",linkedType:"invoice",linkedId:"I1",amount:10,status:"Confirmado"},
 {id:"C4",linkedType:"invoice",linkedId:"I1",amount:5,status:"Pendiente"},
 {id:"C6",linkedType:"service_invoice",linkedId:"SI1",amount:200,status:"Confirmado"},
 {id:"C7",linkedType:"service_invoice",linkedId:"SI1",amount:100,status:"Pendiente"}
];
assert.equal(context.cashLinkPaidAmount("sale","S1"),20,"only confirmed sale collections count as paid");
assert.equal(context.cashLinkPendingAmount("sale","S1"),5,"pending sale collections remain separate");
const balances=context.openFinancialBalances();
const saleBalance=balances.find(x=>x.type==="sale"),invoiceBalance=balances.find(x=>x.type==="invoice");
assert.equal(saleBalance.unpaid,30,"receivables must subtract confirmed collections only");
assert.equal(saleBalance.remaining,25,"pending collections must reserve, not settle, receivables");
assert.equal(invoiceBalance.unpaid,20,"payables must subtract confirmed payments only");
assert.equal(invoiceBalance.remaining,15,"pending payments must remain reserved but unsettled");
const serviceBalance=balances.find(x=>x.type==="service_invoice");
assert.equal(serviceBalance.unpaid,700,"service invoice receivable must subtract confirmed partial collections");
assert.equal(serviceBalance.remaining,600,"pending service invoice collections must reserve, not settle, the remaining balance");
assert.equal(serviceBalance.dueDate,"2026-12-01","service invoice due date must remain available for overdue reporting");
state.cashMovements.find(x=>x.id==="C7").status="Confirmado";
state.cashMovements.push({id:"C8",linkedType:"service_invoice",linkedId:"SI1",amount:600,status:"Confirmado"});
assert.equal(context.cashLinkPaidAmount("service_invoice","SI1"),900,"confirmed partial collections should add up to the full service invoice");
assert.equal(context.openFinancialBalances().some(x=>x.type==="service_invoice"),false,"fully collected service invoices should leave open receivables");
state.cashMovements.push({id:"C5",linkedType:"sale",linkedId:"S1",amount:30,status:"Confirmado"});
assert.equal(context.openFinancialBalances().some(x=>x.type==="sale"),false,"fully collected sales must disappear from outstanding balances");
console.log("STOCKPULSE receivables/payables tests passed: partial settlement, pending reservations and fully settled records.");


const lifecycleStart=serviceSource.indexOf("function canTransitionTaskStatus(");
const lifecycleEnd=serviceSource.indexOf("\nfunction projectEconomicsSummary(",lifecycleStart);
assert.ok(lifecycleStart>=0&&lifecycleEnd>lifecycleStart,"project lifecycle helpers should be present and independently testable");
const lifecycleContext={};vm.createContext(lifecycleContext);
vm.runInContext(serviceSource.slice(lifecycleStart,lifecycleEnd)+"\nthis.canTransitionTaskStatus=canTransitionTaskStatus;this.projectLifecycleSummary=projectLifecycleSummary;",lifecycleContext);
const completedProject={id:"P1",status:"Completado"},activeProject={id:"P2",status:"En curso"};
assert.equal(lifecycleContext.canTransitionTaskStatus(completedProject,"Hecha","Por hacer"),false,"closed projects must not silently reopen completed tasks");
assert.equal(lifecycleContext.canTransitionTaskStatus(completedProject,"Por hacer","En curso"),false,"closed projects must not restart unfinished work without reactivation");
assert.equal(lifecycleContext.canTransitionTaskStatus(completedProject,"Por hacer","Hecha"),true,"operators must be able to finish residual tasks after project closure");
assert.equal(lifecycleContext.canTransitionTaskStatus(completedProject,"Por hacer","Por hacer"),true,"editing task details without changing its state remains possible");
assert.equal(lifecycleContext.canTransitionTaskStatus(activeProject,"Hecha","Por hacer"),true,"active projects may reopen completed tasks");
const lifecycle=lifecycleContext.projectLifecycleSummary(
 {id:"P1",status:"Completado"},
 [
  {id:"T1",projectId:"P1",status:"Bloqueada",dueDate:"2026-12-01"},
  {id:"T2",projectId:"P1",status:"En curso",dueDate:"2026-12-20"},
  {id:"T3",projectId:"P1",status:"Hecha",dueDate:"2026-12-01"},
  {id:"T4",projectId:"P2",status:"Por hacer",dueDate:"2026-12-01"}
 ],
 [
  {id:"I1",projectId:"P1",amount:1000,dueDate:"2026-12-01",status:"Emitida"},
  {id:"I2",projectId:"P1",amount:200,dueDate:"2026-12-01",status:"Anulada"},
  {id:"I3",projectId:"P1",amount:200,dueDate:"2026-12-20",status:"Emitida"}
 ],
 [
  {id:"E1",projectId:"P1",amount:150,paymentStatus:"Pendiente"},
  {id:"E2",projectId:"P1",amount:50},
  {id:"E3",projectId:"P2",amount:900,paymentStatus:"Pendiente"}
 ],
 [
  {id:"C1",linkedType:"service_invoice",linkedId:"I1",amount:400,status:"Confirmado"},
  {id:"C2",linkedType:"service_invoice",linkedId:"I1",amount:150,status:"Pendiente"},
  {id:"C3",linkedType:"service_invoice",linkedId:"I3",amount:200,status:"Confirmado"},
  {id:"C4",linkedType:"sale",linkedId:"I1",amount:500,status:"Confirmado"}
 ],
 "2026-12-12"
);
assert.equal(lifecycle.openTasks,2,"project snapshot should count only its own unfinished tasks");
assert.equal(lifecycle.blockedTasks,1,"blocked tasks should remain separately visible");
assert.equal(lifecycle.overdueTasks,1,"only overdue unfinished tasks should be flagged");
assert.equal(lifecycle.openInvoices,1,"fully collected invoices and voided invoices must not remain open");
assert.equal(lifecycle.overdueInvoices,1,"overdue receivables should exclude pending reservations and voided invoices");
assert.equal(lifecycle.receivable,600,"open receivables should subtract confirmed collections only");
assert.equal(lifecycle.pendingCollections,150,"pending cash reservations should remain separate");
assert.equal(lifecycle.costsPending,150,"pending project costs should be isolated");
assert.equal(lifecycle.costsUnclassified,50,"legacy project costs without a payment state should remain unclassified");
assert.equal(lifecycle.closedProjectHasOpenTasks,true,"closed projects with unfinished tasks should be visibly flagged");
assert.ok(serviceSource.includes("projectLifecycleSummary(p,tasks,state.serviceInvoices,state.operatingExpenses,state.cashMovements,today())"),"project list should combine task, invoice, collection and cost context");
assert.ok(serviceSource.includes("No puedes reabrir una tarea de un proyecto completado o cancelado"),"task quick actions should guard closed-project reopening");
assert.ok(serviceSource.includes('reopenBlocked=t.status==="Hecha"&&linkedProject&&["Completado","Cancelado"].includes(linkedProject.status)')&&serviceSource.includes('disabled title="Reactiva el proyecto para reabrir esta tarea"'),"the task list should visibly disable reopening while its project is closed");

const economicsStart = serviceSource.indexOf("function projectEconomicsSummary(");
const economicsEnd = serviceSource.indexOf("\nfunction render()", economicsStart);
assert.ok(economicsStart >= 0 && economicsEnd > economicsStart, "project economics helper should be present and independently testable");
assert.ok(serviceSource.includes("<th>Por confirmar</th><th>Saldo abierto</th>"), "service invoice table should separate pending reservations from open receivables");
assert.ok(serviceSource.includes("remaining=Math.max(0,Number(inv.amount||0)-paid)"), "service invoice balance should subtract confirmed payments only");
assert.ok(serviceSource.includes("money(pending)+'</td><td><b>'+money(remaining)"), "service invoice table should show pending reservations and open balance separately");
const economicsContext = {};
vm.createContext(economicsContext);
vm.runInContext(serviceSource.slice(economicsStart, economicsEnd) + "\nthis.projectEconomicsSummary=projectEconomicsSummary;", economicsContext);
const economics = economicsContext.projectEconomicsSummary(
  {id:"P1",value:5000},
  [
    {id:"SI1",projectId:"P1",amount:1000,status:"Emitida"},
    {id:"SI2",projectId:"P1",amount:200,status:"Anulada"},
    {id:"SI3",projectId:"P2",amount:300,status:"Emitida"}
  ],
  [
    {id:"E1",projectId:"P1",amount:350,paymentStatus:"Pagado"},
    {id:"E2",projectId:"P2",amount:99,paymentStatus:"Pagado"},
    {id:"E3",projectId:"P1",amount:150,paymentStatus:"Pendiente"},
    {id:"E4",projectId:"P1",amount:50}
  ],
  [
    {id:"C1",linkedType:"service_invoice",linkedId:"SI1",amount:400,status:"Confirmado"},
    {id:"C2",linkedType:"service_invoice",linkedId:"SI1",amount:150,status:"Pendiente"},
    {id:"C3",linkedType:"service_invoice",linkedId:"SI2",amount:50,status:"Confirmado"},
    {id:"C4",linkedType:"sale",linkedId:"SI1",amount:25,status:"Confirmado"}
  ]
);
assert.equal(economics.expectedValue,5000,"expected project value must remain a separate pipeline figure");
assert.equal(economics.issued,1000,"only non-voided invoices belonging to the project count as billed");
assert.equal(economics.collected,400,"only confirmed service invoice movements count as collected");
assert.equal(economics.pending,150,"pending collections remain reserved and separate");
assert.equal(economics.costs,550,"all direct expenses linked to the project count, regardless of payment status");
assert.equal(economics.costsPaid,350,"only expenses explicitly marked paid count as paid cash costs");
assert.equal(economics.costsPending,150,"pending expenses remain separate from paid costs");
assert.equal(economics.costsUnclassified,50,"legacy or unknown expense statuses remain visible as unclassified");
assert.equal(economics.cashContribution,50,"cash contribution subtracts only paid project costs from confirmed collections");
assert.equal(economics.unpaid,600,"unpaid balance subtracts confirmed collections only");
assert.equal(economics.remainingReceivable,600,"remaining receivable subtracts confirmed collections only; pending reservations remain unpaid until confirmed");
assert.equal(economics.billedContribution,450,"billed contribution subtracts all linked direct costs, not statutory profit");
assert.equal(economics.collectionRate,40,"collection rate uses confirmed cash divided by issued invoices");
assert.equal(economics.contributionRate,45,"contribution rate uses billed contribution divided by issued invoices");
assert.ok(serviceSource.includes("<th>Pagados</th><th>Pendientes</th><th>Sin estado</th>"), "project table should distinguish paid, pending and unclassified costs");
assert.ok(serviceSource.includes("<th>Cobrado − costes pagados</th>"), "project table should expose partial cash contribution separately");
assert.ok(serviceSource.includes("colspan=\"13\""), "project economics empty state should span all thirteen columns");
assert.ok(serviceSource.includes("<th>Margen s/ facturado</th>"), "project economics should expose the contribution ratio separately from cash collection");
assert.ok(serviceSource.includes("data-economics-project="), "project economics rows should provide a project-specific navigation action");
assert.ok(serviceSource.includes("economicsProject.dataset.economicsProject"), "project economics navigation should filter by stable project ID");
console.log("STOCKPULSE project economics tests passed: expected value, issued invoices, confirmed/pending collections, direct costs and remaining receivables.");


const suppressionStart=html.indexOf("function automationTaskSuppressed(");
const suppressionEnd=html.indexOf("\nfunction completeAutomationTask(",suppressionStart);
assert.ok(suppressionStart>=0&&suppressionEnd>suppressionStart,"automation deduplication helper should be independently testable");
const suppressionContext={};vm.createContext(suppressionContext);
vm.runInContext(html.slice(suppressionStart,suppressionEnd)+"\nthis.automationTaskSuppressed=automationTaskSuppressed;",suppressionContext);
const suppress=suppressionContext.automationTaskSuppressed,nowMs=Date.parse("2026-12-12T12:00:00Z"),fingerprint="replenishment:SKU-1";
assert.equal(suppress(fingerprint,[{fingerprint,status:"pending",createdAt:"2026-10-01T00:00:00Z"}],nowMs),true,"old open automation tasks must suppress duplicate creation indefinitely");
assert.equal(suppress(fingerprint,[{fingerprint,status:"drafted",createdAt:"2026-10-01T00:00:00Z"}],nowMs),true,"drafted tasks must remain deduplicated until resolved");
assert.equal(suppress(fingerprint,[{fingerprint,status:"in_progress",createdAt:"2026-10-01T00:00:00Z"}],nowMs),true,"in-progress tasks must remain deduplicated indefinitely");
assert.equal(suppress(fingerprint,[{fingerprint,status:"completed",completedAt:"2026-12-10T12:00:00Z"}],nowMs),true,"recently completed tasks must retain their cooldown");
assert.equal(suppress(fingerprint,[{fingerprint,status:"dismissed",dismissedAt:"2026-12-10T12:00:00Z"}],nowMs),true,"recently dismissed tasks must retain their cooldown");
assert.equal(suppress(fingerprint,[{fingerprint,status:"completed",completedAt:"2026-12-01T00:00:00Z"}],nowMs),false,"old completed tasks may be recreated after the cooldown");
assert.equal(suppress(fingerprint,[{fingerprint,status:"completed",completedAt:"invalid",createdAt:"2026-12-01T00:00:00Z"}],nowMs),false,"invalid closure timestamps must not create an endless cooldown");
assert.equal(suppress(fingerprint+"-other",[{fingerprint,status:"pending"}],nowMs),false,"different entities must not block each other");
const dateStart=html.indexOf("function validAutomationDate("),dateEnd=html.indexOf("\nfunction runAutomationScan(",dateStart);
assert.ok(dateStart>=0&&dateEnd>dateStart,"automation date validator should be independently testable");
const dateContext={};vm.createContext(dateContext);
vm.runInContext(html.slice(dateStart,dateEnd)+"\nthis.validAutomationDate=validAutomationDate;",dateContext);
assert.equal(dateContext.validAutomationDate("2026-12-12"),true,"valid ISO calendar dates should pass");
assert.equal(dateContext.validAutomationDate("2026-02-30"),false,"impossible calendar dates should be rejected");
assert.equal(dateContext.validAutomationDate("12/12/2026"),false,"locale-formatted dates should be rejected");
assert.equal(dateContext.validAutomationDate(""),false,"empty dates should be rejected");
assert.ok(html.includes('id="customAutomationForm"')&&html.includes('id="customAutomationRules"'),"operators should be able to create and manage custom automations");
for(const trigger of ["stock_below","late_purchase","supplier_reliability","overdue_service_task","overdue_invoice"])assert.ok(html.includes('rule.trigger==="'+trigger+'"'),"custom rule engine should evaluate "+trigger);
assert.ok(html.includes('data-custom-auto-toggle=')&&html.includes('data-custom-auto-delete='),"custom automation rules should support pause/resume and deletion");
assert.ok(html.includes('action==="review-draft"')&&html.includes('type:"textarea"'),"drafts should be editable in a review flow rather than silently marked complete");
assert.ok(html.includes('createPurchaseOrder(t.sku,t.id)')&&!html.includes("activeAutomationTaskId"),"purchase approval must bind to the exact task and cancellation must not leave a stale task pointer");
assert.ok(html.includes("duplicados evitados")&&html.includes("suppressed"),"automation run history should disclose deduplicated signals");
console.log("STOCKPULSE automation tests passed: deduplication, cooldown, date validation, custom rules and approval-safe actions.");

assert.ok(html.includes("Object.assign(active,c,{id:active.id,status:active.status")&&html.includes("draftNeedsReview=true"),"active signals should refresh their evidence without losing workflow state and stale drafts must be flagged");
assert.ok(html.includes('if(pending<=0){toast("El pedido ya no tiene unidades pendientes; vuelve a analizar las operaciones.")'),"supplier follow-up drafts must revalidate outstanding quantities");
assert.ok(html.includes("state.customAutomationRules.push(rule)")&&html.includes('rule.enabled=rule.enabled===false'),"custom rules should be persisted and pausable");
assert.ok(html.includes('task.type==="custom_rule"&&task.actionType==="prepare_order"'),"custom replenishment approval must remain linked to its exact source task");
assert.ok(html.includes('draft.status="draft";task.draftNeedsReview=false'),"reviewing an updated draft should clear its stale-data warning");


const automationStart=html.indexOf("const automationRuleCatalog=["),automationEnd=html.indexOf("\nfunction renderAutomationCenter(",automationStart);
assert.ok(automationStart>=0&&automationEnd>automationStart,"local automation engine should be independently executable");
const automationState={
 products:[{id:"P1",sku:"SKU-1",name:"Producto bajo umbral",stock:5,supplier:"Proveedor A"}],
 purchaseOrders:[{id:"PO1",orderRef:"PO-1",supplier:"Proveedor A",sku:"SKU-1",productName:"Producto",quantity:10,acceptedQty:2,expectedDate:yesterday}],
 suppliers:[{id:"S1",name:"Proveedor A",reliability:70,orders:10,late:3}],
 serviceTasks:[{id:"T1",projectId:"PR1",title:"Entrega atrasada",status:"En curso",dueDate:yesterday}],
 serviceEngagements:[{id:"PR1",title:"Proyecto activo",status:"En curso"}],
 serviceInvoices:[{id:"I1",invoiceNumber:"F-001",amount:100,dueDate:yesterday,status:"Emitida",customerName:"Cliente"}],
 cashMovements:[{id:"C1",linkedType:"service_invoice",linkedId:"I1",amount:20,status:"Confirmado"},{id:"C2",linkedType:"service_invoice",linkedId:"I1",amount:30,status:"Pendiente"}],
 automationTasks:[],automationRuns:[],automationDrafts:[],history:[],
 automationSettings:{replenishment:false,lateOrders:false,supplierRisk:false,excessStock:false,dataQuality:false,serviceTasks:false,serviceDeadlines:false,serviceReceivables:false},
 customAutomationRules:[
  {id:"R1",name:"Stock mínimo",trigger:"stock_below",threshold:10,action:"prepare_order",enabled:true},
  {id:"R2",name:"Entrega vencida",trigger:"late_purchase",action:"draft_followup",enabled:true},
  {id:"R3",name:"Riesgo proveedor",trigger:"supplier_reliability",threshold:80,action:"review",enabled:true},
  {id:"R4",name:"Tarea vencida",trigger:"overdue_service_task",action:"review",enabled:true},
  {id:"R5",name:"Factura vencida",trigger:"overdue_invoice",action:"review",enabled:true},
  {id:"R6",name:"Regla pausada",trigger:"stock_below",threshold:100,action:"review",enabled:false}
 ]
};
const automationContext={state:automationState,Date,Math,isoToday:()=>today,orderOutstanding:o=>Math.max(0,Number(o.quantity||0)-Number(o.acceptedQty||0)),calc:()=>({status:"healthy",qty:0,cover:10}),num:(v,d=1)=>Number(v||0).toFixed(d),money:v=>"€"+Number(v||0).toFixed(0),save:()=>{},toast:()=>{}};
vm.createContext(automationContext);
vm.runInContext(html.slice(automationStart,automationEnd)+"\nthis.runAutomationScan=runAutomationScan;",automationContext);
const firstRun=automationContext.runAutomationScan();
assert.equal(firstRun.matched,5,"all five enabled custom triggers should generate one signal each");
assert.equal(firstRun.created,5,"first scan should create five tasks");
assert.equal(firstRun.suppressed,0,"first scan should not suppress new tasks");
const stockTask=automationState.automationTasks.find(x=>x.fingerprint==="custom:R1:P1");
assert.equal(stockTask.actionType,"prepare_order","stock automation should retain its approved purchase action");
const deliveryTask=automationState.automationTasks.find(x=>x.fingerprint==="custom:R2:PO1");
assert.equal(deliveryTask.actionType,"draft_followup","late purchase automation should retain its draft action");
const invoiceTask=automationState.automationTasks.find(x=>x.fingerprint==="custom:R5:I1");
assert.ok(invoiceTask.description.includes("€80"),"invoice automation should subtract confirmed collections but not pending reservations");
const stableStockTaskId=stockTask.id,initialStockDescription=stockTask.description;
automationState.products[0].stock=3;
deliveryTask.status="drafted";
automationState.automationDrafts.push({id:"D1",taskId:deliveryTask.id,subject:"Seguimiento",body:"Borrador original"});
automationState.purchaseOrders[0].acceptedQty=4;
const secondRun=automationContext.runAutomationScan();
assert.equal(secondRun.matched,5,"second scan should still report the five current signals");
assert.equal(secondRun.created,0,"second scan must not create duplicates");
assert.equal(secondRun.suppressed,5,"second scan should report all five suppressed duplicates");
assert.equal(automationState.automationTasks.find(x=>x.fingerprint==="custom:R1:P1").id,stableStockTaskId,"refreshing a signal should preserve its task ID");
assert.notEqual(automationState.automationTasks.find(x=>x.fingerprint==="custom:R1:P1").description,initialStockDescription,"refreshing a signal should update its evidence");
assert.equal(deliveryTask.status,"drafted","refreshing a drafted task must preserve its workflow status");
assert.equal(deliveryTask.draftNeedsReview,true,"a supplier draft must be flagged when the source order changes");
const completedTask=automationState.automationTasks.find(x=>x.fingerprint==="custom:R3:S1");
completedTask.status="completed";completedTask.completedAt=new Date(Date.now()-8*86400000).toISOString();
const thirdRun=automationContext.runAutomationScan();
assert.equal(thirdRun.created,1,"a signal may be recreated after the closed-task cooldown expires");
assert.equal(thirdRun.suppressed,4,"other active signals must remain deduplicated");
assert.equal(automationState.automationTasks.filter(x=>x.fingerprint==="custom:R3:S1").length,2,"recreated signal should preserve the old history and create a new task");
console.log("STOCKPULSE automation engine integration tests passed: five custom triggers, human-approved actions, partial collection logic and repeat-scan deduplication.");
