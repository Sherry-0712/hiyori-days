/** 由 src/data/catalog.json 產生資料庫目錄資料，確保前後端數值一致。執行：npm run gen:seed */
import { writeFileSync } from "node:fs";
import achievements from "../src/data/achievements.json";
import c from "../src/data/catalog.json";

const q = (v: unknown) => `'${(typeof v === "string" ? v : JSON.stringify(v)).replaceAll("'", "''")}'`;
const rows = (r: string[][]) => r.map((x) => `  (${x.join(", ")})`).join(",\n");
writeFileSync("supabase/migrations/0002_catalog.sql", `-- 由 scripts/gen-seed.ts 從 src/data/catalog.json 產生，請改 JSON 後重新產生
insert into public.item_types (id, name, category, price) values
${rows(c.items.map((i) => [q(i.id), q(i.name), q(i.category), "price" in i ? q(i.price) : "null"]))}
on conflict (id) do update set name = excluded.name, category = excluded.category, price = excluded.price;

insert into public.building_types (id, name, unlock_level, default_x, default_y, cost) values
${rows(c.buildings.map((b) => [q(b.id), q(b.name), String(b.level), String(b.x), String(b.y), q(b.cost)]))}
on conflict (id) do update set name = excluded.name, unlock_level = excluded.unlock_level, default_x = excluded.default_x, default_y = excluded.default_y, cost = excluded.cost;

insert into public.crop_definitions (id, name, seed_item_id, grow_hours, yield) values
${rows(c.crops.map((x) => [q(x.id), q(x.name), q(x.seedItem), String(x.growHours), String(x.yield)]))}
on conflict (id) do update set name = excluded.name, grow_hours = excluded.grow_hours, yield = excluded.yield;

insert into public.achievements (id, name, description, rule) values
${rows(achievements.map((a) => [q(a.id), q(a.name), q(a.description), q({ target: a.target })]))}
on conflict (id) do update set name = excluded.name, description = excluded.description, rule = excluded.rule;

create schema if not exists private;
create table if not exists private.difficulty_rewards (difficulty text primary key, exp integer not null, coins integer not null, items jsonb not null);
insert into private.difficulty_rewards (difficulty, exp, coins, items) values
${rows(Object.entries(c.difficulty).map(([k, d]) => [q(k), String(d.exp), String(d.coins), q(d.items)]))}
on conflict (difficulty) do update set exp = excluded.exp, coins = excluded.coins, items = excluded.items;
`);
