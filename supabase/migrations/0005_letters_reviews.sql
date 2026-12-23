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
