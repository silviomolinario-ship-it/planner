-- Projetos: rode uma vez no SQL Editor do Supabase

create table if not exists prj_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  start_date date not null,
  created_at timestamptz not null default now()
);

create table if not exists prj_activities (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references prj_projects(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  parent_id uuid references prj_activities(id) on delete cascade,
  predecessor_id uuid references prj_activities(id) on delete set null,
  position int not null default 0,
  name text not null,
  start_date date,
  end_date date,
  duration_days int not null default 1,
  progress int not null default 0,
  planner_event_id uuid,
  created_at timestamptz not null default now()
);

alter table prj_projects enable row level security;
alter table prj_activities enable row level security;

drop policy if exists "own projects" on prj_projects;
create policy "own projects" on prj_projects for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own activities" on prj_activities;
create policy "own activities" on prj_activities for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Vínculo da tarefa do Planner com a atividade do projeto
alter table planner_events add column if not exists activity_id uuid;
