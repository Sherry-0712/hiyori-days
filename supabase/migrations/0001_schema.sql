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
