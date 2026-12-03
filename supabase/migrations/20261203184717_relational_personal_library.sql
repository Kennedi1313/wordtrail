-- Archive the record store for reconciliation. Legacy snapshot consent remains in place.
create schema if not exists wordtrail_private;
revoke all on schema wordtrail_private from public, anon, authenticated;
alter table public.wordtrail_records set schema wordtrail_private;

create table public.books (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text,
  title text not null,
  author text,
  total_pages int,
  current_page int,
  created_at timestamptz,
  updated_at timestamptz,
  language text,
  primary key (user_id, id)
);
create table public.words (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text,
  term text not null,
  normalized text not null,
  definition text,
  definition_source text,
  translation text,
  translation_options jsonb,
  translation_source text,
  examples text[],
  usage_labels text[],
  etymology text,
  inflections text[],
  related_words text[],
  part_of_speech text,
  phonetic text,
  audio text,
  lookups int,
  first_searched_at timestamptz,
  last_searched_at timestamptz,
  created_at timestamptz,
  last_correct_at timestamptz,
  last_reviewed_at timestamptz,
  next_review_at timestamptz,
  interval_days int,
  correct_streak int,
  primary key (user_id, normalized)
);
create table public.reading_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text,
  book_id text,
  title text,
  pages int,
  note text,
  started_at timestamptz,
  ended_at timestamptz,
  seconds int,
  active boolean,
  paused_at timestamptz,
  date date,
  duration_seconds int,
  minutes int,
  created_at timestamptz,
  word_snapshots jsonb,
  pending_words jsonb,
  is_current boolean not null,
  foreign key (user_id, book_id) references public.books(user_id, id) on delete set null (book_id),
  primary key (user_id, id)
);
create table public.user_settings (
  user_id uuid not null references auth.users(id) on delete cascade,
  daily_goal int,
  theme text,
  primary key (user_id)
);

create unique index reading_sessions_one_current on public.reading_sessions(user_id) where is_current;
create index words_review_schedule on public.words(user_id, next_review_at) where nullif(trim(definition),'') is not null;
create table public.reading_lookups (
  user_id uuid not null, session_id text not null, position integer not null,
  normalized text not null, term text not null, looked_up_at timestamptz, was_known boolean, definition text,
  primary key(user_id,session_id,position),
  foreign key(user_id,session_id) references public.reading_sessions(user_id,id) on delete cascade
);
-- Lookup terms survive vocabulary deletion and may precede saving the word.
alter table public.books enable row level security;
revoke all on public.books from public, anon, authenticated;
grant select on public.books to authenticated;
create policy read_own on public.books for select to authenticated using (user_id=(select auth.uid()));
alter table public.words enable row level security;
revoke all on public.words from public, anon, authenticated;
grant select on public.words to authenticated;
create policy read_own on public.words for select to authenticated using (user_id=(select auth.uid()));
alter table public.reading_sessions enable row level security;
revoke all on public.reading_sessions from public, anon, authenticated;
grant select on public.reading_sessions to authenticated;
create policy read_own on public.reading_sessions for select to authenticated using (user_id=(select auth.uid()));
alter table public.user_settings enable row level security;
revoke all on public.user_settings from public, anon, authenticated;
grant select on public.user_settings to authenticated;
create policy read_own on public.user_settings for select to authenticated using (user_id=(select auth.uid()));
alter table public.reading_lookups enable row level security;
revoke all on public.reading_lookups from public, anon, authenticated;
grant select on public.reading_lookups to authenticated;
create policy read_own on public.reading_lookups for select to authenticated using (user_id=(select auth.uid()));

-- Compatibility projection for open clients. All durable fields live in typed tables.
create view public.wordtrail_records with (security_invoker=true) as
select records.*, null::timestamptz as updated_at from (
select s.user_id, 'book' as kind, s.id as record_id,
  jsonb_strip_nulls(jsonb_build_object(
    'id', s.id,
    'title', s.title,
    'author', s.author,
    'totalPages', s.total_pages,
    'currentPage', s.current_page,
    'createdAt', s.created_at,
    'updatedAt', s.updated_at,
    'language', s.language)) as data
from public.books s
union all
select s.user_id, 'word' as kind, s.normalized as record_id,
  jsonb_strip_nulls(jsonb_build_object(
    'id', s.id,
    'term', s.term,
    'normalized', s.normalized,
    'definition', s.definition,
    'definitionSource', s.definition_source,
    'translation', s.translation, 'translationOptions', s.translation_options, 'translationSource', s.translation_source,
    'examples', s.examples,
    'usageLabels', s.usage_labels,
    'etymology', s.etymology,
    'inflections', s.inflections,
    'relatedWords', s.related_words,
    'partOfSpeech', s.part_of_speech,
    'phonetic', s.phonetic,
    'audio', s.audio,
    'lookups', s.lookups,
    'firstSearchedAt', s.first_searched_at,
    'lastSearchedAt', s.last_searched_at,
    'createdAt', s.created_at,
    'lastCorrectAt', s.last_correct_at,
    'lastReviewedAt', s.last_reviewed_at,
    'dueAt', s.next_review_at,
    'intervalDays', s.interval_days,
    'correctStreak', s.correct_streak, 'lookupAggregateVersion', 1)) as data
from public.words s
union all
select s.user_id, case when s.is_current then 'active_session' else 'session' end as kind, case when s.is_current then 'active' else s.id end as record_id,
  jsonb_strip_nulls(jsonb_build_object(
    'id', s.id,
    'bookId', s.book_id,
    'title', s.title,
    'pages', s.pages,
    'note', s.note,
    'startedAt', s.started_at,
    'endedAt', s.ended_at,
    'seconds', s.seconds,
    'active', s.active,
    'pausedAt', s.paused_at,
    'date', s.date,
    'durationSeconds', s.duration_seconds,
    'minutes', s.minutes,
    'createdAt', s.created_at,
    
    'pendingWords', s.pending_words, 'lookups', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'normalized', l.normalized, 'term', l.term, 'at', l.looked_up_at,
        'wasKnown', l.was_known, 'definition', l.definition)) order by l.position)
      from public.reading_lookups l where l.user_id=s.user_id and l.session_id=s.id), '[]'::jsonb))) || case when s.word_snapshots is null then '{}'::jsonb else jsonb_build_object('wordSnapshots',s.word_snapshots) end as data
from public.reading_sessions s
union all
select s.user_id, 'settings' as kind, 'settings' as record_id,
  jsonb_strip_nulls(jsonb_build_object(
    'dailyGoal', s.daily_goal,
    'theme', s.theme)) as data
from public.user_settings s
) records;
revoke all on public.wordtrail_records from public, anon, authenticated;
grant select on public.wordtrail_records to authenticated;

create function wordtrail_private.write_record(owner uuid, kind text, d jsonb) returns void
language plpgsql set search_path='' as $$
begin
  if kind='book' then
    insert into public.books (user_id, id, title, author, total_pages, current_page, created_at, updated_at, language)
    values (owner,
      d->>'id',
      d->>'title',
      d->>'author',
      (d->>'totalPages')::int,
      (d->>'currentPage')::int,
      (d->>'createdAt')::timestamptz,
      (d->>'updatedAt')::timestamptz,
      d->>'language')
    on conflict (user_id, id) do update set
      title = excluded.title,
      author = excluded.author,
      total_pages = excluded.total_pages,
      current_page = excluded.current_page,
      created_at = excluded.created_at,
      updated_at = excluded.updated_at,
      language = excluded.language;
  elsif kind='word' then
    insert into public.words (user_id, id, term, normalized, definition, definition_source, translation, translation_options, translation_source, examples, usage_labels, etymology, inflections, related_words, part_of_speech, phonetic, audio, lookups, first_searched_at, last_searched_at, created_at, last_correct_at, last_reviewed_at, next_review_at, interval_days, correct_streak)
    values (owner,
      d->>'id',
      d->>'term',
      lower(trim(coalesce(d->>'normalized',d->>'term'))),
      d->>'definition',
      d->>'definitionSource', d->>'translation', d->'translationOptions', d->>'translationSource',
      case when jsonb_typeof(d->'examples')='array' then array(select jsonb_array_elements_text(d->'examples')) end,
      case when jsonb_typeof(d->'usageLabels')='array' then array(select jsonb_array_elements_text(d->'usageLabels')) end,
      d->>'etymology',
      case when jsonb_typeof(d->'inflections')='array' then array(select jsonb_array_elements_text(d->'inflections')) end,
      case when jsonb_typeof(d->'relatedWords')='array' then array(select jsonb_array_elements_text(d->'relatedWords')) end,
      d->>'partOfSpeech',
      d->>'phonetic',
      d->>'audio',
      coalesce((d->>'lookups')::integer,0),
      (d->>'firstSearchedAt')::timestamptz,
      (d->>'lastSearchedAt')::timestamptz,
      (d->>'createdAt')::timestamptz,
      (d->>'lastCorrectAt')::timestamptz,
      (d->>'lastReviewedAt')::timestamptz,
      (d->>'dueAt')::timestamptz,
      (d->>'intervalDays')::int,
      (d->>'correctStreak')::int)
    on conflict (user_id, normalized) do update set
      id = excluded.id,
      term = excluded.term,
      definition = excluded.definition,
      definition_source = excluded.definition_source,
      translation = coalesce(excluded.translation,words.translation),
      translation_options = coalesce(excluded.translation_options,words.translation_options),
      translation_source = coalesce(excluded.translation_source,words.translation_source),
      examples = excluded.examples,
      usage_labels = excluded.usage_labels,
      etymology = excluded.etymology,
      inflections = excluded.inflections,
      related_words = excluded.related_words,
      part_of_speech = excluded.part_of_speech,
      phonetic = excluded.phonetic,
      audio = excluded.audio,
      lookups = excluded.lookups,
      first_searched_at = excluded.first_searched_at,
      last_searched_at = excluded.last_searched_at,
      created_at = excluded.created_at,
      last_correct_at = greatest(words.last_correct_at, excluded.last_correct_at),
      last_reviewed_at = greatest(words.last_reviewed_at, excluded.last_reviewed_at),
      next_review_at = excluded.next_review_at,
      interval_days = excluded.interval_days,
      correct_streak = excluded.correct_streak;
  elsif kind in ('session','active_session') then
    insert into public.reading_sessions (user_id, id, book_id, title, pages, note, started_at, ended_at, seconds, active, paused_at, date, duration_seconds, minutes, created_at, word_snapshots, pending_words, is_current)
    values (owner,
      d->>'id',
      (select b.id from public.books b where b.user_id=owner and b.id=d->>'bookId'),
      d->>'title',
      (d->>'pages')::int,
      d->>'note',
      (d->>'startedAt')::timestamptz,
      (d->>'endedAt')::timestamptz,
      (d->>'seconds')::int,
      (d->>'active')::boolean,
      (d->>'pausedAt')::timestamptz,
      (d->>'date')::date,
      (d->>'durationSeconds')::int,
      (d->>'minutes')::int,
      (d->>'createdAt')::timestamptz,
      case when kind='active_session' then d->'wordSnapshots' end,
      case when kind='active_session' then d->'pendingWords' end,
      kind='active_session')
    on conflict (user_id, id) do update set
      book_id = excluded.book_id,
      title = excluded.title,
      pages = excluded.pages,
      note = excluded.note,
      started_at = excluded.started_at,
      ended_at = excluded.ended_at,
      seconds = excluded.seconds,
      active = excluded.active,
      paused_at = excluded.paused_at,
      date = excluded.date,
      duration_seconds = excluded.duration_seconds,
      minutes = excluded.minutes,
      created_at = excluded.created_at,
      word_snapshots = excluded.word_snapshots,
      pending_words = excluded.pending_words,
      is_current = excluded.is_current;
    delete from public.reading_lookups where user_id=owner and session_id=d->>'id';
    insert into public.reading_lookups(user_id, session_id, position, normalized, term, looked_up_at, was_known, definition)
    select owner, d->>'id', position, coalesce(l->>'normalized',lower(trim(l->>'term'))), l->>'term',
      (l->>'at')::timestamptz, (l->>'wasKnown')::boolean, l->>'definition'
    from jsonb_array_elements(d->'lookups') with ordinality as e(l,position);
  elsif kind='settings' then
    insert into public.user_settings (user_id, daily_goal, theme)
    values (owner,
      (d->>'dailyGoal')::int,
      d->>'theme')
    on conflict (user_id) do update set
      daily_goal = excluded.daily_goal,
      theme = excluded.theme;
  elsif kind='review' then
    update public.words set last_reviewed_at=greatest(last_reviewed_at,(d->>'at')::timestamptz),
      last_correct_at=case when (d->>'correct')::boolean then greatest(last_correct_at,(d->>'at')::timestamptz) else last_correct_at end
    where user_id=owner and normalized=lower(trim(d->>'term'));
  else raise exception 'invalid record kind';
  end if;
end;
$$;
revoke all on function wordtrail_private.write_record(uuid,text,jsonb) from public, anon, authenticated;

-- Prefer the aggregate record when a legacy word has multiple identities.
do $$
declare r record;
begin
  for r in select user_id,kind,data from wordtrail_private.wordtrail_records
    where kind not in ('word','review') order by case kind when 'book' then 0 else 1 end
  loop perform wordtrail_private.write_record(r.user_id,r.kind,r.data); end loop;
  for r in
    with candidates as (
      select *, lower(trim(coalesce(data->>'normalized',data->>'term'))) as norm
      from wordtrail_private.wordtrail_records where kind='word'
    ), grouped as (
      select *, sum(coalesce((data->>'lookups')::int,0)) over w as searches,
        min(data->>'firstSearchedAt') over w as first_search, max(data->>'lastSearchedAt') over w as last_search,
        first_value(data->>'definition') over (partition by user_id,norm order by length(coalesce(data->>'definition','')) desc) as definition
      from candidates window w as (partition by user_id,norm)
    )
    select distinct on (user_id,norm) user_id,
      case when record_id=norm and data->>'lookupAggregateVersion'='1' then data
      else data || jsonb_strip_nulls(jsonb_build_object('lookups', searches, 'definition', definition,
        'firstSearchedAt',first_search,'lastSearchedAt',last_search)) end as data
    from grouped order by user_id,norm,(record_id=norm and data->>'lookupAggregateVersion'='1') desc nulls last, updated_at desc
  loop perform wordtrail_private.write_record(r.user_id,'word',r.data); end loop;
  for r in select user_id,data from wordtrail_private.wordtrail_records where kind='review'
  loop perform wordtrail_private.write_record(r.user_id,'review',r.data); end loop;
end;
$$;

create or replace function public.apply_wordtrail_record_changes(changes jsonb)
returns bigint language plpgsql security definer set search_path='' as $$
declare owner uuid := auth.uid(); c jsonb; k text; key text; version_after bigint;
begin
  if owner is null then raise exception 'authentication required' using errcode='42501'; end if;
  if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes)>5000 then raise exception 'invalid changes'; end if;
  insert into public.wordtrail_sync_versions(user_id,version) values(owner,1)
    on conflict(user_id) do update set version=wordtrail_sync_versions.version+1 returning version into version_after;
  for c in select value from jsonb_array_elements(changes) loop
    k:=c->>'kind'; key:=c->>'record_id';
    if c->>'operation'='upsert' then perform wordtrail_private.write_record(owner,k,c->'data');
    elsif c->>'operation'='delete_word' then delete from public.words where user_id=owner and normalized=lower(trim(c->>'normalized'));
    elsif c->>'operation'='delete' then
      case k when 'book' then delete from public.books where user_id=owner and id=key;
      when 'session' then delete from public.reading_sessions where user_id=owner and id=key and not is_current;
      when 'active_session' then delete from public.reading_sessions where user_id=owner and is_current;
      when 'word' then delete from public.words where user_id=owner and normalized=key;
      when 'settings' then delete from public.user_settings where user_id=owner;
      when 'review' then null;
      else raise exception 'invalid delete kind'; end case;
    else raise exception 'invalid change'; end if;
  end loop;
  return version_after;
end;
$$;

-- Preserve outstanding legacy import decisions, exposing only the caller's snapshot.
alter table public.wordtrail_user_data set schema wordtrail_private;
create function public.wordtrail_legacy_snapshot()
returns table(user_id uuid, data jsonb, updated_at timestamptz)
language sql stable security definer set search_path='' as $$
  select s.user_id,s.data,s.updated_at from wordtrail_private.wordtrail_user_data s
  where s.user_id=(select auth.uid())
$$;
revoke all on function public.wordtrail_legacy_snapshot() from public, anon;
grant execute on function public.wordtrail_legacy_snapshot() to authenticated;
create view public.wordtrail_user_data with (security_invoker=true) as
select * from public.wordtrail_legacy_snapshot();
revoke all on public.wordtrail_user_data from public, anon, authenticated;
grant select on public.wordtrail_user_data to authenticated;

-- Return a consistent library snapshot without PostgREST row pagination.
create function public.read_wordtrail_library() returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'words', coalesce(jsonb_agg(data order by record_id) filter(where kind='word'),'[]'),
    'books', coalesce(jsonb_agg(data order by record_id) filter(where kind='book'),'[]'),
    'readingSessions', coalesce(jsonb_agg(data order by data->>'startedAt' desc) filter(where kind='session'),'[]'),
    'activeReadingSession', (jsonb_agg(data) filter(where kind='active_session'))->0,
    'settings', (jsonb_agg(data) filter(where kind='settings'))->0,
    'hasRecords', count(*)>0
  ) from public.wordtrail_records where user_id=(select auth.uid())
$$;
revoke all on function public.read_wordtrail_library() from public, anon;
grant execute on function public.read_wordtrail_library() to authenticated;
