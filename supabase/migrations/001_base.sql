-- Meu Caixa: esquema com RLS em todas as tabelas. Rodar no SQL Editor de um projeto Supabase novo.
create table public.dados(
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  doc jsonb not null check (jsonb_typeof(doc)='object' and pg_column_size(doc) < 5000000),
  rev bigint not null default 1,
  atualizado_em timestamptz not null default now());
create table public.consentimentos(
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('termos','marketing','recorrencia')),
  versao text not null check (length(versao)<=40),
  aceito boolean not null default true,
  em timestamptz not null default now());
create table public.assinaturas(
  user_id uuid primary key references auth.users(id) on delete cascade,
  plano text not null default 'gratis' check (plano in ('gratis','essencial','completo')),
  periodo text check (periodo in ('mensal','anual')),
  vencimento date, cancelada_em timestamptz,
  bloqueado boolean not null default false,
  gateway_id text unique);
create table public.eventos_pagamento(
  id text primary key, gateway_id text, tipo text not null, em timestamptz not null default now());
create table public.admins(user_id uuid primary key references auth.users(id) on delete cascade);
create table public.acessos(   -- Marco Civil, art. 15: guardar 6 meses
  id bigint generated always as identity primary key,
  user_id uuid not null, ip text, agente text, em timestamptz not null default now());

alter table public.dados enable row level security;
alter table public.consentimentos enable row level security;
alter table public.assinaturas enable row level security;
alter table public.eventos_pagamento enable row level security;
alter table public.admins enable row level security;
alter table public.acessos enable row level security;

revoke all on public.dados,public.consentimentos,public.assinaturas,public.eventos_pagamento,public.admins,public.acessos from anon,authenticated;
grant select,insert,update on public.dados to authenticated;
grant select on public.consentimentos,public.assinaturas to authenticated;
-- consentimento NÃO é inserido direto pelo cliente: só pela RPC registrar_consentimento (validada e com limite)

-- situação calculada no servidor; tolerância de 5 dias
create schema if not exists privado;
create function privado.situacao(a public.assinaturas) returns text language sql stable set search_path='' as $$
  select case when a.bloqueado then 'bloqueado'
    when a.plano='gratis' or a.vencimento is null then 'ativo'
    when current_date <= a.vencimento then 'ativo'
    when a.cancelada_em is not null then 'ativo'  -- cancelou: volta ao grátis
    when current_date <= a.vencimento+5 then 'atrasado'
    else 'suspenso' end $$;
create function privado.pode_gravar() returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select privado.situacao(a) in ('ativo','atrasado') from public.assinaturas a where a.user_id=(select auth.uid())),true) $$;
grant usage on schema privado to authenticated;
revoke execute on all functions in schema privado from public,anon,authenticated;
grant execute on function privado.pode_gravar() to authenticated;  -- só o que a política de RLS chama

create policy dados_ler on public.dados for select to authenticated using (user_id=(select auth.uid()));
create policy dados_criar on public.dados for insert to authenticated with check (user_id=(select auth.uid()) and privado.pode_gravar());
create policy dados_mudar on public.dados for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()) and privado.pode_gravar());
create policy cons_ler on public.consentimentos for select to authenticated using (user_id=(select auth.uid()));
create policy assin_ler on public.assinaturas for select to authenticated using (user_id=(select auth.uid()));
-- eventos_pagamento, admins e acessos: sem política = ninguém lê pela API

-- consentimento de cadastro gravado pelo servidor (vale mesmo antes de confirmar o e-mail)
create function privado.novo_usuario() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if coalesce(new.raw_user_meta_data->>'termos_versao','')<>'' then
    insert into public.consentimentos(user_id,tipo,versao) values(new.id,'termos',left(new.raw_user_meta_data->>'termos_versao',40));
    if new.raw_user_meta_data->>'marketing'='true' then
      insert into public.consentimentos(user_id,tipo,versao) values(new.id,'marketing',left(new.raw_user_meta_data->>'termos_versao',40));
    end if;
  end if;
  insert into public.assinaturas(user_id) values(new.id) on conflict do nothing;
  return new;
end $$;
create trigger ao_criar_usuario after insert on auth.users for each row execute function privado.novo_usuario();

-- chamadas do app
create function public.minha_situacao() returns json language sql stable security definer set search_path='' as $$
  select json_build_object('admin',exists(select 1 from public.admins where user_id=(select auth.uid())),
    'plano',a.plano,'periodo',a.periodo,'vencimento',a.vencimento,'cancelada_em',a.cancelada_em,'situacao',privado.situacao(a))
  from (select 1) x left join public.assinaturas a on a.user_id=(select auth.uid()) $$;
create function public.registrar_acesso() returns void language plpgsql security definer set search_path='' as $$
declare h json := coalesce(nullif(current_setting('request.headers',true),'')::json,'{}');
begin
  if (select auth.uid()) is null then return; end if;
  delete from public.acessos where em < now()-interval '6 months';
  if not exists(select 1 from public.acessos where user_id=(select auth.uid()) and em>now()-interval '1 hour') then
    insert into public.acessos(user_id,ip,agente) values((select auth.uid()),left(split_part(h->>'x-forwarded-for',',',1),64),left(h->>'user-agent',200));
  end if;
end $$;
create function public.cancelar_assinatura() returns void language sql security definer set search_path='' as $$
  update public.assinaturas set cancelada_em=now() where user_id=(select auth.uid()) and plano<>'gratis' $$;
create function public.excluir_minha_conta() returns void language sql security definer set search_path='' as $$
  delete from auth.users where id=(select auth.uid()) $$;   -- acessos ficam 6 meses (obrigação legal)

-- aceite registrado pelo servidor: valida tipo/versão, limita abuso e evita duplicado imediato
create function public.registrar_consentimento(p_tipo text,p_versao text,p_aceito boolean default true) returns void
language plpgsql security definer set search_path='' as $$
begin
  if (select auth.uid()) is null then raise exception 'não autenticado' using errcode='42501'; end if;
  if p_tipo not in ('termos','marketing') then raise exception 'tipo inválido'; end if;  -- 'recorrencia' só o servidor de cobrança grava
  if coalesce(p_versao,'') !~ '^[0-9A-Za-z._-]{1,40}$' then raise exception 'versão inválida'; end if;
  if (select count(*) from public.consentimentos where user_id=(select auth.uid()) and em>now()-interval '1 hour')>=20 then
    raise exception 'muitos registros, tente mais tarde'; end if;
  if exists(select 1 from public.consentimentos where user_id=(select auth.uid()) and tipo=p_tipo and versao=p_versao
      and aceito=coalesce(p_aceito,true) and em>now()-interval '1 minute') then return; end if;
  insert into public.consentimentos(user_id,tipo,versao,aceito)
    values((select auth.uid()),p_tipo,p_versao,coalesce(p_aceito,true));
end $$;
create index consentimentos_usuario_em on public.consentimentos(user_id,em desc);
create index acessos_em on public.acessos(em);

create function privado.exigir_admin() returns void language plpgsql set search_path='' as $$
begin if not exists(select 1 from public.admins where user_id=(select auth.uid())) then raise exception 'só administrador' using errcode='42501'; end if; end $$;
create function public.admin_listar() returns table(user_id uuid,email text,plano text,periodo text,vencimento date,situacao text,bloqueado boolean)
language plpgsql security definer set search_path='' as $$
begin perform privado.exigir_admin();
  return query select a.user_id,u.email::text,a.plano,a.periodo,a.vencimento,privado.situacao(a),a.bloqueado
  from public.assinaturas a join auth.users u on u.id=a.user_id order by a.vencimento nulls last limit 1000; end $$;
create function public.admin_bloquear(alvo uuid,valor boolean) returns void language plpgsql security definer set search_path='' as $$
begin perform privado.exigir_admin(); update public.assinaturas set bloqueado=valor where assinaturas.user_id=alvo; end $$;

-- webhook (só a função do servidor, com service_role). Idempotente.
create function public.processar_pagamento(evento_id text,tipo text,assinatura_gateway text) returns text
language plpgsql security definer set search_path='' as $$
begin
  insert into public.eventos_pagamento(id,gateway_id,tipo) values(evento_id,assinatura_gateway,tipo) on conflict do nothing;
  if not found then return 'repetido'; end if;
  if tipo in ('PAYMENT_CONFIRMED','PAYMENT_RECEIVED') then
    update public.assinaturas set vencimento=greatest(coalesce(vencimento,current_date),current_date)
      + case when periodo='anual' then interval '1 year' else interval '1 month' end
    where gateway_id=assinatura_gateway;
  elsif tipo in ('PAYMENT_REFUNDED','PAYMENT_CHARGEBACK_REQUESTED') then
    update public.assinaturas set plano='gratis',vencimento=null where gateway_id=assinatura_gateway;
  end if;
  return 'ok';
end $$;

revoke execute on function public.minha_situacao(),public.registrar_acesso(),public.cancelar_assinatura(),public.excluir_minha_conta(),public.registrar_consentimento(text,text,boolean),
  public.admin_listar(),public.admin_bloquear(uuid,boolean),public.processar_pagamento(text,text,text) from public,anon,authenticated;
grant execute on function public.minha_situacao(),public.registrar_acesso(),public.cancelar_assinatura(),public.excluir_minha_conta(),public.registrar_consentimento(text,text,boolean),
  public.admin_listar(),public.admin_bloquear(uuid,boolean) to authenticated;
grant execute on function public.processar_pagamento(text,text,text) to service_role;

-- formulário "quero ser avisado": validado e limitado no servidor
create table public.interessados(
  email text primary key check (length(email)<=120 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  versao text not null, em timestamptz not null default now());
alter table public.interessados enable row level security;
revoke all on public.interessados from anon,authenticated;
create index interessados_em on public.interessados(em);
create table privado.tentativas_interesse(ip text not null, em timestamptz not null default now());
create index tentativas_interesse_ip_em on privado.tentativas_interesse(ip,em desc);
create function public.registrar_interesse(p_email text,p_versao text,p_site text default '') returns void
language plpgsql security definer set search_path='' as $$
declare h json := coalesce(nullif(current_setting('request.headers',true),'')::json,'{}');
declare v_ip text := left(split_part(h->>'x-forwarded-for',',',1),64);
begin
  if coalesce(p_site,'')<>'' then return; end if;  -- armadilha para robô
  if lower(trim(coalesce(p_email,''))) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(p_email)>120 then raise exception 'e-mail inválido'; end if;
  if coalesce(p_versao,'') !~ '^[0-9A-Za-z._-]{1,40}$' then raise exception 'versão inválida'; end if;
  delete from privado.tentativas_interesse where em<now()-interval '1 day';
  -- limite por IP (não trava todo mundo) + teto global de segurança
  if v_ip<>'' and (select count(*) from privado.tentativas_interesse t where t.ip=v_ip and t.em>now()-interval '1 hour')>=5 then
    raise exception 'muitos envios, tente mais tarde'; end if;
  if (select count(*) from privado.tentativas_interesse where em>now()-interval '1 hour')>=100 then
    raise exception 'muitos envios, tente mais tarde'; end if;
  if v_ip<>'' then insert into privado.tentativas_interesse(ip) values(v_ip); end if;
  insert into public.interessados(email,versao) values(lower(trim(p_email)),p_versao) on conflict do nothing;
end $$;
revoke execute on function public.registrar_interesse(text,text,text) from public;
grant execute on function public.registrar_interesse(text,text,text) to anon,authenticated;
