-- Cover foreign-key lookup paths used by joins, cascades and organization-scoped queries.
create index if not exists activity_events_actor_id_idx
  on public.activity_events(actor_id);
create index if not exists automation_action_executions_actor_id_idx
  on public.automation_action_executions(actor_id);
create index if not exists automation_execution_reconciliations_actor_id_idx
  on public.automation_execution_reconciliations(actor_id);
create index if not exists automation_runs_org_rule_idx
  on public.automation_runs(organization_id,rule_id);
create index if not exists automation_task_decisions_actor_id_idx
  on public.automation_task_decisions(actor_id);
create index if not exists automation_tasks_assigned_to_idx
  on public.automation_tasks(assigned_to);
create index if not exists automation_tasks_org_run_idx
  on public.automation_tasks(organization_id,run_id);
create index if not exists products_org_supplier_idx
  on public.products(organization_id,supplier_id);
create index if not exists purchase_order_lines_org_product_idx
  on public.purchase_order_lines(organization_id,product_id);
create index if not exists purchase_order_lines_org_order_idx
  on public.purchase_order_lines(organization_id,purchase_order_id);
create index if not exists purchase_order_receipts_created_by_idx
  on public.purchase_order_receipts(created_by);
create index if not exists purchase_order_receipts_org_line_idx
  on public.purchase_order_receipts(organization_id,purchase_order_line_id);
create index if not exists purchase_orders_approved_by_idx
  on public.purchase_orders(approved_by);
create index if not exists purchase_orders_created_by_idx
  on public.purchase_orders(created_by);
create index if not exists purchase_orders_org_supplier_idx
  on public.purchase_orders(organization_id,supplier_id);
create index if not exists purchase_orders_org_warehouse_idx
  on public.purchase_orders(organization_id,warehouse_id);
create index if not exists sales_history_org_warehouse_idx
  on public.sales_history(organization_id,warehouse_id);
create index if not exists stock_movements_created_by_idx
  on public.stock_movements(created_by);
create index if not exists stock_movements_org_warehouse_idx
  on public.stock_movements(organization_id,warehouse_id);
create index if not exists workspace_snapshots_updated_by_idx
  on public.workspace_snapshots(updated_by);
