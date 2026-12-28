-- Migração 20261201222814 — financeiro_v12_cloud_setup
-- Extraída de supabase_migrations.schema_migrations (projeto financeiro-pessoal) em 27/12/2026.
-- Tabela de estado por usuário, RLS e bucket privado de comprovantes.

create table if not exists public.financeiro_estado (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 0 check (revision >= 0),
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.financeiro_estado enable row level security;
alter table public.financeiro_estado force row level security;
revoke all on table public.financeiro_estado from anon;
grant select, insert, update on table public.financeiro_estado to authenticated;

drop policy if exists "Dono pode ler o próprio estado financeiro" on public.financeiro_estado;
create policy "Dono pode ler o próprio estado financeiro"
  on public.financeiro_estado for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Dono pode inserir o próprio estado financeiro" on public.financeiro_estado;
create policy "Dono pode inserir o próprio estado financeiro"
  on public.financeiro_estado for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Dono pode atualizar o próprio estado financeiro" on public.financeiro_estado;
create policy "Dono pode atualizar o próprio estado financeiro"
  on public.financeiro_estado for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit)
values ('financeiro-comprovantes', 'financeiro-comprovantes', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists "Usuário lê próprios comprovantes" on storage.objects;
create policy "Usuário lê próprios comprovantes"
  on storage.objects for select to authenticated
  using (bucket_id = 'financeiro-comprovantes' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "Usuário envia próprios comprovantes" on storage.objects;
create policy "Usuário envia próprios comprovantes"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'financeiro-comprovantes' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "Usuário atualiza próprios comprovantes" on storage.objects;
create policy "Usuário atualiza próprios comprovantes"
  on storage.objects for update to authenticated
  using (bucket_id = 'financeiro-comprovantes' and (storage.foldername(name))[1] = (select auth.uid()::text))
  with check (bucket_id = 'financeiro-comprovantes' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "Usuário exclui próprios comprovantes" on storage.objects;
create policy "Usuário exclui próprios comprovantes"
  on storage.objects for delete to authenticated
  using (bucket_id = 'financeiro-comprovantes' and (storage.foldername(name))[1] = (select auth.uid()::text));
