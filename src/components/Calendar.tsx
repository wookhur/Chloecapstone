import { useEffect, useState, type ReactNode } from 'react';
import {
  MONTH_NAMES,
  WEEKDAY_NAMES,
  monthGrid,
  parseISO,
  today as todayISO,
  toISODate,
  type CalendarCell,
} from '../lib/dates';
import { pastelVars, subjectPastel } from '../lib/subjectPastel';
import {
  CALENDAR_CATEGORIES,
  type Assignment,
  type CalendarEvent,
  type ClassInfo,
} from '../lib/types';
import Icon, { type IconName } from './Icon';

interface Props {
  assignments: Assignment[];
  events: CalendarEvent[];
  classById: (id: string) => ClassInfo | undefined;
  onSelectAssignment?: (a: Assignment) => void;
  onSelectEvent?: (e: CalendarEvent) => void;
  /** Called when a day cell's "+" is clicked, to add an event on that date. */
  onAddOnDate?: (iso: string) => void;
  /**
   * Whether the viewer has ticked an assignment off. Only students can, so
   * leave it out for anyone else and nothing is ever shown as overdue.
   */
  isDone?: (assignmentId: string) => boolean;
  /** The page's own controls (filters, actions), placed between the month row and the grid. */
  toolbar?: ReactNode;
  /** Phone only: Export sits on the month row as an icon, after the arrows. */
  onExport?: () => void;
}

/**
 * Class names for an assignment's state. Done work fades wherever it sits.
 * Work that is past due and not done is the most urgent thing on the
 * calendar, so it is the one thing on a past day that does not fade.
 */
function assignmentState(
  a: Assignment,
  isPast: boolean,
  isDone?: (id: string) => boolean,
): { done: boolean; overdue: boolean; className: string } {
  const done = isDone?.(a.id) ?? false;
  const overdue = Boolean(isDone) && isPast && !done;
  return {
    done,
    overdue,
    className: (done ? ' is-done' : '') + (overdue ? ' is-overdue' : ''),
  };
}

/** How many items a day cell shows before collapsing the rest behind "+N more". */
const MAX_ITEMS = 4;
/** How many coloured dots a day shows on the phone grid. */
const MAX_DOTS = 3;
/** Same width as the phone breakpoint in styles.css. */
const PHONE = '(max-width: 640px)';

const categoryStyle = (cat: CalendarEvent['category']) =>
  CALENDAR_CATEGORIES.find((c) => c.key === cat) ?? CALENDAR_CATEGORIES[0];

const longDate = (iso: string) =>
  parseISO(iso).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

/** True while the window matches a media query, updated as it is resized. */
function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

/**
 * A month calendar of assignments due and hand-added events.
 *
 * Two layouts over the same data. On a desktop each day lists its items as
 * pastel bars. A phone is too narrow for that (a 50px column fits about one
 * letter of a title), so it gets the pattern phone calendars use: a compact
 * grid where each day shows up to three coloured dots, and tapping a day lists
 * everything on it underneath. Only one layout is rendered at a time.
 */
export default function Calendar({
  assignments,
  events,
  classById,
  onSelectAssignment,
  onSelectEvent,
  onAddOnDate,
  isDone,
  toolbar,
  onExport,
}: Props) {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  /** Desktop: the day whose full item list is expanded (by clicking "+N more"). */
  const [expandedDay, setExpandedDay] = useState<string | null>(null);
  /** Phone: the day whose items are listed under the grid. */
  const [selectedDay, setSelectedDay] = useState(todayISO());
  const isPhone = useMediaQuery(PHONE);

  const cells = monthGrid(year, month);

  const assignmentsByDay = new Map<string, Assignment[]>();
  for (const a of assignments) {
    const list = assignmentsByDay.get(a.due_date) ?? [];
    list.push(a);
    assignmentsByDay.set(a.due_date, list);
  }
  const eventsByDay = new Map<string, CalendarEvent[]>();
  for (const e of events) {
    const list = eventsByDay.get(e.date) ?? [];
    list.push(e);
    eventsByDay.set(e.date, list);
  }
  const day = (iso: string) => ({
    assignments: assignmentsByDay.get(iso) ?? [],
    events: eventsByDay.get(iso) ?? [],
  });

  const step = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
    setExpandedDay(null);
    // Land on today if it's in the new month, otherwise on the 1st.
    const backToThisMonth =
      d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth();
    setSelectedDay(backToThisMonth ? todayISO() : toISODate(d));
  };

  const goToday = () => {
    setYear(today.getFullYear());
    setMonth(today.getMonth());
    setExpandedDay(null);
    setSelectedDay(todayISO());
  };

  const cellClass = (cell: CalendarCell) =>
    'calendar-cell' +
    (cell.inMonth ? '' : ' muted-cell') +
    (cell.isToday ? ' today' : '') +
    (cell.isPast ? ' is-past' : '');

  return (
    <div className="calendar">
      {/* One pattern on every screen: the month on the left as the page's
          heading, Today and the arrows on the right. Only the sizes change. */}
      <div className="calendar-head">
        <h1 className="calendar-month">{MONTH_NAMES[month]} {year}</h1>
        <div className="calendar-nav">
          <button className="btn ghost small" onClick={goToday}>Today</button>
          <button className="btn ghost small calendar-arrow" aria-label="Previous month" title="Previous month" onClick={() => step(-1)}>
            <Icon name="chevron-left" />
          </button>
          <button className="btn ghost small calendar-arrow" aria-label="Next month" title="Next month" onClick={() => step(1)}>
            <Icon name="chevron-right" />
          </button>
          {/* On a phone the page's action buttons are gone from above the grid
              (adding happens from the day list), so Export lives here. */}
          {isPhone && onExport && (
            <button className="btn ghost small calendar-arrow" aria-label="Export (.ics)" title="Export (.ics)" onClick={onExport}>
              <Icon name="upload" />
            </button>
          )}
        </div>
      </div>

      {toolbar}

      {isPhone ? (
        <>
          <div className="calendar-grid is-compact">
            {WEEKDAY_NAMES.map((w) => (
              <div className="calendar-weekday" key={w}>{w}</div>
            ))}
            {cells.map((cell) => {
              const { assignments: as, events: es } = day(cell.iso);
              const count = as.length + es.length;
              // Assignments first, then events, the same order as the list below.
              const dots = [
                ...as.map((a) => ({
                  key: a.id,
                  color: subjectPastel(classById(a.class_id)?.subject).text,
                  className: assignmentState(a, cell.isPast, isDone).className,
                })),
                // Events are neutral here too, matching their grey bars on desktop.
                ...es.map((e) => ({ key: e.id, color: 'var(--cal-ink)', className: '' })),
              ].slice(0, MAX_DOTS);
              const selected = cell.iso === selectedDay;
              // A 5px dot can't carry "overdue", so the day's numeral does.
              const hasOverdue = as.some((a) => assignmentState(a, cell.isPast, isDone).overdue);
              return (
                <button
                  key={cell.iso}
                  className={cellClass(cell) + (selected ? ' is-selected' : '') + (hasOverdue ? ' has-overdue' : '')}
                  aria-pressed={selected}
                  aria-label={`${longDate(cell.iso)}, ${count === 0 ? 'nothing due' : `${count} item${count === 1 ? '' : 's'}`}${hasOverdue ? ', overdue work' : ''}`}
                  onClick={() => setSelectedDay(cell.iso)}
                >
                  <span className="calendar-date">{cell.date.getDate()}</span>
                  <span className="calendar-dots" aria-hidden="true">
                    {dots.map((d) => (
                      <span key={d.key} className={'calendar-dot' + d.className} style={{ background: d.color }} />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>

          <DayList
            iso={selectedDay}
            assignments={day(selectedDay).assignments}
            events={day(selectedDay).events}
            classById={classById}
            onSelectAssignment={onSelectAssignment}
            onSelectEvent={onSelectEvent}
            onAddOnDate={onAddOnDate}
            isDone={isDone}
          />
        </>
      ) : (
        <>
          <div className="calendar-grid">
            {WEEKDAY_NAMES.map((w) => (
              <div className="calendar-weekday" key={w}>{w}</div>
            ))}
            {cells.map((cell) => {
              const { assignments: dayAssignments, events: dayEvents } = day(cell.iso);
              const expanded = expandedDay === cell.iso;
              // One shared cap across both kinds. Assignments come first, so homework
              // is never the thing hidden behind "+N more" to make room for an event.
              const room = expanded ? Infinity : MAX_ITEMS;
              const shownAssignments = dayAssignments.slice(0, room);
              const shownEvents = dayEvents.slice(0, Math.max(0, room - shownAssignments.length));
              const hidden =
                dayAssignments.length +
                dayEvents.length -
                shownAssignments.length -
                shownEvents.length;

              return (
                <div key={cell.iso} className={cellClass(cell)}>
                  <div className="calendar-cell-head">
                    <span className="calendar-date">{cell.date.getDate()}</span>
                    {onAddOnDate && cell.inMonth && (
                      <button
                        className="calendar-add"
                        title={`Add an event on ${longDate(cell.iso)}`}
                        aria-label={`Add an event on ${longDate(cell.iso)}`}
                        onClick={() => onAddOnDate(cell.iso)}
                      >
                        +
                      </button>
                    )}
                  </div>
                  <div className="calendar-items">
                    {shownAssignments.map((a) => {
                      const cls = classById(a.class_id);
                      const state = assignmentState(a, cell.isPast, isDone);
                      return (
                        <button
                          key={a.id}
                          // Assignments are filled pastel bars; personal events are grey.
                          className={'calendar-item is-assignment' + state.className}
                          style={pastelVars(cls?.subject)}
                          // Overdue is said in words too, not only by the red edge.
                          title={`${state.overdue ? 'Overdue' : state.done ? 'Done' : 'Assignment'} · ${a.title}${cls ? ' · ' + cls.name : ''}`}
                          onClick={() => onSelectAssignment?.(a)}
                        >
                          <span className="calendar-item-label">{a.title}</span>
                        </button>
                      );
                    })}
                    {shownEvents.map((e) => {
                      const s = categoryStyle(e.category);
                      return (
                        <button
                          key={e.id}
                          className="calendar-item is-event"
                          title={`${s.label} · ${e.title}`}
                          onClick={() => onSelectEvent?.(e)}
                        >
                          <Icon name={s.icon as IconName} size="0.85em" />
                          <span className="calendar-item-label">{e.title}</span>
                        </button>
                      );
                    })}
                    {hidden > 0 && (
                      <button
                        className="calendar-more"
                        aria-label={`Show ${hidden} more item${hidden === 1 ? '' : 's'} on ${longDate(cell.iso)}`}
                        onClick={() => setExpandedDay(cell.iso)}
                      >
                        +{hidden} more
                      </button>
                    )}
                    {expanded && (
                      <button
                        className="calendar-more"
                        aria-label={`Collapse ${longDate(cell.iso)}`}
                        onClick={() => setExpandedDay(null)}
                      >
                        Show less
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="meta calendar-caption">
            Coloured bars are course assignments; grey ones with an icon are events you
            added. Use the <strong>+</strong> on any day to add one.
          </p>
        </>
      )}
    </div>
  );
}

/** Phone only: everything on one day, as full-width rows under the grid. */
function DayList({
  iso,
  assignments,
  events,
  classById,
  onSelectAssignment,
  onSelectEvent,
  onAddOnDate,
  isDone,
}: {
  iso: string;
  assignments: Assignment[];
  events: CalendarEvent[];
  classById: (id: string) => ClassInfo | undefined;
  onSelectAssignment?: (a: Assignment) => void;
  onSelectEvent?: (e: CalendarEvent) => void;
  onAddOnDate?: (iso: string) => void;
  isDone?: (assignmentId: string) => boolean;
}) {
  const isPast = iso < todayISO();
  const empty = assignments.length === 0 && events.length === 0;
  return (
    <section className="calendar-day" aria-live="polite">
      <div className="calendar-day-head">
        <h3>{longDate(iso)}</h3>
        {onAddOnDate && (
          <button
            className="btn ghost small"
            aria-label={`Add an event on ${longDate(iso)}`}
            onClick={() => onAddOnDate(iso)}
          >
            + Add
          </button>
        )}
      </div>

      {empty ? (
        <p className="calendar-day-empty">Nothing due.</p>
      ) : (
        <div className="calendar-day-list">
          {assignments.map((a) => {
            const cls = classById(a.class_id);
            const state = assignmentState(a, isPast, isDone);
            return (
              <button
                key={a.id}
                className={'calendar-item is-assignment is-row' + state.className}
                style={pastelVars(cls?.subject)}
                onClick={() => onSelectAssignment?.(a)}
              >
                <span className="calendar-item-text">
                  <span className="calendar-item-label">{a.title}</span>
                  <span className="calendar-item-sub">
                    {[cls?.name, state.overdue && 'Overdue', state.done && 'Done']
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
              </button>
            );
          })}
          {events.map((e) => {
            const s = categoryStyle(e.category);
            return (
              <button
                key={e.id}
                className="calendar-item is-event is-row"
                onClick={() => onSelectEvent?.(e)}
              >
                <Icon name={s.icon as IconName} size="1em" />
                <span className="calendar-item-text">
                  <span className="calendar-item-label">{e.title}</span>
                  <span className="calendar-item-sub">{s.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
