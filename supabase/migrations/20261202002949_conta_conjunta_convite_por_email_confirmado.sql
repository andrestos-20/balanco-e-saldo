-- Migração 20261202002949 — conta_conjunta_convite_por_email_confirmado
-- Extraída de supabase_migrations.schema_migrations (projeto financeiro-pessoal) em 27/12/2026.
-- Conta conjunta: convite por e-mail confirmado, aceite, acesso do par ao estado e aos comprovantes do titular.
-- Atenção: usa "create" sem "if not exists"; execute apenas uma vez, depois da migração 20261201222814.

create table public.financeiro_par (
 titular uuid primary key references auth.users on delete cascade,
 email text not null,
 membro uuid references auth.users on delete cascade,
 expira timestamptz not null default now()+interval '7 days',
 check (titular <> membro)
);
alter table public.financeiro_par enable row level security;
revoke all on public.financeiro_par from public,anon,authenticated;

create function public.financeiro_acesso(p_titular text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.financeiro_par where titular::text=p_titular and membro=auth.uid())
$$;

create function public.financeiro_pares() returns table(titular uuid,nome text,email text,ativo boolean,expira timestamptz) language sql stable security definer set search_path='' as $$
 select p.titular,u.email::text,p.email,p.membro is not null,p.expira from public.financeiro_par p join auth.users u on u.id=p.titular
 where p.titular=auth.uid() or p.membro=auth.uid() or (p.membro is null and p.expira>now() and exists(select 1 from auth.users me where me.id=auth.uid() and me.email_confirmed_at is not null and lower(me.email)=p.email))
$$;

create function public.financeiro_convidar(p_email text) returns void language plpgsql security definer set search_path='' as $$
declare destino text:=lower(trim(p_email));
begin
 if destino is null or length(destino)>254 or destino !~ '^[^ @]+@[^ @]+[.][^ @]+$' or not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null and lower(email)<>destino) then raise exception 'Informe o e-mail do cônjuge e confirme seu próprio e-mail.'; end if;
 insert into public.financeiro_par(titular,email) values(auth.uid(),destino)
 on conflict(titular) do update set email=excluded.email,expira=now()+interval '7 days' where financeiro_par.membro is null and financeiro_par.expira<=now();
 if not found then raise exception 'Encerre o vínculo ou cancele o convite anterior.'; end if;
end $$;

create function public.financeiro_aceitar(p_titular uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.financeiro_par p set membro=auth.uid() where titular=p_titular and membro is null and expira>now() and exists(select 1 from auth.users me where me.id=auth.uid() and me.email_confirmed_at is not null and lower(me.email)=p.email);
 if not found then raise exception 'Convite indisponível para este login.'; end if;
end $$;

create function public.financeiro_desvincular(p_titular uuid) returns void language sql security definer set search_path='' as $$
 delete from public.financeiro_par p where titular=p_titular and (titular=auth.uid() or membro=auth.uid() or (membro is null and exists(select 1 from auth.users me where me.id=auth.uid() and me.email_confirmed_at is not null and lower(me.email)=p.email)))
$$;

revoke all on function public.financeiro_acesso(text) from public,anon; grant execute on function public.financeiro_acesso(text) to authenticated;
revoke all on function public.financeiro_pares() from public,anon; grant execute on function public.financeiro_pares() to authenticated;
revoke all on function public.financeiro_convidar(text) from public,anon; grant execute on function public.financeiro_convidar(text) to authenticated;
revoke all on function public.financeiro_aceitar(uuid) from public,anon; grant execute on function public.financeiro_aceitar(uuid) to authenticated;
revoke all on function public.financeiro_desvincular(uuid) from public,anon; grant execute on function public.financeiro_desvincular(uuid) to authenticated;

create policy par_select on public.financeiro_estado for select to authenticated using (public.financeiro_acesso(user_id::text));
create policy par_insert on public.financeiro_estado for insert to authenticated with check (public.financeiro_acesso(user_id::text));
create policy par_update on public.financeiro_estado for update to authenticated using (public.financeiro_acesso(user_id::text)) with check (public.financeiro_acesso(user_id::text));

create policy par_select on storage.objects for select to authenticated using ((bucket_id='financeiro-comprovantes' and public.financeiro_acesso((storage.foldername(name))[1])));
create policy par_insert on storage.objects for insert to authenticated with check ((bucket_id='financeiro-comprovantes' and public.financeiro_acesso((storage.foldername(name))[1])));
create policy par_update on storage.objects for update to authenticated using ((bucket_id='financeiro-comprovantes' and public.financeiro_acesso((storage.foldername(name))[1]))) with check ((bucket_id='financeiro-comprovantes' and public.financeiro_acesso((storage.foldername(name))[1])));

revoke update on public.financeiro_estado from authenticated; grant update(revision,state,updated_at) on public.financeiro_estado to authenticated;
