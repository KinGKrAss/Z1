-- Löwenherz Datenbank-Reparatur 002: KI-Schicht 🦁 n ❤️
-- Kurz und deutsch: Gespräche, Aufgaben und Prüf-Protokoll für Zoë, Luna und Löwenherz.
-- Sicher: nur hinzufügen, nichts löschen.

create table if not exists ki_gespraech (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references app_user(id),
  agent text not null default 'zoe',
  titel text,
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now()
);

create table if not exists ki_nachricht (
  id uuid primary key default gen_random_uuid(),
  gespraech_id uuid not null references ki_gespraech(id) on delete cascade,
  rolle text not null,
  inhalt text not null,
  herkunft text,
  erstellt_am timestamptz not null default now()
);
create index if not exists idx_ki_nachricht_gespraech on ki_nachricht(gespraech_id, erstellt_am);

create table if not exists ki_aufgabe (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references app_user(id),
  agent text not null,
  titel text not null,
  status text not null default 'offen',
  ergebnis text,
  erstellt_am timestamptz not null default now(),
  geaendert_am timestamptz not null default now()
);
create index if not exists idx_ki_aufgabe_status on ki_aufgabe(status, erstellt_am desc);

create table if not exists ki_pruef_protokoll (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references app_user(id),
  agent text not null,
  aktion text not null,
  modell text,
  erfolg boolean not null default false,
  details jsonb not null default '{}'::jsonb,
  erstellt_am timestamptz not null default now()
);
create index if not exists idx_ki_protokoll_zeit on ki_pruef_protokoll(erstellt_am desc);

-- Grundsatz: nur mit Herkunft speichern, Wahrheit vor Zustimmung.
