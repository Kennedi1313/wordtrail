begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(13);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  (
    '10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
    'wordtrail-admin-test@example.invalid', '', now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now()
  ),
  (
    '10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated',
    'wordtrail-member-test@example.invalid', '', now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now()
  ),
  (
    '10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated',
    'wordtrail-outsider-test@example.invalid', '', now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now()
  );

insert into public.wordtrail_clubs (id, name, invite_code, book_title, created_by)
values (
  '20000000-0000-4000-8000-000000000001', 'Security test club', 'SECURITY123',
  'Ainda não definido', '10000000-0000-4000-8000-000000000001'
);
insert into public.wordtrail_club_members (club_id, user_id, role)
values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'admin'),
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'member');

select ok(
  not has_table_privilege('authenticated', 'public.wordtrail_clubs', 'INSERT'),
  'authenticated users cannot insert clubs directly'
);
select ok(
  not has_table_privilege('authenticated', 'public.wordtrail_club_members', 'INSERT'),
  'authenticated users cannot insert memberships directly'
);
select ok(
  not has_column_privilege('authenticated', 'public.wordtrail_club_members', 'role', 'UPDATE'),
  'authenticated users cannot change a membership role'
);
select ok(
  has_column_privilege('authenticated', 'public.wordtrail_club_members', 'pages_read', 'UPDATE'),
  'members retain permission to update their reading progress'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select throws_ok(
  $$update public.wordtrail_club_members set role = 'admin'
    where club_id = '20000000-0000-4000-8000-000000000001'
      and user_id = '10000000-0000-4000-8000-000000000002'$$,
  '42501', 'permission denied for table wordtrail_club_members',
  'a member cannot promote themselves to admin'
);
select throws_ok(
  $$insert into public.wordtrail_club_members (club_id, user_id, role)
    values ('20000000-0000-4000-8000-000000000001',
      '10000000-0000-4000-8000-000000000003', 'member')$$,
  '42501', 'permission denied for table wordtrail_club_members',
  'a user cannot join a club by inserting a membership directly'
);
select is(
  (select count(*) from public.wordtrail_clubs
    where id = '20000000-0000-4000-8000-000000000001'),
  1::bigint,
  'a club member can view their club'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select throws_ok(
  $$select public.join_wordtrail_club('MISSING123')$$,
  'P0002', 'club not found',
  'joining without a valid invitation is rejected'
);
select is(
  (select count(*) from public.wordtrail_clubs
    where id = '20000000-0000-4000-8000-000000000001'),
  0::bigint,
  'a user outside the club cannot read it'
);
select lives_ok(
  $$select public.join_wordtrail_club('SECURITY123')$$,
  'a valid invitation lets an outsider join through the RPC'
);
select is(
  (select count(*) from public.wordtrail_club_members
    where club_id = '20000000-0000-4000-8000-000000000001'
      and user_id = auth.uid() and role = 'member'),
  1::bigint,
  'joining through an invitation creates a regular member'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select lives_ok(
  $$select public.create_wordtrail_club('Atomic test club')$$,
  'club creation RPC completes for an authenticated owner'
);
select is(
  (select count(*) from public.wordtrail_clubs c
    join public.wordtrail_club_members m on m.club_id = c.id
    where c.name = 'Atomic test club'
      and m.user_id = auth.uid()
      and m.role = 'admin'),
  1::bigint,
  'club and admin membership are created together'
);

select * from finish();
rollback;
