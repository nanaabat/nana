-- OOO Constraint/Review/Outcome contract for consequence-aware time machine.

alter table public.ooo_events
  add column if not exists confidence_status text not null default 'confirmed'
    check (confidence_status in ('confirmed','inferred','uncertain','conflicting')),
  add column if not exists ambiguity_note text null,
  add column if not exists change_unit_type text null,
  add column if not exists change_unit_label text null;

create table if not exists public.ooo_constraints (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  state_id uuid null references public.states(id) on delete set null,
  constraint_type text not null,
  title text not null,
  description text null,
  value_json jsonb not null default '{}'::jsonb,
  severity text not null default 'medium' check (severity in ('low','medium','high','critical')),
  source text not null default 'human' check (source in ('human','system','agent')),
  active boolean not null default true,
  created_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ooo_constraints_project_active
  on public.ooo_constraints(project_id, active, updated_at desc);
create index if not exists idx_ooo_constraints_project_type
  on public.ooo_constraints(project_id, constraint_type, updated_at desc);

create table if not exists public.ooo_event_assessments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  event_id uuid not null references public.ooo_events(id) on delete cascade,
  perspective text not null check (perspective in ('architect','engineer','client','artist','producer','manufacturing','system','agent','other')),
  concern_class text not null check (concern_class in ('aesthetic','functional','performance','cost','manufacturability','emotional','safety','schedule','other')),
  sentiment text not null check (sentiment in ('positive','neutral','negative','mixed')),
  confidence_status text not null default 'inferred' check (confidence_status in ('confirmed','inferred','uncertain','conflicting')),
  summary text not null,
  details jsonb not null default '{}'::jsonb,
  author_user_id uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_ooo_event_assessments_project_event
  on public.ooo_event_assessments(project_id, event_id, created_at desc);

create table if not exists public.ooo_outcomes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  source_event_id uuid null references public.ooo_events(id) on delete set null,
  source_state_id uuid null references public.states(id) on delete set null,
  outcome_type text not null check (outcome_type in ('success','failure','regression','blocked','rollback','adopted','rejected')),
  impact_scope text not null check (impact_scope in ('geometry','performance','cost','schedule','safety','experience','manufacturing','other')),
  severity text not null default 'medium' check (severity in ('low','medium','high','critical')),
  confidence_status text not null default 'inferred' check (confidence_status in ('confirmed','inferred','uncertain','conflicting')),
  summary text not null,
  details jsonb not null default '{}'::jsonb,
  created_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_ooo_outcomes_project_created
  on public.ooo_outcomes(project_id, created_at desc);
create index if not exists idx_ooo_outcomes_project_type
  on public.ooo_outcomes(project_id, outcome_type, created_at desc);

create table if not exists public.ooo_narrative_episodes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  start_event_id uuid null references public.ooo_events(id) on delete set null,
  end_event_id uuid null references public.ooo_events(id) on delete set null,
  phase text not null check (phase in ('exploration','convergence','detailing','validation','release','regression')),
  title text not null,
  summary text not null,
  confidence_status text not null default 'inferred' check (confidence_status in ('confirmed','inferred','uncertain','conflicting')),
  created_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_ooo_episodes_project_created
  on public.ooo_narrative_episodes(project_id, created_at desc);

alter table public.ooo_constraints enable row level security;
alter table public.ooo_event_assessments enable row level security;
alter table public.ooo_outcomes enable row level security;
alter table public.ooo_narrative_episodes enable row level security;

drop policy if exists "Users can read own ooo constraints" on public.ooo_constraints;
create policy "Users can read own ooo constraints"
  on public.ooo_constraints for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (select 1 from public.project_collaborators c where c.project_id = p.id and c.user_id = auth.uid())
        )
    )
  );

drop policy if exists "Users can write own ooo constraints" on public.ooo_constraints;
create policy "Users can write own ooo constraints"
  on public.ooo_constraints for all
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid() and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid() and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  );

drop policy if exists "Users can read own ooo event assessments" on public.ooo_event_assessments;
create policy "Users can read own ooo event assessments"
  on public.ooo_event_assessments for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (select 1 from public.project_collaborators c where c.project_id = p.id and c.user_id = auth.uid())
        )
    )
  );

drop policy if exists "Users can write own ooo event assessments" on public.ooo_event_assessments;
create policy "Users can write own ooo event assessments"
  on public.ooo_event_assessments for all
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid() and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid() and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  );

drop policy if exists "Users can read own ooo outcomes" on public.ooo_outcomes;
create policy "Users can read own ooo outcomes"
  on public.ooo_outcomes for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (select 1 from public.project_collaborators c where c.project_id = p.id and c.user_id = auth.uid())
        )
    )
  );

drop policy if exists "Users can write own ooo outcomes" on public.ooo_outcomes;
create policy "Users can write own ooo outcomes"
  on public.ooo_outcomes for all
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid() and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid() and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  );

drop policy if exists "Users can read own ooo narrative episodes" on public.ooo_narrative_episodes;
create policy "Users can read own ooo narrative episodes"
  on public.ooo_narrative_episodes for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (select 1 from public.project_collaborators c where c.project_id = p.id and c.user_id = auth.uid())
        )
    )
  );

drop policy if exists "Users can write own ooo narrative episodes" on public.ooo_narrative_episodes;
create policy "Users can write own ooo narrative episodes"
  on public.ooo_narrative_episodes for all
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid() and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.owner_id = auth.uid()
          or exists (
            select 1 from public.project_collaborators c
            where c.project_id = p.id and c.user_id = auth.uid() and c.role in ('maintainer','reviewer','contributor')
          )
        )
    )
  );

drop trigger if exists set_ooo_constraints_updated_at on public.ooo_constraints;
create trigger set_ooo_constraints_updated_at
  before update on public.ooo_constraints
  for each row execute function public.set_updated_at();

