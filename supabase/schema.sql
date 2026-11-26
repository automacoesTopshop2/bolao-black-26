-- =====================================================================
--  Bolão Black Friday Topshop 2026 — banco de dados (Supabase)
--  Cole TUDO no SQL Editor do Supabase e clique em RUN.
--  ANTES: na função is_admin (mais abaixo), troque o e-mail de exemplo
--  pelo e-mail que você vai usar para entrar no admin.
-- =====================================================================

-- ---------- tabelas ----------
create table if not exists public.config (
  id        int primary key default 1 check (id = 1),   -- sempre 1 linha
  prazo     timestamptz not null default '2026-11-26T23:59:00-03:00',
  resultado int
);
insert into public.config (id) values (1) on conflict do nothing;

create table if not exists public.palpites (
  id              uuid primary key default gen_random_uuid(),
  nome            text not null check (char_length(nome) between 1 and 40),   -- público: "Lucas O."
  nome_informado  text not null check (char_length(nome_informado) between 2 and 80), -- só admin vê
  palpite         int  not null check (palpite between 0 and 999999),
  status          text not null default 'pendente' check (status in ('pendente','aprovado','recusado')),
  pago_em         timestamptz,
  criado_em       timestamptz not null default now()
);

-- Só pode existir UM palpite aprovado por número.
create unique index if not exists palpites_um_aprovado_por_numero
  on public.palpites (palpite) where status = 'aprovado';

-- ---------- quem é admin ----------
create or replace function public.is_admin() returns boolean
language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = lower('COLOQUE-SEU-EMAIL-AQUI')
$$;

-- ---------- segurança (RLS) ----------
alter table public.config   enable row level security;
alter table public.palpites enable row level security;

drop policy if exists "config: todos leem"   on public.config;
drop policy if exists "config: admin altera" on public.config;
drop policy if exists "palpites: admin tudo" on public.palpites;

create policy "config: todos leem"   on public.config for select to anon, authenticated using (true);
create policy "config: admin altera" on public.config for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
-- palpites: visitantes NÃO acessam a tabela direto (só pelas funções abaixo)
create policy "palpites: admin tudo" on public.palpites for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- aprovou um número? recusa os concorrentes pendentes ----------
create or replace function public.recusa_concorrentes() returns trigger
language plpgsql as $$
begin
  if new.status = 'aprovado' then
    update public.palpites
       set status = 'recusado'
     where palpite = new.palpite and id <> new.id and status = 'pendente';
  end if;
  return null;
end $$;

drop trigger if exists trg_recusa_concorrentes on public.palpites;
create trigger trg_recusa_concorrentes
  after insert or update of status on public.palpites
  for each row execute function public.recusa_concorrentes();

-- ---------- função pública: enviar palpite ----------
create or replace function public.enviar_palpite(p_nome text, p_palpite int) returns json
language plpgsql security definer set search_path = public as $$
declare
  v_prazo  timestamptz;
  v_limpo  text;
  v_partes text[];
  v_curto  text;
begin
  select prazo into v_prazo from config where id = 1;
  if now() > v_prazo then
    return json_build_object('ok', false, 'erro', 'prazo_encerrado');
  end if;

  v_limpo := btrim(regexp_replace(coalesce(p_nome, ''), '\s+', ' ', 'g'));
  if char_length(v_limpo) < 2 or char_length(v_limpo) > 80 then
    return json_build_object('ok', false, 'erro', 'nome_invalido');
  end if;
  if p_palpite is null or p_palpite < 1 or p_palpite > 999999 then
    return json_build_object('ok', false, 'erro', 'palpite_invalido');
  end if;
  if exists (select 1 from palpites where palpite = p_palpite and status = 'aprovado') then
    return json_build_object('ok', false, 'erro', 'numero_ocupado');
  end if;
  if exists (select 1 from palpites where palpite = p_palpite and status = 'pendente'
                and lower(nome_informado) = lower(v_limpo)) then
    return json_build_object('ok', false, 'erro', 'ja_enviado');
  end if;
  if (select count(*) from palpites where status = 'pendente'
         and lower(nome_informado) = lower(v_limpo)) >= 10 then
    return json_build_object('ok', false, 'erro', 'muitos_pendentes');
  end if;

  -- nome público = Primeiro nome + inicial do último sobrenome
  v_partes := string_to_array(v_limpo, ' ');
  v_curto  := upper(left(v_partes[1], 1)) || lower(substr(v_partes[1], 2));
  if array_length(v_partes, 1) > 1 then
    v_curto := v_curto || ' ' || upper(left(v_partes[array_length(v_partes, 1)], 1)) || '.';
  end if;

  insert into palpites (nome, nome_informado, palpite)
  values (v_curto, v_limpo, p_palpite);

  return json_build_object('ok', true, 'nome', v_curto);
end $$;

-- ---------- função pública: lista (sem nome completo, sem recusados) ----------
create or replace function public.palpites_publicos()
returns table (nome text, palpite int, status text, pago_em timestamptz, criado_em timestamptz)
language sql stable security definer set search_path = public as $$
  select nome, palpite, status, pago_em, criado_em
    from palpites
   where status in ('pendente', 'aprovado')
   order by criado_em
$$;

grant execute on function public.enviar_palpite(text, int) to anon, authenticated;
grant execute on function public.palpites_publicos()       to anon, authenticated;
