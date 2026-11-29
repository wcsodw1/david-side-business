-- David's Side Business：進度頁雲端同步（Supabase）
-- 用法：Supabase 專案 → 左邊 SQL Editor → New query → 把這整份貼上 → 先把下面的 'CHANGE_ME_TO_YOUR_OWN_LONG_KEY' 換成你自己的「同步金鑰」→ Run
-- 同步金鑰請自己想一組又長又隨機的字串（至少 20 字），只用在 App 裡輸入，不要貼給別人。
-- 資料表開了 RLS 而且沒有任何 policy → 網站金鑰（anon key）不能直接讀寫；只能透過下面兩個函式，而且函式會先檢查同步金鑰。

create table if not exists public.dsb_progress (
  id text primary key default 'main',
  data jsonb not null,
  rev bigint not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists public.dsb_secret (
  id int primary key default 1,
  key_hash text not null
);
alter table public.dsb_progress enable row level security;
alter table public.dsb_secret enable row level security;

-- 設定（或更換）同步金鑰：資料庫只存它的 SHA-256，不存明碼
insert into public.dsb_secret (id, key_hash)
values (1, encode(sha256(convert_to('CHANGE_ME_TO_YOUR_OWN_LONG_KEY', 'utf8')), 'hex'))
on conflict (id) do update set key_hash = excluded.key_hash;

create or replace function public.get_progress(p_key text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare ok boolean; r record;
begin
  select (key_hash = encode(sha256(convert_to(coalesce(p_key, ''), 'utf8')), 'hex')) into ok from public.dsb_secret where id = 1;
  if ok is not true then return jsonb_build_object('error', 'bad key'); end if;
  select data, rev into r from public.dsb_progress where id = 'main';
  if not found then return jsonb_build_object('empty', true); end if;
  return jsonb_build_object('data', r.data, 'rev', r.rev);
end $$;

create or replace function public.set_progress(p_key text, p_data jsonb, p_rev bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  select (key_hash = encode(sha256(convert_to(coalesce(p_key, ''), 'utf8')), 'hex')) into ok from public.dsb_secret where id = 1;
  if ok is not true then return jsonb_build_object('error', 'bad key'); end if;
  insert into public.dsb_progress (id, data, rev, updated_at) values ('main', p_data, p_rev, now())
  on conflict (id) do update set data = excluded.data, rev = excluded.rev, updated_at = now()
  where public.dsb_progress.rev <= excluded.rev;   -- 比較舊的版本不會蓋掉比較新的
  return jsonb_build_object('ok', true, 'rev', p_rev);
end $$;

revoke all on function public.get_progress(text) from public;
revoke all on function public.set_progress(text, jsonb, bigint) from public;
grant execute on function public.get_progress(text) to anon;
grant execute on function public.set_progress(text, jsonb, bigint) to anon;
