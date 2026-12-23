\set ON_ERROR_STOP on
create function pg_temp.fails(q text) returns boolean language plpgsql as $$ begin execute q; return false; exception when others then return true; end $$;
create function pg_temp.ok(c boolean, name text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL: %', name; end if; raise notice 'ok  %', name; end $$;
\set A '''00000000-0000-0000-0000-00000000000a'''
\set B '''00000000-0000-0000-0000-00000000000b'''
set role anon;
select pg_temp.ok(pg_temp.fails('select * from public.tasks'), '未登入讀不到任務');
select pg_temp.ok(pg_temp.fails('select public.ensure_player()'), '未登入不能呼叫函式');
set role authenticated;
select set_config('request.jwt.sub', :B, false); select public.ensure_player();
select set_config('request.jwt.sub', :A, false); select public.ensure_player(); select public.ensure_player();
select pg_temp.ok((select count(*) from public.player_stats) = 1 and (select count(*) from public.town_buildings) = 1, '新玩家建立一次，只看得到自己');

insert into public.tasks (id, kind, title, difficulty, due_date) values
  ('10000000-0000-0000-0000-000000000001', 'todo', '洗衣服', 'normal', '2026-12-23'), ('10000000-0000-0000-0000-000000000002', 'shopping', '採買', 'easy', null),
  ('10000000-0000-0000-0000-000000000003', 'todo', '取消的', 'normal', null);
insert into public.tasks (id, kind, title, difficulty, bonus) values ('10000000-0000-0000-0000-000000000004', 'todo', '重要', 'important', true);
update public.tasks set status = 'cancelled' where title = '取消的';
insert into public.task_items (task_id, name, checked) values ('10000000-0000-0000-0000-000000000002', '牛奶', true), ('10000000-0000-0000-0000-000000000002', '蛋', true);

select pg_temp.ok((public.complete_task('10000000-0000-0000-0000-000000000001') ->> 'exp')::int = 10, '普通任務 +10 EXP');
select pg_temp.ok((public.complete_task('10000000-0000-0000-0000-000000000001') ->> 'rewarded')::boolean = false, '重送不重複發獎');
update public.tasks set status = 'open' where title = '洗衣服';
select pg_temp.ok((public.complete_task('10000000-0000-0000-0000-000000000001') ->> 'rewarded')::boolean = false, '重新打開再完成也不發獎');
delete from public.tasks where title = '洗衣服';
insert into public.tasks (id, kind, title) values ('10000000-0000-0000-0000-000000000001', 'todo', '刪掉重建');
select pg_temp.ok((public.complete_task('10000000-0000-0000-0000-000000000001') ->> 'rewarded')::boolean = false, '刪除後復原也不發獎');
select pg_temp.ok((public.complete_task('10000000-0000-0000-0000-000000000002') ->> 'exp')::int = 20, '採買買齊 +15 EXP');
select pg_temp.ok((public.complete_task('10000000-0000-0000-0000-000000000004') ->> 'exp')::int = 45, '重要任務加成 +15 EXP');
select pg_temp.ok(pg_temp.fails($$select public.complete_task('10000000-0000-0000-0000-000000000003')$$), '取消的任務不能領獎');
select pg_temp.ok((select (coins, exp, level) = (23, 75, 1) from public.player_stats), '金幣與 EXP 累計正確');

insert into public.tasks (id, kind, title, repeat, due_date, series_id) values
  ('10000000-0000-0000-0000-000000000005', 'todo', '澆花', 'daily', '2026-12-23', '20000000-0000-0000-0000-000000000001'), ('10000000-0000-0000-0000-000000000006', 'todo', '澆花', 'daily', '2026-12-24', '20000000-0000-0000-0000-000000000001');
select pg_temp.ok((public.complete_task('10000000-0000-0000-0000-000000000005') ->> 'rewarded')::boolean, '重複任務第一次有獎勵');
select pg_temp.ok((public.complete_task('10000000-0000-0000-0000-000000000006') ->> 'rewarded')::boolean = false, '同系列同一天只發一次');

select pg_temp.ok(pg_temp.fails('update public.player_stats set coins = 9999'), '不能直接改金幣');
select pg_temp.ok(pg_temp.fails('insert into public.inventory select auth.uid(), ''cat'', 1'), '不能直接改背包');
select pg_temp.ok(pg_temp.fails('delete from public.reward_transactions'), '不能刪獎勵紀錄');
select pg_temp.ok(pg_temp.fails('select private.add_items(auth.uid(), ''{"cat":1}'', 1)'), '不能呼叫內部函式');

select public.purchase_item('flower-patch', 1, 'purchase:1'); select public.purchase_item('flower-patch', 1, 'purchase:1');
select pg_temp.ok((select coins = 23 from public.player_stats) and (select quantity = 1 from public.inventory where item_type_id = 'flower-patch'), '連點購買只扣一次');
select pg_temp.ok(pg_temp.fails($$select public.purchase_item('cat', 1, 'purchase:2')$$), '金幣不足不能買');
select pg_temp.ok(pg_temp.fails($$select public.purchase_item('seed', -5, 'purchase:3')$$), '負數數量被擋下');
select public.place_decoration('30000000-0000-0000-0000-000000000001', 'flower-patch', 's1');
select pg_temp.ok(pg_temp.fails($$select public.place_decoration('30000000-0000-0000-0000-000000000002', 'flower-patch', 's2')$$), '沒有庫存不能擺');
select pg_temp.ok(pg_temp.fails($$select public.build_building('store')$$), '等級不足不能蓋');

insert into public.people (id, name) values ('40000000-0000-0000-0000-000000000001', '媽媽'), ('40000000-0000-0000-0000-000000000002', '堯家');
insert into public.calendar_events (id, title, start_date, end_date) values ('50000000-0000-0000-0000-000000000001', '婚紗', '2027-01-10', '2027-01-11');
select public.set_event_participants('50000000-0000-0000-0000-000000000001', array['40000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002']::uuid[]);
select public.set_event_participants('50000000-0000-0000-0000-000000000001', array['40000000-0000-0000-0000-000000000002']::uuid[]);
select pg_temp.ok((select count(*) from public.event_participants) = 1, '同行者多對多可替換');
select pg_temp.ok(pg_temp.fails($$insert into public.calendar_events (title, start_date, end_date) values ('x', '2027-01-11', '2027-01-10')$$), '結束早於開始被擋下');

-- 換成 B
select set_config('request.jwt.sub', :B, false);
select pg_temp.ok((select count(*) from public.tasks) + (select count(*) from public.people) + (select count(*) from public.calendar_events) + (select count(*) from public.reward_transactions) = 0, 'B 看不到 A 的資料');
update public.calendar_events set title = '駭入'; delete from public.tasks;
select pg_temp.ok(pg_temp.fails($$select public.complete_task('10000000-0000-0000-0000-000000000004')$$), 'B 不能完成 A 的任務');
select pg_temp.ok(pg_temp.fails($$insert into public.task_items (task_id, name) values ('10000000-0000-0000-0000-000000000002', 'x')$$), 'B 不能塞項目到 A 的清單');
select pg_temp.ok(pg_temp.fails($$select public.set_event_participants('50000000-0000-0000-0000-000000000001', array['40000000-0000-0000-0000-000000000001']::uuid[])$$), 'B 不能改 A 的同行者');
select pg_temp.ok(pg_temp.fails(format('insert into public.tasks (user_id, kind, title) values (%L, ''todo'', ''x'')', :A)), 'B 不能冒用 A 的身分新增');
select set_config('request.jwt.sub', :A, false);
select pg_temp.ok((select title from public.calendar_events) = '婚紗' and (select count(*) from public.tasks) = 6, 'A 的資料沒有被動到');

-- 升級與建造、種植（用管理者補資源模擬累積）
reset role;
update public.player_stats set exp = 95, coins = 500 where user_id = :A;
update public.inventory set quantity = 50 where user_id = :A;
set role authenticated;
insert into public.tasks (id, kind, title) values ('10000000-0000-0000-0000-000000000007', 'todo', '升級用');
select public.complete_task('10000000-0000-0000-0000-000000000007');
select pg_temp.ok((select (level, exp) = (2, 5) from public.player_stats), '升到 Lv.2 並保留多的 EXP');
select public.build_building('store'); select public.build_building('store');
select pg_temp.ok((select coins = 465 from public.player_stats) and (select count(*) = 2 from public.town_buildings), '雜貨店只蓋一次、只扣一次');
select public.plant_seed('60000000-0000-0000-0000-000000000001', 0, 'daisy');
select pg_temp.ok(pg_temp.fails($$select public.harvest_plant('60000000-0000-0000-0000-000000000001')$$), '沒成熟不能收');
select pg_temp.ok(pg_temp.fails($$select public.plant_seed('60000000-0000-0000-0000-000000000002', 4, 'daisy')$$), '未開放的花圃不能種');
reset role; update public.farm_plants set mature_at = now() - interval '300 days'; set role authenticated;
select public.harvest_plant('60000000-0000-0000-0000-000000000001'); select public.harvest_plant('60000000-0000-0000-0000-000000000001');
select pg_temp.ok((select quantity = 2 from public.inventory where item_type_id = 'flower'), '放很久也能收、只收一次');
