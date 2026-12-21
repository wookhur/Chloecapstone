import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { BrandMark } from '../components/Icon';
import { today } from '../lib/dates';
import {
  demoAssignments,
  demoClasses,
  demoConfirmations,
  demoEnrollments,
  demoProfiles,
} from '../lib/demoData';
import {
  fullDate,
  picksFor,
  postedByLabel,
  takenCount,
  takenLabel,
  unpickedAssignments,
} from '../lib/market';
import { NIGHT_BEFORE_HOUR } from '../lib/reminders';
import { displayName } from '../lib/names';
import { subjectColor } from '../lib/subjectColor';
import type { Assignment, ClassInfo } from '../lib/types';
import './landing.css';

/**
 * Phase 7: the front door. What a signed-out visitor sees at `/` on a
 * deployment with sign-in. The sign-in card itself lives at /sign-in.
 *
 * Two rules hold every line of copy here:
 *   - every figure, name and claim can be pointed at in the code or the seed
 *   - no other product is named; this says what Homework Hub does
 */

/** "6 pm", from the same constant the calendar's reminder uses. */
const eveningHour = `${NIGHT_BEFORE_HOUR > 12 ? NIGHT_BEFORE_HOUR - 12 : NIGHT_BEFORE_HOUR} ${NIGHT_BEFORE_HOUR >= 12 ? 'pm' : 'am'}`;

/** The demo student whose Market the sample shows. */
const SAMPLE_STUDENT = 's-mina';
/** The demo teacher whose post stands beside "For teachers", and who sees it. */
const SAMPLE_TEACHER = 't-anders';
const TEACHER_SAMPLE_STUDENT = 's-jay';

/**
 * A phone holding the real app. A view, not a control: inert, out of the tab
 * order and hidden from screen readers. The words beside it carry the meaning.
 */
function Phone({ src, label, eager = false }: { src: string; label: string; eager?: boolean }) {
  return (
    <div
      className="phone"
      aria-hidden="true"
      // React 18 doesn't know `inert` yet; set it on the element directly.
      ref={(el) => el?.setAttribute('inert', '')}
    >
      <div className="phone-screen">
        <iframe
          src={src}
          title={label}
          tabIndex={-1}
          width={390}
          height={844}
          loading={eager ? 'eager' : 'lazy'}
        />
      </div>
    </div>
  );
}

const profileOf = (id: string | null) => demoProfiles.find((p) => p.id === id);
const isTeacherPost = (a: Assignment) => profileOf(a.created_by)?.role === 'teacher';

/** What a demo student has still to pick today, by the Market's own rule. */
function toPick(studentId: string): Assignment[] {
  return unpickedAssignments(
    demoAssignments,
    demoEnrollments.filter((e) => e.student_id === studentId).map((e) => e.class_id),
    picksFor(demoConfirmations, studentId),
    today(),
  );
}

/** One course's rows, worded as the Market words them. Only Add is a picture. */
function MarketCourse({ cls, rows, viewerId }: { cls: ClassInfo; rows: Assignment[]; viewerId: string }) {
  return (
    <section className="market-course" aria-label={cls.name}>
      <div className="market-course-head">
        <h3>
          <span className="legend-dot" style={{ background: subjectColor(cls.subject) }} />
          {cls.name}
        </h3>
      </div>
      <ul className="plain-list boxed">
        {rows.map((a) => {
          const taken = takenCount(a.id, demoConfirmations);
          const postedBy = postedByLabel(profileOf(a.created_by), viewerId);
          return (
            <li className="list-row market-row" key={a.id}>
              <div className="market-row-main">
                <span className="market-title">{a.title}</span>
                <span className="meta">
                  Due {fullDate(a.due_date)}
                  {postedBy && <> · {postedBy}</>}
                  {' · '}
                  <span className={'market-taken' + (taken === 0 ? ' is-none' : '')}>
                    {takenLabel(taken)}
                  </span>
                </span>
              </div>
              <span className="btn small" aria-hidden="true">Add</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * The Market as the demo's student sees it today: the same seed and the same
 * functions the Market screen runs, so this can never show a row the app
 * wouldn't.
 */
function MarketSample() {
  const viewer = profileOf(SAMPLE_STUDENT)!;
  const groups = new Map<string, Assignment[]>();
  for (const a of toPick(viewer.id)) groups.set(a.class_id, [...(groups.get(a.class_id) ?? []), a]);
  const courses = [...groups.keys()]
    .map((id) => demoClasses.find((c) => c.id === id))
    .filter((c): c is ClassInfo => Boolean(c))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <figure className="landing-market-sample">
      {courses.map((cls) => (
        <MarketCourse
          key={cls.id}
          cls={cls}
          viewerId={viewer.id}
          rows={[...(groups.get(cls.id) ?? [])].sort(
            (a, b) =>
              Number(isTeacherPost(b)) - Number(isTeacherPost(a)) ||
              (b.created_at ?? '').localeCompare(a.created_at ?? '') ||
              a.due_date.localeCompare(b.due_date),
          )}
        />
      ))}
      <figcaption>
        From the demo: what {viewer.name} has still to pick today, worded exactly as the Market words it.
      </figcaption>
    </figure>
  );
}

/** One post by the demo's teacher, as a student who hasn't picked it sees it. */
function TeacherPostSample() {
  const viewer = profileOf(TEACHER_SAMPLE_STUDENT)!;
  const post = toPick(viewer.id).find((a) => a.created_by === SAMPLE_TEACHER);
  const cls = demoClasses.find((c) => c.id === post?.class_id);
  if (!post || !cls) return null;
  return (
    <figure className="landing-market-sample">
      <MarketCourse cls={cls} rows={[post]} viewerId={viewer.id} />
      <figcaption>
        From the demo: a post by {displayName(profileOf(SAMPLE_TEACHER))}, as {viewer.name} sees it in the Market.
      </figcaption>
    </figure>
  );
}

/**
 * Each section's words fade and rise once as they come into view. The CSS only
 * hides them inside prefers-reduced-motion: no-preference, so with motion off
 * — or before this runs — everything is simply there.
 */
function useRise(root: React.RefObject<HTMLElement>) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const sections = [...el.querySelectorAll<HTMLElement>('[data-rise]')];
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      },
      { threshold: 0.15 },
    );
    sections.forEach((s) => io.observe(s));
    el.classList.add('can-rise');
    return () => io.disconnect();
  }, [root]);
}

export default function Landing() {
  const root = useRef<HTMLDivElement>(null);
  useRise(root);

  return (
    <div className="landing" ref={root}>
      <header className="band band-hero" data-rise>
        <div className="band-inner">
          <nav className="landing-nav" aria-label="Homework Hub">
            <span className="landing-brand">
              <BrandMark size="22" />
              Homework Hub
            </span>
            <div className="landing-nav-actions">
              <Link to="/sign-in" className="landing-nav-link">Sign in</Link>
              <a className="btn landing-nav-btn" href="/?demo">See the demo</a>
            </div>
          </nav>

          <div className="hero">
            <div className="hero-words">
              <h1 className="rise" style={{ '--i': 0 } as React.CSSProperties}>
                Every class's due dates in one place.
              </h1>
              <p className="hero-lede rise" style={{ '--i': 1 } as React.CSSProperties}>
                Your classes post the work, you pick what you have, and it lands on one calendar
                you can rearrange.
              </p>
              <div className="hero-actions rise" style={{ '--i': 2 } as React.CSSProperties}>
                <a className="btn landing-btn" href="/?demo">See the demo</a>
                <Link className="btn secondary landing-btn" to="/sign-in">Sign in</Link>
              </div>
              <p className="hero-note rise" style={{ '--i': 3 } as React.CSSProperties}>
                The demo is sample data. No account needed, and nothing you change is saved.
              </p>
            </div>
            <Phone src="/calendar?demo&frame" label="The demo's calendar" eager />
          </div>
        </div>
      </header>

      <main>
        <section className="band band-how" aria-labelledby="how-title">
          <div className="band-inner">
            <p className="band-eyebrow">How it works</p>
            <h2 id="how-title" className="band-title">From the class list to your calendar in three steps.</h2>
            <ol className="steps">
              <li className="step" data-rise>
                <div className="step-words">
                  <span className="step-num rise">1</span>
                  <h3 className="rise" style={{ '--i': 1 } as React.CSSProperties}>Pick your classes.</h3>
                  <p className="rise" style={{ '--i': 2 } as React.CSSProperties}>
                    Choose yours from the school's class list. Drop one or add one whenever your
                    schedule changes.
                  </p>
                </div>
                <Phone src="/courses/browse?demo&frame" label="The demo's class list" />
              </li>
              <li className="step is-flipped" data-rise>
                <div className="step-words">
                  <span className="step-num rise">2</span>
                  <h3 className="rise" style={{ '--i': 1 } as React.CSSProperties}>
                    Someone posts the assignment once.
                  </h3>
                  <p className="rise" style={{ '--i': 2 } as React.CSSProperties}>
                    A classmate or the teacher types it in for the class. You pick the ones you
                    actually have from the Market.
                  </p>
                </div>
                <Phone src="/market?demo&frame" label="The demo's Market" />
              </li>
              <li className="step" data-rise>
                <div className="step-words">
                  <span className="step-num rise">3</span>
                  <h3 className="rise" style={{ '--i': 1 } as React.CSSProperties}>
                    It lands on your calendar.
                  </h3>
                  <p className="rise" style={{ '--i': 2 } as React.CSSProperties}>
                    Move it to the day you'll do it: drag it on a laptop, or pick a new date on a
                    phone. Only your calendar moves; the class's date stays as posted.
                  </p>
                </div>
                <Phone src="/calendar?demo&frame" label="The demo's calendar" />
              </li>
            </ol>
          </div>
        </section>

        <section className="band band-dark" aria-labelledby="reasons-title" data-rise>
          <div className="band-inner">
            <p className="band-eyebrow rise">Two reasons</p>
            <h2 id="reasons-title" className="band-title rise">It costs nothing, and one person does the typing.</h2>
            <dl className="reasons">
              <div className="reason rise" style={{ '--i': 1 } as React.CSSProperties}>
                <dt className="reason-figure">$0</dt>
                <dd>Free. There is no trial, no paid tier and no upgrade screen.</dd>
              </div>
              <div className="reason rise" style={{ '--i': 2 } as React.CSSProperties}>
                <dt className="reason-figure">1</dt>
                <dd>
                  One person types the assignment in. Everyone else in the class picks it up from
                  the Market.
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="band band-market" aria-labelledby="market-title" data-rise>
          <div className="band-inner landing-market">
            <div className="landing-market-words">
              <p className="band-eyebrow rise">The Market</p>
              <h2 id="market-title" className="band-title rise" style={{ '--i': 1 } as React.CSSProperties}>
                Your classes' work waits here until you pick it.
              </h2>
              <ul className="landing-points">
                <li className="rise" style={{ '--i': 2 } as React.CSSProperties}>
                  An assignment a classmate posted says who posted it and how many classmates
                  have it.
                </li>
                <li className="rise" style={{ '--i': 3 } as React.CSSProperties}>
                  Nothing enters your calendar until you press Add. Your calendar is yours.
                </li>
                <li className="rise" style={{ '--i': 4 } as React.CSSProperties}>
                  A teacher's post says it came from the teacher.
                </li>
              </ul>
            </div>
            <MarketSample />
          </div>
        </section>

        <section className="band band-teachers" aria-labelledby="teachers-title" data-rise>
          <div className="band-inner landing-teachers">
            <div className="landing-teachers-words">
              <p className="band-eyebrow rise">For teachers</p>
              <h2 id="teachers-title" className="band-title rise" style={{ '--i': 1 } as React.CSSProperties}>
                Post an assignment once and your class picks it up.
              </h2>
              <p className="landing-teachers-text rise" style={{ '--i': 2 } as React.CSSProperties}>
                You aren't chasing anyone to write it down.{' '}
                <a href="/?demo">Open the demo</a> and switch to Ms. Anderson at the top to see
                it as a teacher.
              </p>
            </div>
            <TeacherPostSample />
          </div>
        </section>
      </main>

      <footer className="band band-foot">
        <div className="band-inner landing-foot">
          <div>
            <span className="landing-brand">
              <BrandMark size="20" />
              Homework Hub
            </span>
            <p>Every class's due dates on one calendar, picked by you.</p>
          </div>
          <nav aria-label="Homework Hub links">
            <ul className="landing-foot-links">
              <li><a href="/?demo">See the demo</a></li>
              <li><Link to="/sign-in">Sign in</Link></li>
              <li><a href="/courses?demo">Classes</a></li>
            </ul>
          </nav>
          <p className="landing-foot-note">
            <strong>Remind me the night before</strong> is a notification in your browser, from{' '}
            {eveningHour} the evening before, while Homework Hub is open on that device. It is
            not an email and not a phone push.
          </p>
        </div>
      </footer>
    </div>
  );
}
