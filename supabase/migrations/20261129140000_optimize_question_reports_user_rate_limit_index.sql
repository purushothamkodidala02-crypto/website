-- Performance optimization for student question reporting rate limit lookups
create index if not exists idx_question_reports_user_created
  on public.question_reports(user_id, created_at desc);
