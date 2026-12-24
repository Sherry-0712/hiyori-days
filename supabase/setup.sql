-- 日和町：所有 migration 合併版
-- 日和町 Hiyori Days：資料表、索引、外鍵
-- 每張使用者資料表都有 user_id；跨表外鍵一律帶上 user_id，資料庫層面就擋掉引用別人的資料。

create table public.user_profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  companion_name text not null default '' check (char_length(companion_name) <= 12),
  timezone text not null default 'Asia/Taipei' check (char_length(timezone) <= 64),
  created_at timestamptz not null default now()
);

-- ── 生活管理 ─────────────────────────────
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('todo', 'shopping', 'reservation')),
  title text not null check (char_length(title) between 1 and 120),
  due_date date,
  due_time time,
  category text not null default '其他',
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  difficulty text not null default 'normal' check (difficulty in ('easy', 'normal', 'complex', 'important')),
  bonus boolean not null default false,
  note text not null default '' check (char_length(note) <= 2000),
  status text not null default 'open' check (status in ('open', 'done', 'cancelled')),
  completed_at timestamptz,
  postpone_count integer not null default 0 check (postpone_count >= 0),
  remind_minutes integer check (remind_minutes between 0 and 43200),
  repeat text not null default 'none' check (repeat in ('none', 'daily', 'weekly', 'monthly', 'yearly')),
  repeat_until date,
  series_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  check (due_time is null or due_date is not null),
  check (repeat = 'none' or (due_date is not null and series_id is not null))
);
create index tasks_user_due on public.tasks (user_id, status, due_date);
create index tasks_user_series on public.tasks (user_id, series_id) where series_id is not null;

create table public.task_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id uuid not null,
  name text not null check (char_length(name) between 1 and 120),
  quantity text not null default '1' check (char_length(quantity) <= 20),
  note text not null default '' check (char_length(note) <= 500),
  checked boolean not null default false,
  sort_order integer not null default 0,
  foreign key (task_id, user_id) references public.tasks (id, user_id) on delete cascade
);
create index task_items_task on public.task_items (task_id);
create index task_items_user on public.task_items (user_id);

-- 店家名稱、日期、時間、備註在 tasks；這裡只放預約專屬欄位
create table public.reservation_details (
  task_id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  address text not null default '' check (char_length(address) <= 200),
  phone text not null default '' check (char_length(phone) <= 40),
  party_size integer check (party_size between 1 and 999),
  status text not null default 'to_book' check (status in ('to_book', 'booked', 'cancelled', 'completed')),
  foreign key (task_id, user_id) references public.tasks (id, user_id) on delete cascade
);
create index reservation_details_user on public.reservation_details (user_id);

-- 行程與待辦分開建模：行程沒有完成狀態
create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  start_date date not null,
  end_date date not null,
  start_time time,
  end_time time,
  all_day boolean not null default true,
  location text not null default '' check (char_length(location) <= 200),
  category text not null default '活動',
  note text not null default '' check (char_length(note) <= 2000),
  bring_items text not null default '' check (char_length(bring_items) <= 500),
  remind_minutes integer check (remind_minutes between 0 and 43200),
  repeat text not null default 'none' check (repeat in ('none', 'daily', 'weekly', 'monthly', 'yearly')),
  repeat_until date,
  excluded_dates date[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  check (end_date >= start_date),
  check (all_day or start_time is not null),
  check (start_date <> end_date or start_time is null or end_time is null or end_time >= start_time)
);
create index calendar_events_user_dates on public.calendar_events (user_id, start_date, end_date);

create table public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  nickname text not null default '' check (char_length(nickname) <= 40),
  note text not null default '' check (char_length(note) <= 1000),
  avatar text check (char_length(avatar) <= 80000),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index people_user on public.people (user_id);

create table public.event_participants (
  event_id uuid not null,
  person_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  primary key (event_id, person_id),
  foreign key (event_id, user_id) references public.calendar_events (id, user_id) on delete cascade,
  foreign key (person_id, user_id) references public.people (id, user_id) on delete cascade
);
create index event_participants_person on public.event_participants (person_id);
create index event_participants_user on public.event_participants (user_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dedupe_key text not null,
  title text not null,
  body text not null default '',
  source_type text not null check (source_type in ('task', 'event')),
  source_id uuid not null,
  fire_at timestamptz not null,
  read_at timestamptz
);
create index notifications_user on public.notifications (user_id, fire_at desc);

-- ── 遊戲目錄（全站共用、唯讀） ───────────
create table public.building_types (
  id text primary key,
  name text not null,
  unlock_level integer not null check (unlock_level >= 1),
  default_x numeric(5, 2) not null,
  default_y numeric(5, 2) not null,
  cost jsonb not null default '{}'
);
create table public.item_types (
  id text primary key,
  name text not null,
  category text not null check (category in ('material', 'furniture', 'decor', 'collectible')),
  price jsonb
);
create table public.crop_definitions (
  id text primary key,
  name text not null,
  seed_item_id text not null references public.item_types (id),
  grow_hours integer not null check (grow_hours > 0),
  yield integer not null check (yield > 0)
);
create table public.achievements (
  id text primary key,
  name text not null,
  description text not null default '',
  rule jsonb not null default '{}'
);

-- ── 遊戲狀態（只能由資料庫函式寫入） ─────
create table public.player_stats (
  user_id uuid primary key references auth.users (id) on delete cascade,
  level integer not null default 1 check (level >= 1),
  exp integer not null default 0 check (exp >= 0),
  total_exp integer not null default 0 check (total_exp >= 0),
  coins integer not null default 0 check (coins >= 0)
);
create table public.towns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null default '日和町',
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create table public.town_buildings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  town_id uuid not null,
  building_type_id text not null references public.building_types (id),
  x numeric(5, 2) not null check (x between 0 and 100),
  y numeric(5, 2) not null check (y between 0 and 100),
  built_at timestamptz not null default now(),
  unique (user_id, building_type_id),
  foreign key (town_id, user_id) references public.towns (id, user_id) on delete cascade
);
create index town_buildings_town on public.town_buildings (town_id);
create table public.town_decorations (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  item_type_id text not null references public.item_types (id),
  slot text not null check (slot ~ '^s([1-9]|1[0-2])$'),
  placed_at timestamptz not null default now(),
  unique (user_id, slot)
);
create table public.inventory (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_type_id text not null references public.item_types (id),
  quantity integer not null default 0 check (quantity >= 0),
  primary key (user_id, item_type_id)
);
create table public.reward_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  idempotency_key text not null check (char_length(idempotency_key) <= 100),
  kind text not null check (kind in ('task', 'level', 'build', 'purchase', 'plant', 'harvest')),
  label text not null default '',
  exp integer not null default 0,
  coins integer not null default 0,
  items jsonb not null default '{}',
  -- 刻意不設外鍵：任務刪除後紀錄仍可追溯
  task_id uuid,
  series_id uuid,
  reward_day date not null,
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index reward_transactions_user on public.reward_transactions (user_id, created_at desc);
-- 同一系列的重複任務，一天最多一次獎勵
create unique index reward_transactions_series_day on public.reward_transactions (user_id, series_id, reward_day)
  where kind = 'task' and series_id is not null;

create table public.farm_plots (
  user_id uuid not null references auth.users (id) on delete cascade,
  plot integer not null check (plot between 0 and 5),
  primary key (user_id, plot)
);
create table public.farm_plants (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  plot integer not null,
  crop_id text not null references public.crop_definitions (id),
  planted_at timestamptz not null default now(),
  mature_at timestamptz not null,
  harvested_at timestamptz,
  foreign key (user_id, plot) references public.farm_plots (user_id, plot)
);
create unique index farm_plants_one_per_plot on public.farm_plants (user_id, plot) where harvested_at is null;

-- ── 預留給 Phase 3 ───────────────────────
create table public.user_achievements (
  user_id uuid not null references auth.users (id) on delete cascade,
  achievement_id text not null references public.achievements (id),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);
create table public.daily_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  review_date date not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, review_date)
);
create table public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week_start date not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, week_start)
);
-- 美術資產目前以 src/data/assets.json 管理，日後要搬進資料庫時用這張表
create table public.asset_definitions (
  id text primary key,
  name text not null,
  category text not null,
  usage text not null default '',
  prompt text not null default '',
  size text not null default '',
  path text not null,
  status text not null default 'todo' check (status in ('todo', 'generating', 'generated', 'imported', 'integrated'))
);
-- 由 scripts/gen-seed.ts 從 src/data/catalog.json 產生，請改 JSON 後重新產生
insert into public.item_types (id, name, category, price) values
  ('wood', '木材', 'material', null),
  ('stone', '石頭', 'material', null),
  ('seed', '種子', 'material', '{"coins":5}'),
  ('flower', '花朵', 'material', null),
  ('flower-patch', '野花叢', 'decor', '{"coins":5}'),
  ('mailbox', '紅頂信箱', 'decor', '{"coins":12}'),
  ('bench', '木長椅', 'furniture', '{"coins":15}'),
  ('lantern', '暖光路燈', 'decor', '{"coins":20}'),
  ('garden-table', '庭園桌椅', 'furniture', '{"coins":35}'),
  ('well', '小水井', 'decor', '{"coins":45}'),
  ('flower-arch', '花拱門', 'decor', '{"coins":10,"flower":4}'),
  ('cat', '三花貓', 'collectible', '{"coins":60}'),
  ('rabbit', '圍巾兔子', 'collectible', '{"coins":40,"flower":4}'),
  ('animals', '小鳥和松鼠', 'collectible', '{"coins":50,"flower":6}')
on conflict (id) do update set name = excluded.name, category = excluded.category, price = excluded.price;

insert into public.building_types (id, name, unlock_level, default_x, default_y, cost) values
  ('house', '初始小屋', 1, 24.5, 50, '{}'),
  ('store', '雜貨店', 2, 77.5, 52, '{"coins":40,"wood":6,"stone":4}'),
  ('garden', '花園小屋', 3, 22, 75.5, '{"coins":60,"wood":8,"stone":6}'),
  ('cafe', '咖啡廳', 5, 80, 69.5, '{"coins":150,"wood":20,"stone":14}'),
  ('library', '圖書館', 7, 50, 36.5, '{"coins":240,"wood":30,"stone":24}'),
  ('plaza', '廣場', 10, 55, 83, '{"coins":360,"wood":40,"stone":40}'),
  ('flower-shop', '花店', 12, 77, 32.5, '{"coins":420,"wood":44,"stone":36,"flower":12}')
on conflict (id) do update set name = excluded.name, unlock_level = excluded.unlock_level, default_x = excluded.default_x, default_y = excluded.default_y, cost = excluded.cost;

insert into public.crop_definitions (id, name, seed_item_id, grow_hours, yield) values
  ('daisy', '小雛菊', 'seed', 24, 2)
on conflict (id) do update set name = excluded.name, grow_hours = excluded.grow_hours, yield = excluded.yield;

insert into public.achievements (id, name, description, rule) values
  ('first-task', '第一件小事', '完成第一件任務', '{"target":1}'),
  ('tasks-10', '慢慢上手', '完成 10 件任務', '{"target":10}'),
  ('tasks-50', '可靠的人', '完成 50 件任務', '{"target":50}'),
  ('tasks-100', '日子的匠人', '完成 100 件任務', '{"target":100}'),
  ('shopping', '一樣不漏', '把一張採買清單買齊', '{"target":1}'),
  ('reservation', '準時赴約', '完成一次預約', '{"target":1}'),
  ('late-is-fine', '晚一點也沒關係', '延期過的任務，後來完成了', '{"target":1}'),
  ('together', '一起的時光', '和別人赴了 3 次約', '{"target":3}'),
  ('first-build', '小鎮動工', '蓋好第一棟新建築', '{"target":1}'),
  ('all-build', '完整的小鎮', '七棟建築都蓋好了', '{"target":7}'),
  ('level-5', '小鎮長大了', '升到 Lv.5', '{"target":5}'),
  ('level-10', '熱鬧的廣場', '升到 Lv.10', '{"target":10}'),
  ('first-decor', '佈置的開始', '在小鎮擺上第一件東西', '{"target":1}'),
  ('all-decor', '每個角落', '12 個位置都擺滿了', '{"target":12}'),
  ('first-harvest', '開花了', '第一次收成花朵', '{"target":1}'),
  ('harvest-10', '綠手指', '收成 10 次', '{"target":10}'),
  ('cat', '貓選的家', '三花貓住進小鎮', '{"target":1}'),
  ('favors', '好鄰居', '幫居民 5 次小忙', '{"target":5}'),
  ('letters-7', '郵差的朋友', '看過 7 封信', '{"target":7}'),
  ('weekly-1', '寫下來的一週', '寫了第一篇每週回顧', '{"target":1}'),
  ('weekly-8', '日子的書', '寫了 8 篇每週回顧', '{"target":8}')
on conflict (id) do update set name = excluded.name, description = excluded.description, rule = excluded.rule;

create schema if not exists private;
create table if not exists private.difficulty_rewards (difficulty text primary key, exp integer not null, coins integer not null, items jsonb not null);
insert into private.difficulty_rewards (difficulty, exp, coins, items) values
  ('easy', 5, 3, '{"wood":1}'),
  ('normal', 10, 5, '{"wood":1,"stone":1}'),
  ('complex', 20, 10, '{"wood":2,"stone":2}'),
  ('important', 30, 15, '{"wood":3,"stone":2}')
on conflict (difficulty) do update set exp = excluded.exp, coins = excluded.coins, items = excluded.items;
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
-- 每日信件；成就改由本人寫入（徽章沒有金幣或 EXP，不影響遊戲貨幣）
create table public.daily_letters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  letter_date date not null,
  paragraphs text[] not null default '{}',
  read_at timestamptz not null default now(),
  unique (user_id, letter_date)
);
alter table public.daily_letters enable row level security;
revoke all on public.daily_letters from anon, authenticated;
grant select, insert, update, delete on public.daily_letters to authenticated;
create policy "own rows" on public.daily_letters for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant insert, update on public.user_achievements to authenticated;
create policy "add own rows" on public.user_achievements for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own rows" on public.user_achievements for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
