-- Drone Job Pricer — shared quotes for e-sign links (Anchor-inspired).
-- Token = row id (uuid). Public access ONLY via security-definer RPCs.

create extension if not exists "pgcrypto";

create table if not exists public.drone_shared_quotes (
  id                uuid primary key default gen_random_uuid(),
  snapshot          jsonb not null,
  detail_level      text not null default 'itemized'
                      check (detail_level in ('summary', 'itemized')),
  status            text not null default 'sent'
                      check (status in ('sent', 'viewed', 'signed', 'declined', 'void')),
  signer_name       text,
  signer_signature  text,
  signer_ip         text,
  signer_user_agent text,
  viewed_at         timestamptz,
  signed_at         timestamptz,
  expires_at        timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists drone_shared_quotes_status_idx on public.drone_shared_quotes (status);

alter table public.drone_shared_quotes enable row level security;

-- No direct table access for anon/authenticated — RPCs only.
revoke all on public.drone_shared_quotes from anon, authenticated, public;

create or replace function public.drone_create_shared_quote(
  p_snapshot jsonb,
  p_detail_level text default 'itemized',
  p_expires_days int default 30
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id uuid;
  lvl text := coalesce(nullif(p_detail_level, ''), 'itemized');
begin
  if lvl not in ('summary', 'itemized') then
    lvl := 'itemized';
  end if;
  insert into public.drone_shared_quotes (snapshot, detail_level, expires_at)
  values (
    p_snapshot,
    lvl,
    now() + make_interval(days => greatest(1, least(coalesce(p_expires_days, 30), 365)))
  )
  returning id into new_id;
  return new_id;
end;
$$;

create or replace function public.drone_get_shared_quote(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.drone_shared_quotes%rowtype;
  expired boolean;
begin
  select * into r from public.drone_shared_quotes where id = p_token;
  if not found then
    return null;
  end if;
  if r.status = 'void' then
    return jsonb_build_object('status', 'void', 'expired', true);
  end if;

  expired := r.expires_at is not null and r.expires_at < now();

  if expired and r.status <> 'signed' then
    return jsonb_build_object(
      'status', r.status,
      'detail_level', r.detail_level,
      'snapshot', jsonb_build_object('brand', coalesce(r.snapshot->'brand', '{}'::jsonb)),
      'signer_name', null,
      'signed_at', null,
      'expires_at', r.expires_at,
      'expired', true
    );
  end if;

  if r.status = 'sent' and not expired then
    update public.drone_shared_quotes
      set status = 'viewed', viewed_at = now(), updated_at = now()
      where id = p_token and status = 'sent'
      returning * into r;
  end if;

  return jsonb_build_object(
    'status', r.status,
    'detail_level', r.detail_level,
    'snapshot', r.snapshot,
    'signer_name', r.signer_name,
    'signed_at', r.signed_at,
    'expires_at', r.expires_at,
    'expired', expired
  );
end;
$$;

create or replace function public.drone_sign_shared_quote(
  p_token uuid,
  p_signer_name text,
  p_signature text,
  p_consent boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.drone_shared_quotes%rowtype;
  nm text := trim(coalesce(p_signer_name, ''));
  now_ts timestamptz := now();
begin
  select * into r from public.drone_shared_quotes where id = p_token;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if r.status = 'void' then
    return jsonb_build_object('ok', false, 'status', 'void');
  end if;
  if r.expires_at is not null and r.expires_at < now_ts then
    return jsonb_build_object('ok', false, 'status', 'expired');
  end if;
  if r.status = 'declined' then
    return jsonb_build_object('ok', false, 'status', 'declined');
  end if;
  if r.status = 'signed' then
    return jsonb_build_object(
      'ok', true,
      'alreadySigned', true,
      'signed_at', r.signed_at,
      'signer_name', r.signer_name
    );
  end if;

  if char_length(nm) < 2 or char_length(nm) > 160 then
    return jsonb_build_object('ok', false, 'error', 'A typed legal name is required.');
  end if;
  if coalesce(p_consent, false) is not true then
    return jsonb_build_object('ok', false, 'error', 'Consent to sign electronically is required.');
  end if;
  if p_signature is null or p_signature !~ '^data:image/(png|jpeg);base64,' then
    return jsonb_build_object('ok', false, 'error', 'A drawn signature is required.');
  end if;
  if octet_length(p_signature) > 800000 then
    return jsonb_build_object('ok', false, 'error', 'Signature image is too large.');
  end if;

  update public.drone_shared_quotes
    set status = 'signed',
        signer_name = nm,
        signer_signature = p_signature,
        signed_at = now_ts,
        updated_at = now_ts
    where id = p_token
      and status in ('sent', 'viewed')
    returning * into r;

  if not found then
    select * into r from public.drone_shared_quotes where id = p_token;
    if r.status = 'signed' then
      return jsonb_build_object(
        'ok', true,
        'alreadySigned', true,
        'signed_at', r.signed_at,
        'signer_name', r.signer_name
      );
    end if;
    return jsonb_build_object('ok', false, 'error', 'Could not record signature');
  end if;

  return jsonb_build_object(
    'ok', true,
    'signed_at', r.signed_at,
    'signer_name', r.signer_name
  );
end;
$$;

grant execute on function public.drone_create_shared_quote(jsonb, text, int) to anon, authenticated;
grant execute on function public.drone_get_shared_quote(uuid) to anon, authenticated;
grant execute on function public.drone_sign_shared_quote(uuid, text, text, boolean) to anon, authenticated;
