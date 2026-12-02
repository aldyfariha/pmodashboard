create table if not exists public.app_users (
  user_id text primary key,
  email text not null unique,
  username text not null unique,
  password_hash text not null default '',
  first_name text not null,
  last_name text not null default '',
  role text not null check (role in ('Admin', 'Project Admin', 'Project Manager', 'Guest')),
  status text not null default 'Active' check (status in ('Active', 'Disabled')),
  avatar_color text not null default '#075e53',
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);

create table if not exists public.app_sessions (
  token text primary key,
  user_id text not null references public.app_users(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists idx_app_sessions_user_id on public.app_sessions(user_id);
create index if not exists idx_app_sessions_expires_at on public.app_sessions(expires_at);

create table if not exists public.projects (
  project_id text primary key,
  project_name text not null unique,
  client_name text not null,
  category text not null default 'External Project',
  service_type text not null default 'Implementation',
  template_type text not null check (template_type in ('QA_DELIVERY', 'IMPLEMENTATION', 'INTERNAL_PRODUCT')),
  pmo_user_id text references public.app_users(user_id) on delete set null,
  horizon_start date not null,
  horizon_end date not null,
  status text not null default 'Open' check (status in ('Open', 'On Hold', 'Archived')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_projects_pmo_user_id on public.projects(pmo_user_id);
create index if not exists idx_projects_status on public.projects(status);

create table if not exists public.project_pmo_history (
  history_id text primary key,
  project_id text not null references public.projects(project_id) on delete cascade,
  pmo_user_id text not null references public.app_users(user_id) on delete restrict,
  effective_from date not null,
  effective_to date,
  handover_note text not null default '',
  created_by text not null default '',
  created_at timestamptz not null default now(),
  unique (project_id, effective_from)
);
create index if not exists idx_pmo_history_project_from on public.project_pmo_history(project_id, effective_from);
create index if not exists idx_pmo_history_pmo_user_id on public.project_pmo_history(pmo_user_id);

create table if not exists public.requests (
  request_id text primary key,
  project_id text not null references public.projects(project_id) on delete cascade,
  title text not null,
  origin_year integer not null,
  active_years text not null default '',
  quarter text not null default 'Q1',
  batch_month text not null default '',
  is_carryover boolean not null default false,
  out_of_horizon boolean not null default false,
  plan_start date not null,
  plan_end date not null,
  plan_duration_days integer,
  actual_start date,
  actual_end date,
  actual_duration_days integer,
  progress_pct integer not null default 0 check (progress_pct >= 0 and progress_pct <= 100),
  expected_progress_pct integer,
  test_status text not null default 'Not Started Yet',
  project_status_auto text not null default 'NOT STARTED',
  project_health_auto text not null default 'UNASSESSED',
  delivery_time_status text not null default 'Undefined',
  nodin_number text not null default '',
  nodin_date date,
  promised_date date,
  features_count integer not null default 0,
  test_cases_count integer not null default 0,
  platform text not null default '',
  test_type text not null default '',
  rfc_itr_nodin text not null default '',
  rfc_itr_date date,
  classification text not null default '',
  milestone_link text not null default '',
  remarks_issues text not null default '',
  source_sheet_ref text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_requests_project_id on public.requests(project_id);
create index if not exists idx_requests_origin_year on public.requests(origin_year);
create index if not exists idx_requests_plan_start on public.requests(plan_start);
create index if not exists idx_requests_test_status on public.requests(test_status);

create table if not exists public.app_configs (
  config_key text primary key,
  config_value text not null,
  category text not null default 'System',
  description text not null default ''
);

create table if not exists public.activity_logs (
  log_id bigint generated always as identity primary key,
  timestamp_wib timestamptz not null default now(),
  actor_email text not null default '',
  actor_name text not null default '',
  entity_type text not null,
  entity_id text not null,
  action text not null,
  summary text not null default ''
);
create index if not exists idx_activity_logs_ts on public.activity_logs(timestamp_wib desc);

alter table public.app_users enable row level security;
alter table public.app_sessions enable row level security;
alter table public.projects enable row level security;
alter table public.project_pmo_history enable row level security;
alter table public.requests enable row level security;
alter table public.app_configs enable row level security;
alter table public.activity_logs enable row level security;

revoke all on public.app_users from anon, authenticated;
revoke all on public.app_sessions from anon, authenticated;
revoke all on public.projects from anon, authenticated;
revoke all on public.project_pmo_history from anon, authenticated;
revoke all on public.requests from anon, authenticated;
revoke all on public.app_configs from anon, authenticated;
revoke all on public.activity_logs from anon, authenticated;
