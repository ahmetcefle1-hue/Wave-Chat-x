create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_]{3,20}$'),
  created_at timestamptz not null default now()
);
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  direct_key text unique not null
);
create table public.conversation_members (
  conversation_id uuid references public.conversations on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  primary key (conversation_id, user_id)
);
create table public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index on public.messages (conversation_id, id desc);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username) values (new.id, lower(new.raw_user_meta_data->>'username'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.is_member(c uuid) returns boolean
language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.conversation_members where conversation_id = c and user_id = auth.uid())
$$;

create function public.start_chat(other_username text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); other uuid; k text; c uuid;
begin
  if me is null then raise exception 'not authenticated'; end if;
  select id into other from public.profiles where username = lower(other_username);
  if other is null or other = me then raise exception 'user not found'; end if;
  k := least(me, other)::text || ':' || greatest(me, other)::text;
  insert into public.conversations (direct_key) values (k) on conflict (direct_key) do nothing;
  select id into c from public.conversations where direct_key = k;
  insert into public.conversation_members values (c, me), (c, other) on conflict do nothing;
  return c;
end $$;

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

create policy p_read on public.profiles for select to authenticated using (true);
create policy c_read on public.conversations for select to authenticated using (public.is_member(id));
create policy m_read on public.conversation_members for select to authenticated using (public.is_member(conversation_id));
create policy msg_read on public.messages for select to authenticated using (public.is_member(conversation_id));
create policy msg_send on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and public.is_member(conversation_id));

revoke all on public.profiles, public.conversations, public.conversation_members, public.messages from anon, authenticated;
grant select on public.profiles, public.conversations, public.conversation_members, public.messages to authenticated;
grant insert (conversation_id, body) on public.messages to authenticated;
revoke execute on function public.start_chat(text) from public, anon;
grant execute on function public.start_chat(text) to authenticated;

alter publication supabase_realtime add table public.messages, public.conversation_members;
