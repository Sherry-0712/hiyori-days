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
  ('cat', '三花貓', 'collectible', '{"coins":60}')
on conflict (id) do update set name = excluded.name, category = excluded.category, price = excluded.price;

insert into public.building_types (id, name, unlock_level, default_x, default_y, cost) values
  ('house', '初始小屋', 1, 24.5, 50, '{}'),
  ('store', '雜貨店', 2, 77.5, 52, '{"coins":40,"wood":6,"stone":4}'),
  ('garden', '花園小屋', 3, 22, 75.5, '{"coins":60,"wood":8,"stone":6}'),
  ('cafe', '咖啡廳', 5, 80, 69.5, '{"coins":150,"wood":20,"stone":14}'),
  ('library', '圖書館', 7, 50, 36.5, '{"coins":240,"wood":30,"stone":24}'),
  ('plaza', '廣場', 10, 55, 83, '{"coins":360,"wood":40,"stone":40}')
on conflict (id) do update set name = excluded.name, unlock_level = excluded.unlock_level, default_x = excluded.default_x, default_y = excluded.default_y, cost = excluded.cost;

insert into public.crop_definitions (id, name, seed_item_id, grow_hours, yield) values
  ('daisy', '小雛菊', 'seed', 24, 2)
on conflict (id) do update set name = excluded.name, grow_hours = excluded.grow_hours, yield = excluded.yield;

create schema if not exists private;
create table if not exists private.difficulty_rewards (difficulty text primary key, exp integer not null, coins integer not null, items jsonb not null);
insert into private.difficulty_rewards (difficulty, exp, coins, items) values
  ('easy', 5, 3, '{"wood":1}'),
  ('normal', 10, 5, '{"wood":1,"stone":1}'),
  ('complex', 20, 10, '{"wood":2,"stone":2}'),
  ('important', 30, 15, '{"wood":3,"stone":2}')
on conflict (difficulty) do update set exp = excluded.exp, coins = excluded.coins, items = excluded.items;
