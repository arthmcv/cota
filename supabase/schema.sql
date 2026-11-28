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
-- "fim": até quando a recorrente valeu (remover não apaga o histórico)
alter table public.recorrentes add column if not exists fim date;

-- Chave secreta do Atalho do Apple Pay (uma por usuário)
create table if not exists public.atalho_tokens (
  token   text primary key,
  user_id uuid not null unique references auth.users on delete cascade,
  criado  timestamptz not null default now()
);


-- Destinos de notificação (um por iPhone/navegador onde o usuário ativou)
create table if not exists public.push_destinos (
  endpoint text primary key,
  user_id  uuid not null default auth.uid() references auth.users on delete cascade,
  p256dh   text not null,
  auth     text not null,
  criado   timestamptz not null default now()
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
alter table public.push_destinos enable row level security;

-- Permissões da API: só usuários logados acessam as tabelas (e o RLS limita às próprias linhas)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.perfil, public.transacoes, public.regras,
  public.pagamentos, public.recorrentes, public.push_destinos to authenticated;
revoke all on public.perfil, public.transacoes, public.regras, public.pagamentos,
  public.recorrentes, public.atalho_tokens, public.push_destinos from anon;
revoke all on public.atalho_tokens from authenticated;

do $$
declare t text;
begin
  foreach t in array array['perfil','transacoes','regras','pagamentos','recorrentes','push_destinos'] loop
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
-- Formata número como dinheiro brasileiro: 1234.5 -> "R$ 1.234,50"
-- ---------------------------------------------------------------------
create or replace function public.brl(v numeric, centavos boolean default true)
returns text language sql immutable as $$
  select 'R$ ' || translate(to_char(round(coalesce(v,0), case when centavos then 2 else 0 end),
                 case when centavos then 'FM999,999,990.00' else 'FM999,999,990' end), ',.', '.,')
$$;

-- ---------------------------------------------------------------------
-- Categoria automática pelo nome do estabelecimento (espelha AUTO do app.js)
-- ---------------------------------------------------------------------
create or replace function public.cat_auto(p_loja text)
returns text language sql immutable as $$
  select case
    when u ~ 'AMAZON|MERCADOLIVRE|MERCADO LIVRE|MAGALU|MAGAZINE|SHOPEE|SHEIN|RENNER|RIACHUELO|C&A|ZARA|NETSHOES|CENTAURO|DECATHLON|KABUM|VIVARA|SEPHORA|CASIO|PANDORA|O BOTICARIO|BOTICARIO|NATURA' then 'compras'
    when u ~ 'IFOOD|IFD\*|RAPPI|ZE DELIVERY|AIQFOME' then 'delivery'
    when u ~ 'UBER|^99 |99APP|99 TECNOLOGIA|POSTO|SHELL|IPIRANGA|PETROBRAS|ESTAPAR|ESTACIONA|PARKING|\yPARK\y|METRO|SPTRANS|BILHETE|SEM PARAR|CONECTCAR|VELOE' then 'transporte'
    when u ~ 'DROGA|RAIA|FARMA|PANVEL|PACHECO|PAGUE MENOS|SMART ?FIT|ACADEMIA|BODYTECH|LABORAT|CLINICA' then 'saude'
    when u ~ 'NETFLIX|SPOTIFY|APPLE\.COM|ICLOUD|DISNEY|PRIME VIDEO|MAX\.COM|HBO|YOUTUBE|DEEZER|GLOBOPLAY|CHATGPT|OPENAI|CLAUDE|ANTHROPIC|GOOGLE.*ONE|GOOGLE \*YOUTUBE|AMAZON PRIME|PRIMEVIDEO' then 'assinaturas'
    when u ~ 'CANTINA|BOMBON|DOCE|PADARIA|PANIF|LANCH|CAFE|CAFÉ|STARBUCKS|SORVET|ACAI|AÇAI|CHOCOLAT|CACAU SHOW|KOPENHAGEN' then 'lanches'
    when u ~ 'MERCAD|CARREFOUR|PAO DE ACUCAR|PÃO DE AÇÚCAR|HORTI|ATACAD|ASSAI|OXXO|MINUTO|EXTRA|DIA BRASIL|SONDA|ST MARCHE|EMPORIO|HIROTA' then 'mercado'
    when u ~ 'REST|GRILL|BURGER|BURGUER|PIZZ|SUSHI|\yBAR\y|CHOPP|CHURRASC|COZINHA|BISTRO|OUTBACK|MADERO|MCDONALD|MC DONALD|BK |BURGER KING|SUBWAY|HABIB|SPOLETO|COCO BAMBU' then 'alimentacao'
    when u ~ 'CINE|SYMPLA|INGRESSO|TEATRO|EVENTIM|SHOW|PARQUE|AIRBNB|DECOLAR|BOOKING|HOTEL|POUSADA|STEAM|PLAYSTATION|XBOX|NINTENDO|GAMES' then 'lazer'
    when u ~ 'LIVRARIA|PAPELARIA|KALUNGA|EDUCACAO|EDUCAÇÃO|CURSO|SANAR|MEDCEL|MEDWAY|ESTRATEGIA|AFYA' then 'estudos'
  end from (select upper(coalesce(p_loja, '')) as u) x
$$;

-- Categoria final de um gasto: a do próprio gasto > regra do usuário > automática > 'pendente'
create or replace function public.cat_de(p_uid uuid, p_loja text, p_cat text)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(p_cat, (select categoria from regras where user_id = p_uid and loja = p_loja), cat_auto(p_loja), 'pendente')
$$;
revoke all on function public.cat_de(uuid, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Atalho: registrar um gasto (chamado pelo iPhone a cada Apple Pay, via função "gasto")
-- Aceita valor como "R$ 25,90", "25,90" ou "25.9".
-- Devolve "titulo" e "corpo" para a notificação do Cota (com alertas de cota).
-- ---------------------------------------------------------------------
create or replace function public.registrar_gasto(p_token text, p_valor text, p_loja text, p_cartao text default '')
returns json
language plpgsql security definer set search_path = public
as $$
declare
  uid uuid; v text; val numeric(12,2); car text; v_loja text; hoje date; novo uuid; ini date; ult int;
  r_apelido text; cat text; nome_loja text; cfg jsonb;
  gasto numeric; orc numeric; g_cat numeric; lim_cat numeric;
  titulo text; corpo text; alerta text;
  meses text[] := array['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  cats jsonb := '{"mercado":"Mercado","alimentacao":"Alimentação","lanches":"Lanches e bomboniere","delivery":"Delivery","transporte":"Transporte","compras":"Compras","lazer":"Lazer","saude":"Saúde","assinaturas":"Assinaturas","estudos":"Estudos","outros":"Outros"}';
begin
  select user_id into uid from atalho_tokens where token = p_token;
  if uid is null then
    return json_build_object('ok', false, 'erro', 'chave inválida', 'mensagem', 'Cota: chave inválida. Gere uma nova em Metas → Atalho e cole no Atalho.');
  end if;

  v := regexp_replace(coalesce(p_valor,''), '[^0-9,.]', '', 'g');
  if v like '%,%' then v := replace(replace(v, '.', ''), ',', '.'); end if;
  if v !~ '^[0-9]+(\.[0-9]+)?$' or v::numeric <= 0 then
    return json_build_object('ok', false, 'erro', 'valor inválido', 'mensagem', 'Cota: não entendi o valor "' || coalesce(p_valor,'') || '".');
  end if;
  val := v::numeric;

  v_loja := left(coalesce(nullif(trim(p_loja), ''), 'Apple Pay'), 120);
  car := case
           when p_cartao ilike '%c6%' then 'C6'
           when p_cartao ilike '%nu%' then 'Nubank'
           when coalesce(trim(p_cartao), '') = '' then 'Nubank'
           else left(trim(p_cartao), 40)
         end;
  hoje := (now() at time zone 'America/Sao_Paulo')::date;
  ini := date_trunc('month', hoje)::date;
  ult := extract(day from (ini + interval '1 month - 1 day'))::int;

  -- evita duplicar se a automação disparar duas vezes
  if exists (select 1 from transacoes
             where user_id = uid and valor = val and loja = v_loja
               and criado_em > now() - interval '3 minutes') then
    return json_build_object('ok', true, 'duplicado', true, 'mensagem', 'Cota: ' || brl(val) || ' já estava registrado.');
  end if;

  insert into transacoes (user_id, data, valor, loja, cartao, fonte)
  values (uid, hoje, val, v_loja, car, 'aprox') returning id into novo;

  -- dados para a notificação
  select apelido into r_apelido from regras where user_id = uid and loja = v_loja;
  cat := cat_de(uid, v_loja, null);
  nome_loja := coalesce(nullif(r_apelido, ''), initcap(regexp_replace(regexp_replace(regexp_replace(v_loja, '^(SUMUP|STONE|PAG|PAGSEGURO|MP|EC|PICPAY|IZ)\s*\*\s*', '', 'i'), '[\s-]*[0-9]{3,}$', ''), '\s*\*\s*', ' ', 'g')));
  select config into cfg from perfil where user_id = uid;
  orc := nullif((cfg->>'orcamento')::numeric, 0);
  lim_cat := nullif((cfg->'cotas'->>cat)::numeric, 0);

  -- gasto do mês (transações + recorrentes já cobrados), total e da categoria
  with g as (
    select valor, cat_de(uid, loja, categoria) as c from transacoes where user_id = uid and data between ini and hoje
    union all
    select r.valor, r.categoria from recorrentes r
      where r.user_id = uid and (r.ativo or r.fim is not null) and r.inicio <= hoje
        and (r.fim is null or r.fim >= make_date(extract(year from hoje)::int, extract(month from hoje)::int, least(r.dia, ult)))
        and least(r.dia, ult) <= extract(day from hoje)::int
        -- se a cobrança real já entrou neste mês, não conta a recorrente de novo
        and not exists (select 1 from transacoes t2 where t2.user_id = uid and t2.data between ini and hoje and t2.fonte <> 'recorrente'
                        and (t2.valor = r.valor or upper(t2.loja) like '%' || upper(r.nome) || '%'))
  )
  select coalesce(sum(valor), 0), coalesce(sum(valor) filter (where c = cat), 0) into gasto, g_cat from g;

  -- alertas: cruzou 80% ou 100% com esta compra
  if lim_cat is not null and g_cat > lim_cat and g_cat - val <= lim_cat then
    alerta := (cats->>cat) || ' passou da cota';
  elsif orc is not null and gasto > orc and gasto - val <= orc then
    alerta := 'O orçamento de ' || lower(meses[extract(month from hoje)::int]) || ' estourou';
  elsif lim_cat is not null and g_cat >= 0.8 * lim_cat and g_cat - val < 0.8 * lim_cat then
    alerta := (cats->>cat) || ' chegou a ' || floor(g_cat / lim_cat * 100) || '% da cota';
  elsif orc is not null and gasto >= 0.8 * orc and gasto - val < 0.8 * orc then
    alerta := 'Você usou ' || floor(gasto / orc * 100) || '% do orçamento do mês';
  end if;

  titulo := coalesce(alerta, brl(val) || ' · ' || nome_loja);
  corpo := case when alerta is not null then brl(val) || ' em ' || nome_loja || ' (' || car || ').' || E'\n' else '' end
    || case when cats ? cat then (cats->>cat) || ': ' || brl(g_cat, false) || case when lim_cat is not null then ' de ' || brl(lim_cat, false) else '' end || '. '
            else 'Toque para classificar este lugar. ' end
    || meses[extract(month from hoje)::int] || ': ' || brl(gasto, false)
    || case when orc is null then ' no mês.'
            when gasto <= orc then ' de ' || brl(orc, false) || ', restam ' || brl(orc - gasto, false) || '.'
            else ' de ' || brl(orc, false) || ', passou ' || brl(gasto - orc, false) || '.' end;

  return json_build_object('ok', true, 'id', novo, 'valor', val, 'loja', v_loja, 'cartao', car, 'categoria', cat,
                           'alerta', alerta is not null, 'titulo', titulo, 'corpo', corpo,
                           'mensagem', titulo || E'\n' || corpo);
end $$;
revoke all on function public.registrar_gasto(text, text, text, text) from public;
grant execute on function public.brl(numeric, boolean) to anon, authenticated;
grant execute on function public.registrar_gasto(text, text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Notificações: destinos do dono de uma chave do Atalho (usado pela função "gasto")
-- ---------------------------------------------------------------------
create or replace function public.destinos_push(p_token text)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth)), '[]'::json)
  from push_destinos d join atalho_tokens t on t.user_id = d.user_id where t.token = p_token
$$;
create or replace function public.remover_destino(p_token text, p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from push_destinos d using atalho_tokens t
  where t.token = p_token and d.user_id = t.user_id and d.endpoint = p_endpoint
$$;
revoke all on function public.destinos_push(text) from public;
revoke all on function public.remover_destino(text, text) from public;
grant execute on function public.destinos_push(text) to anon, authenticated;
grant execute on function public.remover_destino(text, text) to anon, authenticated;
grant execute on function public.cat_auto(text) to anon, authenticated;
