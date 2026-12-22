-- Löwenherz Datenbank-Reparatur 001 🦁 n ❤️
-- Kurz und deutsch: Besitzer dazu, Depot und Gold dazu, größere Geld-Felder.
-- Sicher: nur hinzufügen, nichts löschen.

-- 1) Besitzer bei Häusern und Konten
alter table property add column if not exists owner_id uuid references app_user(id);
alter table financial_account add column if not exists owner_id uuid references app_user(id);
create index if not exists idx_property_owner on property(owner_id);
create index if not exists idx_account_owner on financial_account(owner_id);

-- 2) Größere Geld-Felder (Platz für sehr große Zahlen)
alter table property alter column purchase_price type numeric(30,2);
alter table unit alter column asking_price type numeric(30,2);
alter table unit alter column rent_monthly type numeric(30,2);
alter table lease alter column rent_monthly type numeric(30,2);
alter table transaction_entry alter column amount type numeric(30,4);

-- 3) Depot-Tabelle für die Große Löwenherz-Bilanz
create table if not exists depot (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references app_user(id),
  name text not null unique,
  institution text,
  currency char(3) not null default 'EUR',
  cash_amount numeric(30,2) not null default 0,
  source text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists depot_position (
  id uuid primary key default gen_random_uuid(),
  depot_id uuid not null references depot(id) on delete cascade,
  name text not null,
  isin text,
  quantity numeric(30,6),
  price numeric(30,6),
  value_amount numeric(30,2),
  purchase_amount numeric(30,2),
  currency char(3) not null default 'EUR',
  overlaps_with text,
  source text,
  created_at timestamptz not null default now(),
  unique(depot_id, name)
);

-- 4) Gold-Reserve
create table if not exists gold_reserve (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references app_user(id),
  name text not null,
  fineness text not null default '999',
  weight_grams numeric(30,3) not null,
  price_per_gram numeric(20,4),
  value_amount numeric(30,2),
  overlaps_with text,
  source text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Grundsatz: keine Doppelzählung. overlaps_with zeigt, was schon gezählt ist.
