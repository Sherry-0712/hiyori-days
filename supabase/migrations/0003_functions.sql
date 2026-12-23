-- 遊戲規則的唯一權威。前端只能呼叫這些函式，不能直接改金幣、EXP、背包。
create schema if not exists private;

create function private.current_user_id() returns uuid
language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception '請先登入' using errcode = '28000'; end if;
  return auth.uid();
end $$;

-- 建立新玩家：檔案、數值、小鎮、初始小屋、花圃
create function private.create_player(p_user uuid, p_timezone text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_town uuid;
begin
  insert into public.user_profiles (user_id, timezone) values (p_user, p_timezone) on conflict do nothing;
  insert into public.player_stats (user_id) values (p_user) on conflict do nothing;
  insert into public.towns (user_id) values (p_user) on conflict (user_id) do nothing;
  select id into v_town from public.towns where user_id = p_user;
  insert into public.town_buildings (user_id, town_id, building_type_id, x, y)
    select p_user, v_town, id, default_x, default_y from public.building_types where id = 'house' on conflict do nothing;
  insert into public.farm_plots (user_id, plot) select p_user, g from generate_series(0, 2) g on conflict do nothing;
end $$;

create function public.ensure_player(p_timezone text default 'Asia/Taipei') returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.current_user_id();
begin
  perform private.create_player(v_user, case when exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then p_timezone else 'Asia/Taipei' end);
end $$;

create function private.add_items(p_user uuid, p_items jsonb, p_factor integer) returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select key, value::integer * p_factor as n from jsonb_each_text(p_items) where key <> 'coins' order by key loop
    if r.n >= 0 then
      insert into public.inventory as i (user_id, item_type_id, quantity) values (p_user, r.key, r.n)
        on conflict (user_id, item_type_id) do update set quantity = i.quantity + excluded.quantity;
    else
      update public.inventory set quantity = quantity + r.n where user_id = p_user and item_type_id = r.key and quantity + r.n >= 0;
      if not found then raise exception '材料還不夠'; end if;
    end if;
  end loop;
end $$;

-- 扣款；回傳要記進交易紀錄的材料（負數）
create function private.pay(p_user uuid, p_cost jsonb, p_factor integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  update public.player_stats set coins = coins - coalesce((p_cost ->> 'coins')::integer, 0) * p_factor
    where user_id = p_user and coins >= coalesce((p_cost ->> 'coins')::integer, 0) * p_factor;
  if not found then raise exception '金幣還不夠'; end if;
  perform private.add_items(p_user, p_cost, -p_factor);
  return coalesce((select jsonb_object_agg(key, -value::integer * p_factor) from jsonb_each_text(p_cost) where key <> 'coins'), '{}');
end $$;

create function private.today(p_user uuid, p_at timestamptz default now()) returns date
language sql stable security definer set search_path = '' as $$
  select (p_at at time zone coalesce((select timezone from public.user_profiles where user_id = p_user), 'Asia/Taipei'))::date;
$$;

-- 完成任務並發獎（單一交易、可安全重送）
create function public.complete_task(p_task_id uuid, p_completed_at timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.current_user_id();
  v_task public.tasks;
  v_stats public.player_stats;
  v_reward private.difficulty_rewards;
  v_at timestamptz;
  v_day date;
  v_exp integer;
  v_tx uuid;
begin
  -- 鎖住玩家列，同一人的發獎與扣款會排隊執行
  select * into v_stats from public.player_stats where user_id = v_user for update;
  if not found then raise exception '玩家資料尚未建立'; end if;
  select * into v_task from public.tasks where id = p_task_id and user_id = v_user for update;
  if not found then raise exception '找不到這個任務'; end if;
  if v_task.status = 'cancelled' then raise exception '已取消的任務不能完成'; end if;

  -- 離線完成的時間只採信「任務建立之後、現在以前」
  v_at := greatest(least(coalesce(p_completed_at, now()), now()), least(v_task.created_at, now()));
  v_day := private.today(v_user, v_at);
  update public.tasks set status = 'done', completed_at = v_at, updated_at = now() where id = p_task_id;
  update public.reservation_details set status = 'completed' where task_id = p_task_id;

  select * into v_reward from private.difficulty_rewards where difficulty = v_task.difficulty;
  v_exp := v_reward.exp;
  if v_task.kind = 'shopping' and (select count(*) > 0 and bool_and(checked) from public.task_items where task_id = p_task_id) then
    v_exp := v_exp + 15;
  end if;
  if v_task.difficulty = 'important' and v_task.bonus then v_exp := v_exp + 15; end if;

  -- 任務獎勵唯一鍵、系列每日唯一索引，任一衝突就不發
  insert into public.reward_transactions (user_id, idempotency_key, kind, label, exp, coins, items, task_id, series_id, reward_day, created_at)
    values (v_user, 'task:' || p_task_id, 'task', v_task.title, v_exp, v_reward.coins, v_reward.items, p_task_id, v_task.series_id, v_day, v_at)
    on conflict do nothing returning id into v_tx;
  if v_tx is null then return jsonb_build_object('rewarded', false); end if;

  perform private.add_items(v_user, v_reward.items, 1);
  v_stats.exp := v_stats.exp + v_exp;
  while v_stats.exp >= 100 + 50 * (v_stats.level - 1) loop
    v_stats.exp := v_stats.exp - (100 + 50 * (v_stats.level - 1));
    v_stats.level := v_stats.level + 1;
    insert into public.reward_transactions (user_id, idempotency_key, kind, label, items, reward_day, created_at)
      values (v_user, 'level:' || v_stats.level, 'level', '升到 Lv.' || v_stats.level, '{"seed": 1}', v_day, v_at) on conflict do nothing;
    if found then perform private.add_items(v_user, '{"seed": 1}', 1); end if;
  end loop;
  update public.player_stats set level = v_stats.level, exp = v_stats.exp, total_exp = total_exp + v_exp, coins = coins + v_reward.coins where user_id = v_user;
  return jsonb_build_object('rewarded', true, 'exp', v_exp, 'coins', v_reward.coins, 'level', v_stats.level);
end $$;

create function public.build_building(p_type text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.current_user_id();
  v_type public.building_types;
  v_level integer;
  v_items jsonb;
begin
  select level into v_level from public.player_stats where user_id = v_user for update;
  select * into v_type from public.building_types where id = p_type;
  if not found then raise exception '找不到這棟建築'; end if;
  if exists (select 1 from public.town_buildings where user_id = v_user and building_type_id = p_type) then return; end if;
  if v_level < v_type.unlock_level then raise exception 'Lv.% 才能蓋%', v_type.unlock_level, v_type.name; end if;
  v_items := private.pay(v_user, v_type.cost, 1);
  insert into public.town_buildings (user_id, town_id, building_type_id, x, y)
    select v_user, id, p_type, v_type.default_x, v_type.default_y from public.towns where user_id = v_user;
  if p_type = 'garden' then
    insert into public.farm_plots (user_id, plot) select v_user, g from generate_series(3, 5) g on conflict do nothing;
  end if;
  insert into public.reward_transactions (user_id, idempotency_key, kind, label, coins, items, reward_day)
    values (v_user, 'build:' || p_type, 'build', '蓋好' || v_type.name, -coalesce((v_type.cost ->> 'coins')::integer, 0), v_items, private.today(v_user));
end $$;

create function public.purchase_item(p_item text, p_quantity integer, p_key text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.current_user_id();
  v_type public.item_types;
  v_items jsonb;
begin
  if p_quantity is null or p_quantity not between 1 and 99 then raise exception '數量不正確'; end if;
  if p_key is null or p_key !~ '^purchase:' then raise exception '購買識別碼不正確'; end if;
  perform 1 from public.player_stats where user_id = v_user for update;
  if exists (select 1 from public.reward_transactions where user_id = v_user and idempotency_key = p_key) then return; end if;
  select * into v_type from public.item_types where id = p_item and price is not null;
  if not found then raise exception '這個東西沒有在賣'; end if;
  v_items := private.pay(v_user, v_type.price, p_quantity);
  perform private.add_items(v_user, jsonb_build_object(p_item, p_quantity), 1);
  insert into public.reward_transactions (user_id, idempotency_key, kind, label, coins, items, reward_day)
    values (v_user, p_key, 'purchase', '買了' || v_type.name, -coalesce((v_type.price ->> 'coins')::integer, 0) * p_quantity,
      v_items || jsonb_build_object(p_item, p_quantity), private.today(v_user));
end $$;

create function public.place_decoration(p_id uuid, p_item text, p_slot text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.current_user_id();
begin
  perform 1 from public.player_stats where user_id = v_user for update;
  if exists (select 1 from public.town_decorations where id = p_id and user_id = v_user) then return; end if;
  if not exists (select 1 from public.item_types where id = p_item and category <> 'material') then raise exception '這個東西不能擺放'; end if;
  if exists (select 1 from public.town_decorations where user_id = v_user and slot = p_slot) then raise exception '這個位置已經有東西了'; end if;
  perform private.add_items(v_user, jsonb_build_object(p_item, 1), -1);
  insert into public.town_decorations (id, user_id, item_type_id, slot) values (p_id, v_user, p_item, p_slot);
end $$;

create function public.remove_decoration(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.current_user_id(); v_item text;
begin
  perform 1 from public.player_stats where user_id = v_user for update;
  delete from public.town_decorations where id = p_id and user_id = v_user returning item_type_id into v_item;
  if v_item is not null then perform private.add_items(v_user, jsonb_build_object(v_item, 1), 1); end if;
end $$;

create function public.plant_seed(p_id uuid, p_plot integer, p_crop text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.current_user_id(); v_crop public.crop_definitions;
begin
  perform 1 from public.player_stats where user_id = v_user for update;
  if exists (select 1 from public.farm_plants where id = p_id and user_id = v_user) then return; end if;
  select * into v_crop from public.crop_definitions where id = p_crop;
  if not found then raise exception '找不到這種花'; end if;
  if not exists (select 1 from public.farm_plots where user_id = v_user and plot = p_plot) then raise exception '這塊花圃還沒開放'; end if;
  if exists (select 1 from public.farm_plants where user_id = v_user and plot = p_plot and harvested_at is null) then raise exception '這塊花圃已經種了花'; end if;
  perform private.add_items(v_user, jsonb_build_object(v_crop.seed_item_id, 1), -1);
  insert into public.farm_plants (id, user_id, plot, crop_id, mature_at) values (p_id, v_user, p_plot, p_crop, now() + make_interval(hours => v_crop.grow_hours));
  insert into public.reward_transactions (user_id, idempotency_key, kind, label, items, reward_day)
    values (v_user, 'plant:' || p_id, 'plant', '種下' || v_crop.name, jsonb_build_object(v_crop.seed_item_id, -1), private.today(v_user));
end $$;

create function public.harvest_plant(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.current_user_id(); v_plant public.farm_plants; v_crop public.crop_definitions;
begin
  perform 1 from public.player_stats where user_id = v_user for update;
  select * into v_plant from public.farm_plants where id = p_id and user_id = v_user;
  if not found then raise exception '找不到這株花'; end if;
  if v_plant.harvested_at is not null then return; end if;
  if v_plant.mature_at > now() then raise exception '還沒開花，再等一下'; end if;
  select * into v_crop from public.crop_definitions where id = v_plant.crop_id;
  update public.farm_plants set harvested_at = now() where id = p_id;
  perform private.add_items(v_user, jsonb_build_object('flower', v_crop.yield), 1);
  insert into public.reward_transactions (user_id, idempotency_key, kind, label, items, reward_day)
    values (v_user, 'harvest:' || p_id, 'harvest', '收成' || v_crop.name, jsonb_build_object('flower', v_crop.yield), private.today(v_user));
end $$;

-- 一次換掉某行程的同行者。用呼叫者自己的權限執行，由 RLS 把關
create function public.set_event_participants(p_event_id uuid, p_person_ids uuid[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.event_participants where event_id = p_event_id and person_id <> all (p_person_ids);
  insert into public.event_participants (event_id, person_id, user_id)
    select p_event_id, p, auth.uid() from unnest(p_person_ids) p on conflict do nothing;
end $$;
