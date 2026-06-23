create table if not exists public.disaster_messages (
  sn text primary key,
  sent_at timestamptz not null,
  message text not null,
  region_text text not null,
  region_tokens jsonb not null default '[]'::jsonb,
  emergency_level text not null,
  disaster_type text not null,
  source text not null,
  raw jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.push_subscriptions (
  endpoint text primary key,
  subscription jsonb not null,
  created_at timestamptz not null default now()
);
