import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import Calendar from '../components/Calendar';
import AssignmentCard from '../components/AssignmentCard';
import * as repo from '../lib/repository';
import { DATE_LOCALE, MONTH_NAMES, parseISO, repeatDates, today, type Repeat } from '../lib/dates';
import { accent, subjectColor } from '../lib/subjectColor';
import { displayName } from '../lib/names';
import { buildICS, downloadICS } from '../lib/ical';
import { parseQuickAdd, quickTitle } from '../lib/quickAdd';
import { othersConfirmed, studentPoster } from '../lib/classPosts';
import { fullDate, movedFrom } from '../lib/market';
import {
  NIGHT_BEFORE_HOUR,
  disableNotifications,
  enableNotifications,
  notificationsEnabled,
  notifyNightBefore,
} from '../lib/reminders';
import {
  CALENDAR_CATEGORIES,
  type Assignment,
  type CalendarEvent,
  type CalendarEventCategory,
  type ClassInfo,
} from '../lib/types';
import Icon, { type IconName } from '../components/Icon';

/** Fewer picked assignments to come than this, and the calendar is thin. */
const THIN = 3;

export default function CalendarPage() {
  const { currentUser, assignments, myAssignments, calendarEvents, classById, profileById, myClassIds, refresh, isDone, classPostingAvailable, marketAvailable, picking, myPicks, marketCount, confirmations } = useApp();
  // By id, so the card follows the data: a moved date, an edit, a removal.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = myAssignments.find((a) => a.id === selectedId) ?? null;
  const setSelected = (a: Assignment | null) => setSelectedId(a?.id ?? null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  /** Set when a move didn't save, so a date never silently snaps back. */
  const [moveProblem, setMoveProblem] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [formDate, setFormDate] = useState(today());
  const [formTitle, setFormTitle] = useState('');
  /** The date the one-line box falls back to: today, or the day it was opened for. */
  const [quickDate, setQuickDate] = useState(today());
  /** Phones show the box only once + Add opens it; desktops always show it. */
  const [quickOpen, setQuickOpen] = useState(false);
  /** Bumped to move focus into the box when a day's + is pressed. */
  const [quickFocus, setQuickFocus] = useState(0);
  const [rawCourseFilter, setCourseFilter] = useState<string>('all');
  // Don't keep filtering by a course the current user isn't in.
  const courseFilter = myClassIds.includes(rawCourseFilter) ? rawCourseFilter : 'all';

  // A student's picks at their own dates, or a teacher's classes' work.
  const mine = useMemo(
    () => myAssignments.filter((a) => courseFilter === 'all' || a.class_id === courseFilter),
    [myAssignments, courseFilter],
  );

  const myEvents = useMemo(
    () => calendarEvents.filter((e) => e.owner_id === currentUser?.id),
    [calendarEvents, currentUser?.id],
  );
  const selectedEvent = myEvents.find((e) => e.id === selectedEventId) ?? null;
  const setSelectedEvent = (e: CalendarEvent | null) => setSelectedEventId(e?.id ?? null);

  // On a phone the card opens below the grid and the day's list, so bring it
  // into view: tap the item, then the card's date control, two taps.
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!selectedId && !selectedEventId) return;
    if (window.matchMedia('(max-width: 640px)').matches) {
      cardRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }, [selectedId, selectedEventId]);

  if (!currentUser) return <div className="empty">Select a user to begin.</div>;
  const me = currentUser;

  // Phase 5: a student's own date for something they picked. Moving it back
  // onto the posted date clears it, so it reads as not moved at all. Only
  // their row is written; no classmate ever sees it.
  const saveMove = async (work: () => Promise<void>) => {
    setMoveProblem(false);
    try {
      await work();
    } catch {
      setMoveProblem(true);
    }
    await refresh();
  };
  const moveAssignment = (a: Assignment, iso: string) => {
    const posted = assignments.find((x) => x.id === a.id)?.due_date;
    return saveMove(() => repo.setPickDate(a.id, me.id, iso === posted ? null : iso));
  };
  // Events were always personal. Only ones you added yourself move: a meeting
  // a counselor booked is theirs to reschedule.
  const canMoveEvent = (e: CalendarEvent) => e.created_by === me.id;
  const moveEvent = (e: CalendarEvent, iso: string) =>
    saveMove(() => repo.updateCalendarEvent(e.id, { date: iso }));

  // Picked work still to come, to tell a thin calendar from a full one.
  const upcomingPicked = myAssignments.filter((a) => a.due_date >= today()).length;

  const myCourses = myClassIds
    .map((id) => classById(id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c))
    .sort((a, b) => a.name.localeCompare(b.name));

  // A snapshot the student can open in the calendar app they already use.
  const exportCalendar = () => {
    downloadICS(
      buildICS({
        assignments: mine,
        events: myEvents,
        classById,
        calendarName: `Homework Hub — ${displayName(currentUser)}`,
      }),
      'homework-hub.ics',
    );
  };

  // A day's + (or a phone's + Add) opens the one-line box for that day.
  const openQuickAdd = (iso: string) => {
    setQuickDate(iso);
    setQuickOpen(true);
    setQuickFocus((n) => n + 1);
    setShowForm(false);
    setSelected(null);
    setSelectedEvent(null);
  };

  // "More options": the four-field form, carrying over what was typed.
  const openForm = (title: string, date: string) => {
    setFormTitle(title);
    setFormDate(date);
    setShowForm(true);
    setQuickOpen(false);
  };

  // Everything the page puts above the grid besides the month row: the course
  // chips on one line, then the one-line add box (or the full form when open).
  // On a phone the Month / Week switch comes first on that line.
  const toolbar = (viewSwitch: ReactNode) => (
    <>
      <div className="calendar-toolbar">
        {viewSwitch}
        {myCourses.length > 0 ? (
          <div className="cal-legend">
            <button
              className={`legend-chip ${courseFilter === 'all' ? 'on' : ''}`}
              onClick={() => setCourseFilter('all')}
            >
              All my courses
            </button>
            {myCourses.map((c) => {
              const color = subjectColor(c.subject);
              const active = courseFilter === c.id;
              // At rest a chip is plain text and its coloured dot; only the
              // chosen one is filled, in its subject's colour.
              return (
                <button
                  key={c.id}
                  className={`legend-chip ${active ? 'on' : ''}`}
                  style={active ? { background: color, borderColor: color, color: '#fff' } : undefined}
                  onClick={() => setCourseFilter(active ? 'all' : c.id)}
                >
                  <span className="legend-dot" style={{ background: active ? '#fff' : color }} />
                  {c.name}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="cal-legend" />
        )}
        {/* No action buttons here: adding is the line below (a phone's day
            list has its own + Add), and Export is an icon on the month row. */}
      </div>

      {!showForm && (
        <QuickAdd
          ownerId={currentUser.id}
          classes={myCourses}
          // Only students post for their class; a teacher's class work goes
          // through the teacher tools, as before.
          canPostToClass={currentUser.role === 'student'}
          classPostingAvailable={classPostingAvailable}
          marketAvailable={marketAvailable}
          fallbackDate={quickDate}
          open={quickOpen}
          focusKey={quickFocus}
          onAdded={refresh}
          onClose={() => {
            setQuickOpen(false);
            setQuickDate(today());
          }}
          onMoreOptions={openForm}
        />
      )}

      {showForm && (
        <EventForm
          ownerId={currentUser.id}
          initialTitle={formTitle}
          initialDate={formDate}
          onDone={async () => {
            setShowForm(false);
            await refresh();
          }}
          onCancel={() => setShowForm(false)}
        />
      )}

      {moveProblem && (
        <p className="night-before-problem" role="status">
          That move didn't save, so it is back where it was. Try again in a moment.
        </p>
      )}

      {/* An empty or thin calendar says what is waiting for it. Only then:
          a full one doesn't need telling, and the line costs the fold. */}
      {picking && marketCount > 0 && upcomingPicked < THIN && (
        <p className="calendar-market-hint">
          <Link to="/market">
            {marketCount === 1
              ? '1 assignment from your classes is in the Market'
              : `${marketCount} assignments from your classes are in the Market`}{' '}
            <Icon name="arrow-right" size="0.9em" />
          </Link>
        </p>
      )}

      {/* The calendar still shows when it's empty: opening the app should
          always show a calendar. This just says how to fill it. */}
      {myClassIds.length === 0 && myEvents.length === 0 && (
        <div className="empty calendar-empty">
          Nothing on your calendar yet. Add an event
          {currentUser.role === 'student' && (
            <>, or <Link to="/courses/browse">pick your classes <Icon name="arrow-right" size="0.9em" /></Link></>
          )}
          .
        </div>
      )}
    </>
  );

  // No page title: the calendar is the app, so its month name is the heading.
  return (
    <div className="calendar-page">
      <Calendar
        assignments={mine}
        events={myEvents}
        classById={classById}
        onSelectAssignment={(a) => { setSelected(a); setSelectedEvent(null); }}
        onSelectEvent={(e) => { setSelectedEvent(e); setSelected(null); }}
        onAddOnDate={openQuickAdd}
        // Only students tick work off, so only they can have anything overdue.
        isDone={currentUser.role === 'student' ? isDone : undefined}
        postLabel={(a) => {
          const poster = studentPoster(a, profileById);
          if (!poster) return null;
          const from = `from ${poster.id === currentUser.id ? 'you' : displayName(poster)}`;
          // A student picked it, having seen how many others have it, so the
          // calendar only says who posted it. Without the Market (its column
          // not there yet) it is Phase 4's: quietly, information, not an alarm.
          return classPostingAvailable && !marketAvailable && othersConfirmed(a.id, confirmations) === 0
            ? `${from}, unconfirmed`
            : from;
        }}
        toolbar={toolbar}
        onExport={exportCalendar}
        // Only a picking student's copy is theirs to move. A teacher's (and,
        // without the Market, everyone's) assignments are the class's.
        canMoveAssignment={() => picking}
        onMoveAssignment={moveAssignment}
        canMoveEvent={canMoveEvent}
        onMoveEvent={moveEvent}
      />

      {selected && (
        <div className="section mt-5" ref={cardRef}>
          <div className="row-between">
            <h2>Selected assignment</h2>
            <button className="btn ghost small" onClick={() => setSelected(null)}>Clear</button>
          </div>
          <SelectedAssignment
            key={selected.id}
            assignment={selected}
            posted={assignments.find((a) => a.id === selected.id) ?? selected}
            moved={picking ? movedFrom(assignments.find((a) => a.id === selected.id), myPicks.get(selected.id)) : null}
            onMove={picking ? (iso) => moveAssignment(selected, iso) : undefined}
            // Only the student who posted it may fix or remove it.
            isPoster={studentPoster(selected, profileById)?.id === currentUser.id}
            onDeleted={() => setSelectedId(null)}
          />
        </div>
      )}

      {selectedEvent && (
        <div className="section mt-5" ref={cardRef}>
          <div className="row-between">
            <h2>Selected event</h2>
            <button className="btn ghost small" onClick={() => setSelectedEvent(null)}>Clear</button>
          </div>
          <EventCard
            event={selectedEvent}
            // Closed direction: only the person who added it may remove it, so a
            // counselor meeting whose author row is gone can't be self-deleted.
            canDelete={selectedEvent.created_by === currentUser.id}
            onMove={canMoveEvent(selectedEvent) ? (iso) => moveEvent(selectedEvent, iso) : undefined}
            onDelete={async () => {
              await repo.deleteCalendarEvent(selectedEvent.id);
              setSelectedEvent(null);
              await refresh();
            }}
          />
        </div>
      )}

      {/* Below the calendar: it's set once, so it shouldn't cost the fold. */}
      {currentUser.role === 'student' && <NightBefore />}
    </div>
  );
}

/**
 * The selected assignment's card. For the student who posted it for the class
 * it also has Edit and Delete. An edit is a correction, so it changes what
 * every classmate sees: that is the point. Deleting removes it for the class,
 * and its confirmations go with it; each student's own tick stays private.
 */
function SelectedAssignment({
  assignment,
  posted,
  moved,
  isPoster,
  onDeleted,
  onMove,
}: {
  /** As it sits on this calendar: at the student's own date, if they moved it. */
  assignment: Assignment;
  /** The class's row, at the date it was posted with. */
  posted: Assignment;
  /** "Moved from Friday, December 18", or null when it is at the posted date. */
  moved: string | null;
  isPoster: boolean;
  onDeleted: () => void;
  /** A picking student's own date for it (Phase 5); absent for anyone else. */
  onMove?: (iso: string) => Promise<void>;
}) {
  const { classById, refresh } = useApp();
  const cls = classById(assignment.class_id);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // A correction is to the class's date, not the poster's own copy of it.
  const [title, setTitle] = useState(posted.title);
  const [due, setDue] = useState(posted.due_date);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!title.trim() || !due) return;
    setBusy(true);
    try {
      await repo.updateAssignment(assignment.id, { title: title.trim(), due_date: due });
      await refresh();
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await repo.deleteAssignment(assignment.id);
      await refresh();
      onDeleted();
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <AssignmentCard
        assignment={assignment}
        cls={cls}
        onEdit={isPoster && !editing ? () => { setEditing(true); setConfirmDelete(false); } : undefined}
        onDelete={isPoster && !editing ? () => setConfirmDelete(true) : undefined}
      >
        {moved && <p className="meta mt-2 moved-from">{moved}</p>}
        {/* A phone can't drag, so the card is where a date changes: on any
            screen, for anyone who'd rather not drag. Yours only. */}
        {onMove && (
          <div className="own-date mt-3">
            <label className="own-date-field">
              Your date
              <input
                type="date"
                aria-label="Your date"
                value={assignment.due_date}
                disabled={busy}
                onChange={(e) => e.target.value && void run(() => onMove(e.target.value))}
              />
            </label>
            {moved && (
              <button className="btn ghost small" disabled={busy} onClick={() => void run(() => onMove(posted.due_date))}>
                Back to {fullDate(posted.due_date)}
              </button>
            )}
          </div>
        )}
      </AssignmentCard>
      {confirmDelete && (
        <div className="card mt-2 row-between class-post-delete" role="alert">
          <span>Delete it for everyone in {cls?.name ?? 'the class'}?</span>
          <div className="inline gap-1">
            <button className="btn ghost small" onClick={() => setConfirmDelete(false)}>Keep it</button>
            <button className="btn danger small" disabled={busy} onClick={remove}>Delete for the class</button>
          </div>
        </div>
      )}
      {editing && (
        <div className="card mt-2">
          <div className="inline form-row">
            <div className="field">
              <label>Title</label>
              <input aria-label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="field w-date">
              <label>Due</label>
              <input aria-label="Due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            </div>
          </div>
          <div className="row-between">
            <span className="muted text-xs">A correction: everyone in {cls?.name ?? 'the class'} sees the change.</span>
            <div className="inline gap-1">
              <button className="btn ghost small" onClick={() => { setEditing(false); setTitle(posted.title); setDue(posted.due_date); }}>Cancel</button>
              <button className="btn small" disabled={busy || !title.trim() || !due} onClick={save}>Save</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const eveningHour = `${NIGHT_BEFORE_HOUR > 12 ? NIGHT_BEFORE_HOUR - 12 : NIGHT_BEFORE_HOUR} ${NIGHT_BEFORE_HOUR >= 12 ? 'pm' : 'am'}`;

/**
 * "Remind me the night before". Off until the student turns it on, and the
 * browser is asked for permission at that moment, not when the page loads. If
 * the answer is no, the switch goes back off and says why: it never looks on
 * when it can't fire. It is a browser notification on this device, and the
 * line under it says so rather than implying email or push.
 */
function NightBefore() {
  const { myAssignments, isDone } = useApp();
  const [on, setOn] = useState(notificationsEnabled);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Ticked-off work isn't news, so only unfinished work is passed along: what
  // is on this student's calendar, at their own dates.
  const unfinished = useMemo(
    () => myAssignments.filter((a) => !isDone(a.id)),
    [myAssignments, isDone],
  );

  // Check now, then every few minutes, so a tab left open into the evening
  // still fires. Each assignment is only ever mentioned once.
  useEffect(() => {
    if (!on) return;
    const check = () => notifyNightBefore(unfinished);
    check();
    const timer = window.setInterval(check, 5 * 60_000);
    return () => window.clearInterval(timer);
  }, [on, unfinished]);

  const toggle = async () => {
    setProblem(null);
    if (on) {
      disableNotifications();
      setOn(false);
      return;
    }
    setBusy(true);
    const result = await enableNotifications();
    setBusy(false);
    setOn(result === 'on');
    if (result === 'denied') {
      setProblem("Notifications are blocked for this site, so reminders are off. Allow them in your browser's site settings to use this.");
    } else if (result === 'unsupported') {
      setProblem("This browser can't show notifications, so reminders are off.");
    }
  };

  return (
    <div className="night-before">
      <label className="switch-row">
        <input type="checkbox" role="switch" checked={on} disabled={busy} onChange={toggle} />
        Remind me the night before
      </label>
      {problem && <p className="night-before-problem" role="status">{problem}</p>}
      <p className="meta">
        A notification in this browser, from {eveningHour} the evening before, while Homework Hub
        is open on this device. Not an email or a phone push.
      </p>
    </div>
  );
}

function EventCard({
  event,
  canDelete,
  onDelete,
  onMove,
}: {
  event: CalendarEvent;
  canDelete: boolean;
  onDelete: () => Promise<void>;
  /** Move an event you added to another day: the phone's stand-in for drag. */
  onMove?: (iso: string) => Promise<void>;
}) {
  const { profileById, currentUser } = useApp();
  const cat = CALENDAR_CATEGORIES.find((c) => c.key === event.category) ?? CALENDAR_CATEGORIES[0];
  const scheduledByName =
    event.created_by && event.created_by !== currentUser?.id
      ? displayName(profileById(event.created_by))
      : null;
  return (
    <div className="card accent-left" style={accent(cat.color)}>
      <div className="row-between">
        <div>
          <h3 className="inline m-0">
            <Icon name={cat.icon as IconName} />
            {event.title}
          </h3>
          <p className="sub mt-1">
            <span className="subject-chip">
              <span className="legend-dot" style={{ background: cat.color }} />
              {cat.label}
            </span>{' '}
            {new Date(event.date + 'T00:00:00').toLocaleDateString(DATE_LOCALE, {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })}
          </p>
        </div>
        {canDelete && <button className="btn danger small" onClick={onDelete}>Delete</button>}
      </div>
      {event.note && <p className="sub mt-3">{event.note}</p>}
      {onMove && (
        <div className="own-date mt-3">
          <label className="own-date-field">
            Date
            <input
              type="date"
              aria-label="Event date"
              value={event.date}
              onChange={(e) => e.target.value && void onMove(e.target.value)}
            />
          </label>
        </div>
      )}
      {scheduledByName && (
        <p className="meta mt-2">
          <Icon name="compass" /> Scheduled by {scheduledByName}
        </p>
      )}
    </div>
  );
}

function EventForm({
  ownerId,
  initialTitle,
  initialDate,
  onDone,
  onCancel,
}: {
  ownerId: string;
  initialTitle: string;
  initialDate: string;
  onDone: () => Promise<void>;
  onCancel: () => void;
}) {
  // On a phone the form opens from the day list's + Add, which is below the
  // grid while the form is above it, so bring it into view.
  const formRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia('(max-width: 640px)').matches) {
      formRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }, []);
  const [title, setTitle] = useState(initialTitle);
  const [date, setDate] = useState(initialDate);
  const [category, setCategory] = useState<CalendarEventCategory>('event');
  const [note, setNote] = useState('');
  const [repeat, setRepeat] = useState<Repeat>('none');
  const [until, setUntil] = useState('');
  const [busy, setBusy] = useState(false);

  // A repeat is written as real dated rows, so say what that means first.
  const { dates, capped } = repeatDates(date, until, repeat);
  const repeating = repeat !== 'none';
  const ready = Boolean(title.trim() && date && (!repeating || (until && dates.length > 0)));

  const submit = async () => {
    if (!ready) return;
    setBusy(true);
    try {
      await repo.createCalendarEvents(
        dates.map((d) => ({
          owner_id: ownerId,
          title: title.trim(),
          date: d,
          category,
          note: note.trim() || null,
          created_by: ownerId, // personal event — added by the owner
        })),
      );
      await onDone();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card mb-5" ref={formRef}>
      <div className="inline form-row">
        <div className="field">
          <label>What is it?</label>
          <input
aria-label="What is it?"             value={title}
            placeholder="e.g. Dentist appointment, Study group…"
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className="field w-date">
          <label>Date</label>
          <input aria-label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="field w-mid">
          <label>Type</label>
          <select aria-label="Type" value={category} onChange={(e) => setCategory(e.target.value as CalendarEventCategory)}>
            {CALENDAR_CATEGORIES.filter((c) => c.key !== 'counseling').map((c) => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="field">
        <label>Note <span className="hint">(optional)</span></label>
        <input aria-label="Note" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div className="inline form-row repeat-row">
        <div className="field w-mid">
          <label>Repeat</label>
          <select aria-label="Repeat" value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat)}>
            <option value="none">Doesn't repeat</option>
            <option value="weekly">Every week</option>
            <option value="fortnightly">Every two weeks</option>
          </select>
        </div>
        {repeating && (
          <div className="field w-date">
            <label>Until</label>
            <input aria-label="Until" type="date" min={date} value={until} onChange={(e) => setUntil(e.target.value)} />
          </div>
        )}
      </div>
      {repeating && (
        <p className="repeat-summary" aria-live="polite">
          {!until
            ? 'Pick an end date to see what this creates.'
            : dates.length === 0
              ? 'The end date is before the first date.'
              : (dates.length === 1
                  ? `Creates 1 item, ${shortDate(dates[0])}`
                  : `Creates ${dates.length} items, ${shortDate(dates[0])} – ${shortDate(dates[dates.length - 1])}`) +
                (capped ? ' (the most it makes at once; add more later)' : '') +
                '. Each is its own item, so deleting one leaves the rest.'}
        </p>
      )}
      <div className="row-between">
        <span className="muted text-xs">
          Events are personal — only you see them on your calendar.
        </span>
        <div className="inline gap-1">
          <button className="btn ghost small" onClick={onCancel}>Cancel</button>
          <button className="btn small" disabled={!ready || busy} onClick={submit}>
            {busy ? 'Adding…' : repeating && dates.length > 1 ? `Add ${dates.length} to calendar` : 'Add to calendar'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** "Jan 9" */
const shortDate = (iso: string) => {
  const d = parseISO(iso);
  return `${MONTH_NAMES[d.getMonth()].slice(0, 3)} ${d.getDate()}`;
};

const previewDate = (iso: string) =>
  new Date(iso + 'T00:00:00').toLocaleDateString(DATE_LOCALE, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

/**
 * The fast path: one line, "Math §4.3 due Friday". The date comes from
 * chrono-node and the course from the student's own classes. Nothing is added
 * until the student has seen the parse underneath, where the date and the
 * course are controls they can correct. A date is never guessed silently: when
 * none is found the line says which day it fell back to.
 */
function QuickAdd({
  ownerId,
  classes,
  canPostToClass,
  classPostingAvailable,
  marketAvailable,
  fallbackDate,
  open,
  focusKey,
  onAdded,
  onClose,
  onMoreOptions,
}: {
  ownerId: string;
  classes: ClassInfo[];
  canPostToClass: boolean;
  classPostingAvailable: boolean;
  marketAvailable: boolean;
  fallbackDate: string;
  open: boolean;
  focusKey: number;
  onAdded: () => Promise<void>;
  onClose: () => void;
  onMoreOptions: (title: string, date: string) => void;
}) {
  const [text, setText] = useState('');
  // What the student set by hand wins over the parse until the line is cleared.
  const [dateOverride, setDateOverride] = useState<string | null>(null);
  const [courseOverride, setCourseOverride] = useState<string | null | undefined>(undefined);
  // Just me by default: the quieter mistake is a private note, not a wrong
  // date sent to thirty people.
  const [audience, setAudience] = useState<'me' | 'class'>('me');
  const [busy, setBusy] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusKey === 0) return;
    if (window.matchMedia('(max-width: 640px)').matches) {
      boxRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
    inputRef.current?.focus({ preventScroll: true });
  }, [focusKey]);

  const parsed = useMemo(
    () => parseQuickAdd(text, classes, fallbackDate),
    [text, classes, fallbackDate],
  );
  const date = dateOverride ?? parsed.date;
  const classId = courseOverride === undefined ? parsed.classId : courseOverride;
  const cls = classes.find((c) => c.id === classId);
  const title = quickTitle(parsed.title, cls);
  const typed = text.trim().length > 0;
  // A class post needs a class: one of the student's own, matched or picked.
  const classUnavailable = !classPostingAvailable
    ? "Posting for your class isn't switched on here yet."
    : !cls
      ? 'My class needs one of your courses: name it, or pick it above.'
      : null;
  const toClass = canPostToClass && audience === 'class' && !classUnavailable && cls;

  const reset = () => {
    setText('');
    setDateOverride(null);
    setCourseOverride(undefined);
    setAudience('me');
  };

  const submit = async () => {
    if (!parsed.title || busy) return;
    setBusy(true);
    try {
      if (toClass) {
        // A real assignment for the class, exactly like a teacher's: it goes
        // to the class's Market. created_by is the student, which is all that
        // marks it as a class post. The poster has it, so it goes straight
        // onto their own calendar (Phase 5); classmates pick it if it applies.
        const posted = await repo.createAssignment({
          class_id: cls.id,
          title: parsed.title,
          description: null,
          assigned_date: today(),
          due_date: date,
          type: 'homework',
          link: null,
          created_by: ownerId,
        });
        if (marketAvailable) await repo.setConfirmed(posted.id, ownerId, true);
      } else {
        await repo.createCalendarEvent({
          owner_id: ownerId,
          title,
          date,
          category: 'event',
          note: null,
          created_by: ownerId, // personal — added by the owner
        });
      }
      reset();
      onClose();
      await onAdded();
    } finally {
      setBusy(false);
    }
  };

  const fellBack = !parsed.dateFound && dateOverride === null;
  return (
    // At rest on a desktop this is a line, not a box: it gains its border and
    // its Add button on focus, or once something is typed (.has-text).
    <div className={'quick-add' + (open ? ' is-open' : '') + (typed ? ' has-text' : '')} ref={boxRef}>
      <form
        className="quick-add-row"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          ref={inputRef}
          className="quick-add-input"
          aria-label="Add to your calendar"
          placeholder={'Add something: "Math §4.3 due Friday"'}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (!e.target.value.trim()) reset();
          }}
        />
        <button type="submit" className="btn small quick-add-submit" disabled={!parsed.title || busy}>
          {busy ? 'Adding…' : toClass ? 'Post' : 'Add'}
        </button>
        <button
          type="button"
          className="btn ghost small quick-add-more"
          onClick={() => {
            onMoreOptions(typed ? title : '', date);
            reset();
          }}
        >
          More options
        </button>
        <button type="button" className="btn ghost small quick-add-cancel" onClick={() => { reset(); onClose(); }}>
          Cancel
        </button>
      </form>

      {typed && (
        <p className="quick-add-preview" aria-live="polite">
          <span className="quick-chip">
            <Icon name="calendar" size="0.9em" />
            {previewDate(date)}
            {/* Invisible, over the chip: clicking the chip opens the picker. */}
            <input
              type="date"
              aria-label="Date"
              value={date}
              onClick={(e) => e.currentTarget.showPicker?.()}
              onChange={(e) => e.target.value && setDateOverride(e.target.value)}
            />
          </span>
          {fellBack && (
            <span className="quick-add-note">
              no date found, so {fallbackDate === today() ? 'today' : 'the day you picked'}
            </span>
          )}
          <span className="quick-sep">·</span>
          <select
            className="quick-chip"
            aria-label="Course"
            value={classId ?? ''}
            onChange={(e) => setCourseOverride(e.target.value || null)}
          >
            <option value="">No course</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <span className="quick-sep">·</span>
          <span className="quick-add-title">
            {parsed.title ? `“${parsed.title}”` : <em>type what it is</em>}
          </span>
        </p>
      )}

      {typed && canPostToClass && (
        <div className="quick-add-audience">
          <div className="toggle-group" role="group" aria-label="Who gets this">
            <button
              type="button"
              className={'toggle' + (!toClass ? ' on' : '')}
              aria-pressed={!toClass}
              onClick={() => setAudience('me')}
            >
              Just me
            </button>
            <button
              type="button"
              className={'toggle' + (toClass ? ' on' : '')}
              aria-pressed={Boolean(toClass)}
              disabled={Boolean(classUnavailable)}
              onClick={() => setAudience('class')}
            >
              My class
            </button>
          </div>
          {classUnavailable ? (
            <span className="quick-add-why">{classUnavailable}</span>
          ) : toClass ? (
            <span className="quick-add-why">
              {marketAvailable
                ? `It goes on your calendar and into the ${cls.name} Market, with your name on it.`
                : `Everyone in ${cls.name} gets this, with your name on it.`}
            </span>
          ) : null}
          {/* Said where the post is made, because a school that hears
              "students post the homework" will ask, and this is the answer. */}
          {toClass && <p className="quick-add-honest">Class posts share due dates, not answers.</p>}
        </div>
      )}
    </div>
  );
}
