-- Defense-in-depth: revoke direct PostgREST access for anon/authenticated on
-- service-role-backed PII tables. RLS default-deny already blocks rows when
-- enabled; REVOKE prevents accidental exposure if a permissive policy is added
-- or RLS is misconfigured later.
--
-- App code must continue to use the service role for these tables.
-- Missing tables are skipped (to_regclass null).

do $$
declare
  t text;
  tables text[] := array[
    'beta_code_requests',
    'beta_warm_joins',
    'waitlist_signups',
    'careers_applications',
    'careers_interview_rounds',
    'careers_interview_scorecards',
    'head_lead_applications',
    'head_beta_leads',
    'head_lead_payouts',
    'head_lead_hour_logs',
    'esi_people',
    'esi_people_events',
    'esi_people_onboarding_items',
    'esi_team_admins',
    'beta_intro_bookings',
    'beta_host_calendar_tokens',
    'beta_booking_prep',
    'sales_inquiries',
    'integration_credentials',
    'invite_codes',
    'landing_analytics_events',
    'app_page_views',
    'esi_company_expenses',
    'esi_fundraising_milestones',
    'esi_company_revenue',
    'beta_tester_profiles',
    'beta_engagement_snapshots',
    'admin_access_events',
    'program_issues',
    'program_issue_comments',
    'program_issue_events',
    'program_issue_emails',
    'program_prompt_sends',
    'program_checkins',
    'program_hours_logs',
    'program_miniapp_grants',
    'legal_acceptances'
  ];
begin
  foreach t in array tables
  loop
    if to_regclass('public.' || t) is not null then
      execute format('revoke all on table public.%I from anon, authenticated', t);
      execute format(
        'grant select, insert, update, delete on table public.%I to service_role',
        t
      );
    end if;
  end loop;
end $$;
