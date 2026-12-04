alter table public.reading_sessions add column notes jsonb;

create or replace view public.wordtrail_records with (security_invoker=true) as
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
    'note', s.note, 'notes', s.notes,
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

create or replace function wordtrail_private.write_record(owner uuid, kind text, d jsonb) returns void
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
    insert into public.reading_sessions (user_id, id, book_id, title, pages, note, notes, started_at, ended_at, seconds, active, paused_at, date, duration_seconds, minutes, created_at, word_snapshots, pending_words, is_current)
    values (owner,
      d->>'id',
      (select b.id from public.books b where b.user_id=owner and b.id=d->>'bookId'),
      d->>'title',
      (d->>'pages')::int,
      d->>'note', d->'notes',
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
      note = excluded.note, notes = excluded.notes,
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
