-- Re-apply hardened search_path after replacing legacy SECURITY DEFINER RPC bodies.
alter function public.apply_stock_movement(uuid,uuid,uuid,text,numeric,text,text,text)
  set search_path = pg_catalog, public, auth, pg_temp;
alter function public.approve_purchase_order(uuid,uuid)
  set search_path = pg_catalog, public, auth, pg_temp;
alter function public.claim_automation_action_execution(uuid,uuid,uuid,text,text,text)
  set search_path = pg_catalog, public, auth, pg_temp;
alter function public.decide_automation_task(uuid,uuid,text,text)
  set search_path = pg_catalog, public, auth, pg_temp;
alter function public.receive_purchase_order_line(uuid,uuid,numeric,numeric,text,text)
  set search_path = pg_catalog, public, auth, pg_temp;
alter function public.set_organization_member_role(uuid,uuid,public.organization_role)
  set search_path = pg_catalog, public, auth, pg_temp;
