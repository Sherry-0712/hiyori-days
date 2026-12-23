-- 權限：先全部收回，再只開放需要的。

do $$
declare t text;
begin
  -- 生活資料：本人可讀寫
  foreach t in array array['user_profiles', 'tasks', 'task_items', 'reservation_details', 'calendar_events', 'people', 'event_participants', 'notifications', 'daily_reviews', 'weekly_reviews'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "own rows" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;
  -- 遊戲狀態：本人只能讀，寫入一律走函式
  foreach t in array array['player_stats', 'towns', 'town_buildings', 'town_decorations', 'inventory', 'reward_transactions', 'farm_plots', 'farm_plants', 'user_achievements'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "read own rows" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
  -- 目錄：登入後可讀
  foreach t in array array['building_types', 'item_types', 'crop_definitions', 'achievements', 'asset_definitions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "read catalog" on public.%I for select to authenticated using (true)', t);
  end loop;
end $$;

revoke all on schema private from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated;

revoke execute on function
  public.ensure_player(text), public.complete_task(uuid, timestamptz), public.build_building(text), public.purchase_item(text, integer, text),
  public.place_decoration(uuid, text, text), public.remove_decoration(uuid), public.plant_seed(uuid, integer, text), public.harvest_plant(uuid),
  public.set_event_participants(uuid, uuid[])
from public, anon;
grant execute on function
  public.ensure_player(text), public.complete_task(uuid, timestamptz), public.build_building(text), public.purchase_item(text, integer, text),
  public.place_decoration(uuid, text, text), public.remove_decoration(uuid), public.plant_seed(uuid, integer, text), public.harvest_plant(uuid),
  public.set_event_participants(uuid, uuid[])
to authenticated;
