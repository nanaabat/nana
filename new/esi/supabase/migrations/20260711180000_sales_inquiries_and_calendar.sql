-- Sales inquiries (contact-sales) + sales_demo booking kind on shared calendar.

create table if not exists public.sales_inquiries (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  company text,
  topic text not null,
  message text,
  status text not null default 'new'
    check (status in ('new', 'slots_sent', 'booked', 'declined', 'closed')),
  priority text not null default 'normal'
    check (priority in ('normal', 'high')),
  book_token text not null unique,
  booking_id uuid references public.beta_intro_bookings(id) on delete set null,
  admin_notes text,
  received_email_sent_at timestamptz,
  slots_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sales_inquiries_email_len check (char_length(email) between 3 and 200),
  constraint sales_inquiries_company_len check (company is null or char_length(company) <= 200),
  constraint sales_inquiries_topic_len check (char_length(topic) between 1 and 64),
  constraint sales_inquiries_message_len check (message is null or char_length(message) <= 4000),
  constraint sales_inquiries_notes_len check (admin_notes is null or char_length(admin_notes) <= 4000),
  constraint sales_inquiries_token_len check (char_length(book_token) between 16 and 128)
);

create index if not exists idx_sales_inquiries_email
  on public.sales_inquiries (lower(email));

create index if not exists idx_sales_inquiries_created
  on public.sales_inquiries (created_at desc);

create index if not exists idx_sales_inquiries_status
  on public.sales_inquiries (status, created_at desc);

create index if not exists idx_sales_inquiries_book_token
  on public.sales_inquiries (book_token);

alter table public.sales_inquiries enable row level security;

alter table public.beta_intro_bookings
  drop constraint if exists beta_intro_bookings_kind_check;

alter table public.beta_intro_bookings
  add constraint beta_intro_bookings_kind_check
  check (booking_kind in (
    'intro',
    'office',
    'careers_interview',
    'head_lead_screen',
    'sales_demo'
  ));
