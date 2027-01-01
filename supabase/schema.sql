-- =========================================================
-- Sprachweg Lernen – قاعدة البيانات (Supabase)
-- الصق هذا الملف كاملًا في Supabase: SQL Editor ← New query ← Run
-- يمكن تشغيله أكثر من مرة دون مشاكل.
--
-- المبدأ:
--   • لا يرى أي شيء إلا من سجّل الدخول.
--   • الأجوبة الصحيحة (question_keys) لا يقرؤها أحد من المتصفح، ولا حتى الطلبة.
--     التصحيح يتم هنا داخل قاعدة البيانات (check_answer).
--   • كل حساب جديد يجب أن يغيّر كلمة السر في أول دخول (must_change_password).
-- =========================================================

-- ---------- 1) ملفات الطلبة والأساتذة ----------
create table if not exists public.profiles (
  id                   uuid primary key references auth.users on delete cascade,
  full_name            text not null default '',
  role                 text not null default 'student' check (role in ('student','teacher')),
  must_change_password boolean not null default true,
  created_at           timestamptz not null default now()
);

create or replace function public.is_teacher()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'teacher');
$$;

-- عند إنشاء حساب جديد: ملف تلقائي. الاسم من full_name إن وُجد، وإلا من البريد.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'full_name', ''),
                           initcap(split_part(split_part(new.email, '@', 1), '.', 1))))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- بعد تغيير كلمة السر في أول دخول
create or replace function public.password_changed()
returns void language sql security definer set search_path = public as $$
  update public.profiles set must_change_password = false where id = auth.uid();
$$;

-- ---------- 2) الواجبات والأسئلة ----------
create table if not exists public.homeworks (
  id        text primary key,               -- مثال: w1-ha1
  week      int  not null,
  day       text not null default '',       -- Di / Do / Fr
  title     text not null,                  -- Hausaufgabe 1
  subtitle  text not null default '',
  teile     jsonb not null default '[]',    -- عناوين الأجزاء وشرحها
  sort      int  not null default 0,
  published boolean not null default false
);

create table if not exists public.questions (
  id          text primary key,             -- مثال: HA1-T1-1
  homework_id text not null references public.homeworks on delete cascade,
  teil        int  not null,
  sort        int  not null default 0,
  type        text not null check (type in ('mc','text','match','order','multi')),
  prompt      text not null,
  data        jsonb not null default '{}'   -- الخيارات فقط، بدون الإجابة الصحيحة
);

-- الأجوبة الصحيحة: بدون أي صلاحية قراءة من المتصفح
-- Typ „order“ (Dialog ordnen) auch in schon bestehenden Datenbanken erlauben
alter table public.questions drop constraint if exists questions_type_check;
alter table public.questions add constraint questions_type_check check (type in ('mc','text','match','order','multi'));

create table if not exists public.question_keys (
  question_id text primary key references public.questions on delete cascade,
  answer      jsonb not null,
  after       jsonb             -- يظهر بعد التحقق فقط (مثلًا الحوار المرتّب)
);
alter table public.question_keys add column if not exists after jsonb;

-- ---------- 3) إجابات الطلبة والتسجيلات الصوتية ----------
-- سطر واحد لكل طالب ولكل سؤال: آخر إجابة، وأفضل نقطة، ونقطة المحاولة الأولى.
create table if not exists public.answers (
  user_id      uuid not null references auth.users on delete cascade,
  question_id  text not null references public.questions on delete cascade,
  homework_id  text not null references public.homeworks on delete cascade,
  teil         int  not null,
  answer       jsonb not null,
  points       numeric not null,          -- نقطة آخر محاولة
  best_points  numeric not null,          -- أفضل نقطة
  first_points numeric not null,          -- نقطة المحاولة الأولى (يراها الأستاذ)
  tries        int not null default 1,
  updated_at   timestamptz not null default now(),
  primary key (user_id, question_id)
);
create index if not exists answers_hw_idx on public.answers (homework_id, user_id);

-- النسخة القديمة (تصحيح جزء كامل دفعة واحدة) لم تعد مستعملة
drop function if exists public.grade_teil(text, int, jsonb);
drop table if exists public.attempts;

create table if not exists public.submissions (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  homework_id text not null references public.homeworks on delete cascade,
  path        text not null,
  created_at  timestamptz not null default now()
);

-- الواجبات التي سلّمها الطالب: بعد التسليم لا يمكن تغيير أي جواب
create table if not exists public.hw_closed (
  user_id     uuid not null references auth.users on delete cascade,
  homework_id text not null references public.homeworks on delete cascade,
  closed_at   timestamptz not null default now(),
  primary key (user_id, homework_id)
);
-- Abgabefrist: pro Hausaufgabe (homeworks.due_at), für einzelne Lernende verlängerbar
alter table public.homeworks add column if not exists due_at timestamptz;
create table if not exists public.hw_due_override (
  user_id     uuid not null references auth.users on delete cascade,
  homework_id text not null references public.homeworks on delete cascade,
  due_at      timestamptz not null,
  primary key (user_id, homework_id)
);
create or replace function public.due_for(p_user uuid, p_homework text)
returns timestamptz language sql stable security definer set search_path = public as $$
  select coalesce((select o.due_at from public.hw_due_override o where o.user_id = p_user and o.homework_id = p_homework),
                  (select h.due_at from public.homeworks h where h.id = p_homework));
$$;
-- gesperrt = abgegeben ODER Frist vorbei
create or replace function public.is_closed(p_user uuid, p_homework text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.hw_closed where user_id = p_user and homework_id = p_homework)
      or coalesce(now() > public.due_for(p_user, p_homework), false);
$$;

-- ---------- 4) الحماية (Row Level Security) ----------
alter table public.profiles      enable row level security;
alter table public.homeworks     enable row level security;
alter table public.questions     enable row level security;
alter table public.question_keys enable row level security;
alter table public.answers       enable row level security;
alter table public.submissions   enable row level security;
alter table public.hw_closed     enable row level security;
alter table public.hw_due_override enable row level security;

drop policy if exists "read own closed" on public.hw_closed;
create policy "read own closed" on public.hw_closed for select to authenticated
  using (user_id = auth.uid() or public.is_teacher());

drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_teacher());

drop policy if exists "read published homeworks" on public.homeworks;
create policy "read published homeworks" on public.homeworks for select to authenticated
  using (published or public.is_teacher());

drop policy if exists "read questions" on public.questions;
create policy "read questions" on public.questions for select to authenticated
  using (exists (select 1 from public.homeworks h
                 where h.id = homework_id and (h.published or public.is_teacher())));

drop policy if exists "read own answers" on public.answers;
create policy "read own answers" on public.answers for select to authenticated
  using (user_id = auth.uid() or public.is_teacher());

drop policy if exists "read own submissions" on public.submissions;
create policy "read own submissions" on public.submissions for select to authenticated
  using (user_id = auth.uid() or public.is_teacher());

-- KI-Korrektur (nur die Edge Function „korrigiere-text“ schreibt hier hinein)
alter table public.submissions add column if not exists ki jsonb;
drop policy if exists "add own submission" on public.submissions;
create policy "add own submission" on public.submissions for insert to authenticated
  with check (user_id = auth.uid() and not public.is_closed(auth.uid(), homework_id) and ki is null);

revoke all on public.profiles, public.homeworks, public.questions, public.question_keys,
              public.answers, public.submissions, public.hw_closed, public.hw_due_override from anon;
revoke all on public.hw_due_override from authenticated;
revoke insert, update, delete on public.hw_closed from authenticated;
revoke all on public.question_keys from authenticated;
revoke insert, update, delete on public.profiles, public.homeworks, public.questions,
              public.answers from authenticated;
grant select on public.profiles, public.homeworks, public.questions, public.answers,
                public.submissions, public.hw_closed to authenticated;
grant insert on public.submissions to authenticated;

-- ---------- 5) التصحيح ----------
-- يصحّح سؤالًا واحدًا، ويحفظ الإجابة، ويعيد: النقطة، والجواب الصحيح، وما يظهر بعد الإجابة.
-- الكتابة (text): بدون اعتبار للأحرف الكبيرة والصغيرة، وبدون اعتبار للمسافات.
create or replace function public.check_answer(p_question text, p_answer jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  q record; k jsonb; pts numeric := 0; ok int := 0; n int; i int; best numeric;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists (select 1 from profiles where id = auth.uid() and must_change_password) then
    raise exception 'password change required';
  end if;
  select qs.id, qs.homework_id, qs.teil, qs.type, qs.data, qk.answer, qk.after into q
    from questions qs join question_keys qk on qk.question_id = qs.id
    join homeworks h on h.id = qs.homework_id
   where qs.id = p_question and (h.published or is_teacher());
  if not found then raise exception 'question not available'; end if;
  if is_closed(auth.uid(), q.homework_id) then raise exception 'homework closed'; end if;
  k := q.answer;

  if q.type = 'mc' then
    if p_answer #>> '{}' = k #>> '{}' then pts := 1; end if;
  elsif q.type = 'text' then
    if lower(regexp_replace(coalesce(p_answer #>> '{}', ''), '\s+', '', 'g')) in
       (select lower(regexp_replace(x, '\s+', '', 'g')) from jsonb_array_elements_text(k) x) then pts := 1; end if;
    k := k -> 0;
  elsif q.type in ('match', 'order', 'multi') then
    n := jsonb_array_length(k);
    if jsonb_typeof(p_answer) = 'array' then
      for i in 0 .. n - 1 loop
        if p_answer ->> i = k ->> i then ok := ok + 1; end if;
      end loop;
    end if;
    pts := round(ok::numeric / n, 4);
    -- „alles oder nichts“ (z. B. Video-Übung „Was passiert zuerst?“): 1 Punkt nur, wenn alles stimmt
    if coalesce((q.data ->> 'alles')::boolean, false) then pts := case when ok = n then 1 else 0 end; end if;
  end if;

  insert into answers as a (user_id, question_id, homework_id, teil, answer, points, best_points, first_points)
  values (auth.uid(), q.id, q.homework_id, q.teil, coalesce(p_answer, 'null'), pts, pts, pts)
  on conflict (user_id, question_id) do update
    set answer = excluded.answer, points = excluded.points,
        best_points = greatest(a.best_points, excluded.points),
        tries = a.tries + 1, updated_at = now()
  returning best_points into best;

  return jsonb_build_object('points', pts, 'best', best, 'right', k, 'after', q.after);
end $$;

-- Korrektur einer ABGEGEBENEN Hausaufgabe (nur eigene Antworten)
create or replace function public.my_corrections(p_homework text)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(a.question_id, jsonb_build_object(
           'points', a.points, 'best', a.best_points,
           'right', case when qs.type = 'text' then qk.answer -> 0 else qk.answer end,
           'after', qk.after)), '{}'::jsonb)
    from answers a join questions qs on qs.id = a.question_id join question_keys qk on qk.question_id = a.question_id
   where a.user_id = auth.uid() and a.homework_id = p_homework and is_closed(auth.uid(), p_homework);
$$;

-- Status aller Hausaufgaben für den angemeldeten Lernenden: Frist, Abgabe, gesperrt?
create or replace function public.my_hw_states()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(h.id, jsonb_build_object(
           'due', due_for(auth.uid(), h.id),
           'due_local', to_char(due_for(auth.uid(), h.id) at time zone 'Africa/Casablanca', 'YYYY-MM-DD HH24:MI'),
           'closed_at', c.closed_at,
           'reason', case when c.closed_at is not null then 'submitted'
                          when now() > due_for(auth.uid(), h.id) then 'deadline' end)), '{}'::jsonb)
    from homeworks h left join hw_closed c on c.homework_id = h.id and c.user_id = auth.uid()
   where h.published or is_teacher();
$$;

-- Lehrkraft: Abgabefrist setzen, als Ortszeit Marokko, z. B. '2027-01-06 18:00' (leer = keine Frist)
drop function if exists public.set_due(text, timestamptz);
create or replace function public.set_due(p_homework text, p_due text)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare t timestamptz;
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  t := case when coalesce(trim(p_due), '') = '' then null else (p_due::timestamp at time zone 'Africa/Casablanca') end;
  update homeworks set due_at = t where id = p_homework;
  return t;
end $$;

-- Hausaufgabe abgeben: danach keine Änderung mehr
create or replace function public.close_homework(p_homework text)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare t timestamptz;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if coalesce(now() > due_for(auth.uid(), p_homework), false)
     and not exists (select 1 from hw_closed where user_id = auth.uid() and homework_id = p_homework) then
    raise exception 'homework closed';
  end if;
  insert into hw_closed (user_id, homework_id) values (auth.uid(), p_homework)
    on conflict (user_id, homework_id) do nothing;
  select closed_at into t from hw_closed where user_id = auth.uid() and homework_id = p_homework;
  return t;
end $$;

-- Lehrkraft: abgegebene Hausaufgabe wieder öffnen (Antworten bleiben, der Lernende kann weiterarbeiten)
drop function if exists public.reset_answers(uuid, text);
create or replace function public.reopen_homework(p_user uuid, p_homework text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_teacher() then raise exception 'teachers only'; end if;
  delete from hw_closed where user_id = p_user and homework_id = p_homework;
  -- Frist schon vorbei? Dann bekommt diese Person 2 Tage mehr Zeit
  if coalesce(now() > due_for(p_user, p_homework), false) then
    insert into hw_due_override (user_id, homework_id, due_at) values (p_user, p_homework, now() + interval '2 days')
      on conflict (user_id, homework_id) do update set due_at = excluded.due_at;
  end if;
end $$;

revoke execute on function public.my_corrections(text) from public, anon;
revoke execute on function public.close_homework(text) from public, anon;
revoke execute on function public.reopen_homework(uuid, text) from public, anon;
revoke execute on function public.is_closed(uuid, text) from public, anon;
revoke execute on function public.due_for(uuid, text) from public, anon;
revoke execute on function public.my_hw_states() from public, anon;
revoke execute on function public.set_due(text, text) from public, anon;
grant execute on function public.my_corrections(text) to authenticated;
grant execute on function public.close_homework(text) to authenticated;
grant execute on function public.reopen_homework(uuid, text) to authenticated;
grant execute on function public.is_closed(uuid, text) to authenticated;
grant execute on function public.due_for(uuid, text) to authenticated;
grant execute on function public.my_hw_states() to authenticated;
grant execute on function public.set_due(text, text) to authenticated;
revoke execute on function public.check_answer(text, jsonb) from public, anon;
revoke execute on function public.password_changed() from public, anon;
revoke execute on function public.is_teacher() from anon;
grant execute on function public.check_answer(text, jsonb) to authenticated;
grant execute on function public.password_changed() to authenticated;
grant execute on function public.is_teacher() to authenticated;

-- ---------- حسابات الضيوف (الحصص التجريبية) ----------
--   probe01 … probe20: نفس الحسابات لكل مجموعة. لا يُطلب تغيير كلمة السر،
--   بل الاسم الأول عند الدخول. بعد كل مجموعة: tools/gaeste.sh reset
alter table public.profiles add column if not exists is_guest   boolean not null default false;
alter table public.profiles add column if not exists needs_name boolean not null default false;
alter table public.profiles add column if not exists guest_label text not null default '';

create or replace function public.set_my_name(p_name text)
returns text language plpgsql security definer set search_path = public as $$
declare n text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  if not exists (select 1 from profiles where id = auth.uid() and is_guest) then raise exception 'guests only'; end if;
  if char_length(n) < 2 or char_length(n) > 30 then raise exception 'name length'; end if;
  update profiles set full_name = n, needs_name = false where id = auth.uid();
  return n;
end $$;
revoke all on function public.set_my_name(text) from public, anon;
grant execute on function public.set_my_name(text) to authenticated;

-- ---------- Abgaben: mehrere Aufnahmen + Text (ab HA2) ----------
--   kind  = 'audio' (Datei im Bucket sprechen) oder 'text' (Text in body)
--   slot  = welche Aufgabe: 'r1', 'r2' (Aufnahmen), 'text' (Schreiben)
--   body  = Text; bei Aufnahmen optional die gewählte Person
alter table public.submissions alter column path drop not null;
alter table public.submissions add column if not exists kind text not null default 'audio';
alter table public.submissions add column if not exists slot text not null default 'r1';
alter table public.submissions add column if not exists body text;
alter table public.submissions drop constraint if exists submissions_kind_check;
alter table public.submissions add constraint submissions_kind_check
  check ((kind = 'audio' and path is not null) or (kind = 'text' and body is not null and char_length(body) <= 4000));
