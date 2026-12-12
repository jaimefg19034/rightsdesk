create or replace function public.role_can_hold_permission(_role public.organization_role,_permission text)
returns boolean
language sql immutable
set search_path = pg_catalog, public
as $$
  select case _permission
    when 'inventory.read' then true
    when 'inventory.manage' then _role in ('owner','admin','manager','operator')
    when 'inventory.admin' then _role in ('owner','admin','manager')
    when 'purchasing.read' then true
    when 'purchasing.create' then _role in ('owner','admin','manager','operator')
    when 'purchasing.manage' then _role in ('owner','admin','manager')
    when 'purchasing.receive' then _role in ('owner','admin','manager','operator')
    when 'purchasing.approve' then _role in ('owner','admin','manager')
    when 'purchasing.admin' then _role in ('owner','admin')
    when 'automation.read' then true
    when 'automation.run' then _role in ('owner','admin','manager','operator')
    when 'automation.approve' then _role in ('owner','admin','manager')
    when 'automation.manage' then _role in ('owner','admin','manager')
    when 'automation.audit' then _role in ('owner','admin','manager')
    when 'analytics.read' then _role in ('owner','admin','manager','operator','viewer')
    when 'analytics.manage' then _role in ('owner','admin','manager','operator')
    when 'workspace.read' then true
    when 'workspace.write' then _role in ('owner','admin','manager','operator')
    when 'activity.read' then true
    when 'activity.write' then true
    when 'team.read' then true
    when 'team.manage' then _role in ('owner','admin')
    when 'settings.manage' then _role in ('owner','admin')
    when 'billing.read' then _role in ('owner','admin')
    when 'billing.manage' then _role = 'owner'
    when 'integrations.manage' then _role in ('owner','admin')
    else false
  end;
$$;

create or replace function public.role_default_permission(_role public.organization_role,_permission text)
returns boolean
language sql immutable
set search_path = pg_catalog, public
as $$
  select case
    when _role = 'owner' then true
    when _role = 'admin' then _permission <> 'billing.manage'
    when _role = 'manager' then _permission in (
      'inventory.read','inventory.manage',
      'purchasing.read','purchasing.create','purchasing.manage','purchasing.receive','purchasing.approve',
      'automation.read','automation.run','automation.approve','automation.manage','automation.audit',
      'analytics.read','analytics.manage','workspace.read','workspace.write','activity.read','activity.write','team.read'
    )
    when _role = 'operator' then _permission in (
      'inventory.read','inventory.manage',
      'purchasing.read','purchasing.create','purchasing.receive',
      'automation.read','automation.run','analytics.read','analytics.manage',
      'workspace.read','workspace.write','activity.read','activity.write','team.read'
    )
    when _role = 'viewer' then _permission in (
      'inventory.read','purchasing.read','automation.read','analytics.read',
      'workspace.read','activity.read','team.read'
    )
    else false
  end;
$$;
