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
