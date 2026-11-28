-- =====================================================================
-- Cota — banco de dados (Supabase / Postgres)
-- Como usar: Supabase → SQL Editor → New query → cole tudo → Run.
-- Pode rodar de novo sem perder dados (usa "if not exists").
-- =====================================================================

-- Perfil: configurações do usuário (entradas, contas fixas, cartões, metas)
create table if not exists public.perfil (
  user_id    uuid primary key default auth.uid() references auth.users on delete cascade,
  config     jsonb not null default '{}'::jsonb,
  metas      jsonb not null default '{}'::jsonb,
  atualizado timestamptz not null default now()
);

-- Transações: cada gasto (Apple Pay, banco, Pix, manual)
create table if not exists public.transacoes (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users on delete cascade,
  data      date not null,
  valor     numeric(12,2) not null check (valor > 0),
  loja      text not null check (char_length(loja) between 1 and 120),
  categoria text,                       -- null = decidir pelas regras
  cartao    text not null default 'Nubank',
  fonte     text not null default 'manual' check (fonte in ('aprox','banco','recorrente','pix','manual')),
  parcela   text,                       -- ex.: '3/10'
  criado_em timestamptz not null default now()
);
create index if not exists transacoes_user_data on public.transacoes (user_id, data desc);

-- Regras: "este estabelecimento é desta categoria" (+ apelido)
create table if not exists public.regras (
  user_id   uuid not null default auth.uid() references auth.users on delete cascade,
  loja      text not null,
  categoria text not null,
  apelido   text,
  primary key (user_id, loja)
);

-- Pagamentos marcados (faturas e contas fixas)
create table if not exists public.pagamentos (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  chave   text not null,
  pago    boolean not null,
  primary key (user_id, chave)
);

-- Recorrentes: assinaturas e gastos fixos no cartão (entram sozinhos todo mês)
create table if not exists public.recorrentes (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users on delete cascade,
  nome      text not null,
  valor     numeric(12,2) not null check (valor > 0),
  dia       int not null check (dia between 1 and 31),
  cartao    text not null default 'Nubank',
  categoria text not null,
  inicio    date not null default date_trunc('month', now())::date,
  ativo     boolean not null default true
);

-- Chave secreta do Atalho do Apple Pay (uma por usuário)
create table if not exists public.atalho_tokens (
  token   text primary key,
  user_id uuid not null unique references auth.users on delete cascade,
  criado  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Segurança: cada usuário só enxerga e altera as próprias linhas
-- ---------------------------------------------------------------------
alter table public.perfil        enable row level security;
alter table public.transacoes    enable row level security;
alter table public.regras        enable row level security;
alter table public.pagamentos    enable row level security;
alter table public.recorrentes   enable row level security;
alter table public.atalho_tokens enable row level security;  -- sem policy: ninguém lê pela API

-- Permissões da API: só usuários logados acessam as tabelas (e o RLS limita às próprias linhas)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.perfil, public.transacoes, public.regras,
  public.pagamentos, public.recorrentes to authenticated;
revoke all on public.perfil, public.transacoes, public.regras, public.pagamentos,
  public.recorrentes, public.atalho_tokens from anon;
revoke all on public.atalho_tokens from authenticated;

do $$
declare t text;
begin
  foreach t in array array['perfil','transacoes','regras','pagamentos','recorrentes'] loop
    execute format('drop policy if exists "dono" on public.%I', t);
    execute format('create policy "dono" on public.%I for all to authenticated
                    using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Atalho: gerar a chave (chamado pelo app, logado)
-- ---------------------------------------------------------------------
create or replace function public.gerar_token_atalho()
returns text
language plpgsql security definer set search_path = public, extensions
as $$
declare novo text;
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  novo := encode(gen_random_bytes(18), 'hex');
  insert into atalho_tokens (token, user_id) values (novo, auth.uid())
  on conflict (user_id) do update set token = excluded.token, criado = now();
  return novo;
end $$;
revoke all on function public.gerar_token_atalho() from public, anon;
grant execute on function public.gerar_token_atalho() to authenticated;

-- ---------------------------------------------------------------------
-- Atalho: registrar um gasto (chamado pelo iPhone a cada Apple Pay)
-- Aceita valor como "R$ 25,90", "25,90" ou "25.9".
-- ---------------------------------------------------------------------
create or replace function public.registrar_gasto(p_token text, p_valor text, p_loja text, p_cartao text default '')
returns json
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid; v text; val numeric(12,2); car text; v_loja text; hoje date; novo uuid;
begin
  select user_id into uid from atalho_tokens where token = p_token;
  if uid is null then return json_build_object('ok', false, 'erro', 'chave inválida'); end if;

  v := regexp_replace(coalesce(p_valor,''), '[^0-9,.]', '', 'g');
  if v like '%,%' then v := replace(replace(v, '.', ''), ',', '.'); end if;
  if v = '' then return json_build_object('ok', false, 'erro', 'valor vazio'); end if;
  val := v::numeric;
  if val <= 0 then return json_build_object('ok', false, 'erro', 'valor inválido'); end if;

  v_loja := left(coalesce(nullif(trim(p_loja), ''), 'Apple Pay'), 120);
  car := case
           when p_cartao ilike '%c6%' then 'C6'
           when p_cartao ilike '%nu%' then 'Nubank'
           when coalesce(trim(p_cartao), '') = '' then 'Nubank'
           else left(trim(p_cartao), 40)
         end;
  hoje := (now() at time zone 'America/Sao_Paulo')::date;

  -- evita duplicar se a automação disparar duas vezes
  if exists (select 1 from transacoes
             where user_id = uid and valor = val and loja = v_loja
               and criado_em > now() - interval '3 minutes') then
    return json_build_object('ok', true, 'duplicado', true);
  end if;

  insert into transacoes (user_id, data, valor, loja, cartao, fonte)
  values (uid, hoje, val, v_loja, car, 'aprox') returning id into novo;
  return json_build_object('ok', true, 'id', novo, 'valor', val, 'loja', v_loja, 'cartao', car);
end $$;
revoke all on function public.registrar_gasto(text, text, text, text) from public;
grant execute on function public.registrar_gasto(text, text, text, text) to anon, authenticated;
