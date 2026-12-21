import { useEffect, useState, type ReactNode } from 'react';
import {
  MONTH_NAMES,
  WEEKDAY_NAMES,
  addDays,
  monthGrid,
  parseISO,
  startOfWeek,
  today as todayISO,
  toISODate,
  weekCells,
  type CalendarCell,
  DATE_LOCALE,
} from '../lib/dates';
import { isEmbedded } from '../lib/embed';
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
  /**
   * For an assignment a classmate posted for the class, a few words on who
   * posted it and whether anyone has confirmed it ("from Leo, unconfirmed");
   * null for a teacher's. Nothing is posted under a name nobody can see.
   */
  postLabel?: (a: Assignment) => string | null;
  /**
   * The page's own controls (filters, actions), placed between the month row
   * and the grid. Given the Month / Week switch on a phone, where the month
   * row has no room for it, to put first on the chip row; null on a desktop.
   */
  toolbar?: (viewSwitch: ReactNode) => ReactNode;
  /** Export, as an icon on the month row after the arrows. */
  onExport?: () => void;
  /**
   * Desktop drag (Phase 5): which items may be dragged, and what a drop on
   * another day does. Only ever the viewer's own: a student's picked copy, or
   * an event they added. Phones don't drag; their cards have a date control.
   */
  canMoveAssignment?: (a: Assignment) => boolean;
  canMoveEvent?: (e: CalendarEvent) => boolean;
  onMoveAssignment?: (a: Assignment, iso: string) => void;
  onMoveEvent?: (e: CalendarEvent, iso: string) => void;
}

/** What a drag carries: "a:<id>" for an assignment, "e:<id>" for an event. */
const DRAG_TYPE = 'application/x-homework-hub';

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

type View = 'month' | 'week';
/** The chosen view, kept across reloads. */
const VIEW_KEY = 'hwhub.calendar.view';

function savedView(): View {
  // The landing's phones always show the month, whatever this browser last chose.
  if (isEmbedded) return 'month';
  try {
    return localStorage.getItem(VIEW_KEY) === 'week' ? 'week' : 'month';
  } catch {
    return 'month';
  }
}

const SHORT_MONTH = (d: Date) => MONTH_NAMES[d.getMonth()].slice(0, 3);

/** "Dec 13 – 19", or "Dec 27 – Jan 2" when the week crosses a month. */
function weekTitle(startISO: string): string {
  const start = parseISO(startISO);
  const end = parseISO(addDays(startISO, 6));
  const right = start.getMonth() === end.getMonth()
    ? `${end.getDate()}`
    : `${SHORT_MONTH(end)} ${end.getDate()}`;
  const year = end.getFullYear() === new Date().getFullYear() ? '' : `, ${end.getFullYear()}`;
  return `${SHORT_MONTH(start)} ${start.getDate()} – ${right}${year}`;
}

const categoryStyle = (cat: CalendarEvent['category']) =>
  CALENDAR_CATEGORIES.find((c) => c.key === cat) ?? CALENDAR_CATEGORIES[0];

const longDate = (iso: string) =>
  parseISO(iso).toLocaleDateString(DATE_LOCALE, {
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
  postLabel,
  toolbar,
  onExport,
  canMoveAssignment,
  canMoveEvent,
  onMoveAssignment,
  onMoveEvent,
}: Props) {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  /** Desktop: the day whose full item list is expanded (by clicking "+N more"). */
  const [expandedDay, setExpandedDay] = useState<string | null>(null);
  /**
   * The day in focus. On a phone, the one listed under the grid. In every
   * layout, the day whose week opens when switching to week view.
   */
  const [selectedDay, setSelectedDay] = useState(todayISO());
  const [view, setViewState] = useState<View>(savedView);
  /** Week view: the Sunday that starts the week shown. */
  const [weekStart, setWeekStart] = useState(() => startOfWeek(todayISO()));
  const isPhone = useMediaQuery(PHONE);
  /** Desktop drag: the day the dragged item is over, to show where it lands. */
  const [dropDay, setDropDay] = useState<string | null>(null);

  const dragStart = (kind: 'a' | 'e', id: string) => (ev: React.DragEvent) => {
    ev.dataTransfer.setData(DRAG_TYPE, `${kind}:${id}`);
    ev.dataTransfer.effectAllowed = 'move';
  };
  const isOurDrag = (ev: React.DragEvent) => ev.dataTransfer.types.includes(DRAG_TYPE);
  const drop = (iso: string) => (ev: React.DragEvent) => {
    setDropDay(null);
    if (!isOurDrag(ev)) return;
    ev.preventDefault();
    const [kind, id] = ev.dataTransfer.getData(DRAG_TYPE).split(':');
    if (kind === 'a') {
      const a = assignments.find((x) => x.id === id);
      if (a && a.due_date !== iso) onMoveAssignment?.(a, iso);
    } else {
      const e = events.find((x) => x.id === id);
      if (e && e.date !== iso) onMoveEvent?.(e, iso);
    }
  };
  // Every cell takes a drop, inside the month or not: dragging to the 1st of
  // next month from the last row is a fair thing to do.
  const dropTarget = (iso: string) => ({
    onDragOver: (ev: React.DragEvent) => {
      if (!isOurDrag(ev)) return;
      ev.preventDefault();
      ev.dataTransfer.dropEffect = 'move';
      if (dropDay !== iso) setDropDay(iso);
    },
    onDragLeave: (ev: React.DragEvent) => {
      if (!(ev.currentTarget as Node).contains(ev.relatedTarget as Node | null)) {
        setDropDay((d) => (d === iso ? null : d));
      }
    },
    onDrop: drop(iso),
  });

  const cells = view === 'week' ? weekCells(weekStart) : monthGrid(year, month);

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

  const setView = (next: View) => {
    try {
      if (!isEmbedded) localStorage.setItem(VIEW_KEY, next);
    } catch {
      // Private mode can refuse storage; the view still switches for now.
    }
    setExpandedDay(null);
    if (next === 'week') {
      setWeekStart(startOfWeek(selectedDay));
    } else if (view === 'week') {
      // Back to the month holding the day in focus.
      const d = parseISO(selectedDay);
      setYear(d.getFullYear());
      setMonth(d.getMonth());
    }
    setViewState(next);
  };

  // In week view the arrows step a week; Today lands on the week containing it.
  const stepWeek = (delta: number) => {
    const start = addDays(weekStart, delta * 7);
    setWeekStart(start);
    const t = todayISO();
    setSelectedDay(t >= start && t <= addDays(start, 6) ? t : start);
  };

  const step = (delta: number) => {
    if (view === 'week') return stepWeek(delta);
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
    setWeekStart(startOfWeek(todayISO()));
    setExpandedDay(null);
    setSelectedDay(todayISO());
  };

  // One choice of two, so one segmented track rather than two buttons.
  const viewSwitch = (
    <div className="toggle-group calendar-view" role="group" aria-label="Calendar view">
      {(['month', 'week'] as const).map((v) => (
        <button
          key={v}
          className={`toggle ${view === v ? 'on' : ''}`}
          aria-pressed={view === v}
          onClick={() => setView(v)}
        >
          {v === 'month' ? 'Month' : 'Week'}
        </button>
      ))}
    </div>
  );

  const unit = view === 'week' ? 'week' : 'month';
  const title = view === 'week'
    ? weekTitle(weekStart)
    // A phone's month row also holds the view switch, so the month is short.
    : `${MONTH_NAMES[month]} ${year}`;

  const cellClass = (cell: CalendarCell) =>
    'calendar-cell' +
    (cell.inMonth ? '' : ' muted-cell') +
    (cell.isToday ? ' today' : '') +
    (cell.isPast ? ' is-past' : '');

  return (
    <div className="calendar">
      {/* One pattern on every screen: the month on the left as the page's
          heading, Today and the arrows on the right. Only the sizes change.
          The Month / Week switch sits left of Today on a desktop; a phone's
          row is full, so there it leads the chip row instead. */}
      <div className="calendar-head">
        <h1 className="calendar-month">{title}</h1>
        <div className="calendar-nav">
          {!isPhone && viewSwitch}
          <button className="btn ghost small" onClick={goToday}>Today</button>
          <button className="btn ghost small calendar-arrow" aria-label={`Previous ${unit}`} title={`Previous ${unit}`} onClick={() => step(-1)}>
            <Icon name="chevron-left" />
          </button>
          <button className="btn ghost small calendar-arrow" aria-label={`Next ${unit}`} title={`Next ${unit}`} onClick={() => step(1)}>
            <Icon name="chevron-right" />
          </button>
          {/* Export is a rare job, so it is an icon after the arrows on every
              screen rather than a button competing with the content. */}
          {onExport && (
            <button className="btn ghost small calendar-arrow" aria-label="Export (.ics)" title="Export (.ics)" onClick={onExport}>
              <Icon name="upload" />
              <span className="visually-hidden">Export (.ics)</span>
            </button>
          )}
        </div>
      </div>

      {toolbar?.(isPhone ? viewSwitch : null)}

      {isPhone && view === 'week' ? (
        // Seven 50px columns would repeat the phone mistake the month grid
        // fixed, so a phone's week is a list: each day and its rows, in order.
        <div className="calendar-week-list">
          {cells.map((cell) => (
            <DayList
              key={cell.iso}
              iso={cell.iso}
              assignments={day(cell.iso).assignments}
              events={day(cell.iso).events}
              classById={classById}
              onSelectAssignment={onSelectAssignment}
              onSelectEvent={onSelectEvent}
              onAddOnDate={onAddOnDate}
              isDone={isDone}
              postLabel={postLabel}
              inWeek
            />
          ))}
        </div>
      ) : isPhone ? (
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
            postLabel={postLabel}
          />
        </>
      ) : (
        <>
          <div className={'calendar-grid' + (view === 'week' ? ' is-week' : '')}>
            {WEEKDAY_NAMES.map((w) => (
              <div className="calendar-weekday" key={w}>{w}</div>
            ))}
            {cells.map((cell) => {
              const { assignments: dayAssignments, events: dayEvents } = day(cell.iso);
              // A week's columns have the room to list everything: no cap.
              const expanded = view === 'week' || expandedDay === cell.iso;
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
                <div
                  key={cell.iso}
                  className={cellClass(cell) + (dropDay === cell.iso ? ' is-drop-target' : '')}
                  data-date={cell.iso}
                  {...dropTarget(cell.iso)}
                >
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
                      const movable = Boolean(onMoveAssignment && canMoveAssignment?.(a));
                      return (
                        <button
                          key={a.id}
                          draggable={movable}
                          onDragStart={movable ? dragStart('a', a.id) : undefined}
                          onDragEnd={() => setDropDay(null)}
                          // Assignments are filled pastel bars; personal events are grey.
                          className={'calendar-item is-assignment' + state.className + (movable ? ' is-movable' : '')}
                          style={pastelVars(cls?.subject)}
                          // Overdue is said in words too, not only by the red edge.
                          title={`${state.overdue ? 'Overdue' : state.done ? 'Done' : 'Assignment'} · ${a.title}${cls ? ' · ' + cls.name : ''}${postLabel?.(a) ? ' · ' + postLabel(a) : ''}`}
                          onClick={() => onSelectAssignment?.(a)}
                        >
                          <span className="calendar-item-label">{a.title}</span>
                        </button>
                      );
                    })}
                    {shownEvents.map((e) => {
                      const s = categoryStyle(e.category);
                      const movable = Boolean(onMoveEvent && canMoveEvent?.(e));
                      return (
                        <button
                          key={e.id}
                          draggable={movable}
                          onDragStart={movable ? dragStart('e', e.id) : undefined}
                          onDragEnd={() => setDropDay(null)}
                          className={'calendar-item is-event' + (movable ? ' is-movable' : '')}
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
                    {expanded && view === 'month' && (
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
            added. Use the <strong>+</strong> on any day to add one
            {(onMoveAssignment || onMoveEvent) && <>, or drag your own to another day</>}.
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
  postLabel,
  inWeek = false,
}: {
  iso: string;
  assignments: Assignment[];
  events: CalendarEvent[];
  classById: (id: string) => ClassInfo | undefined;
  onSelectAssignment?: (a: Assignment) => void;
  onSelectEvent?: (e: CalendarEvent) => void;
  onAddOnDate?: (iso: string) => void;
  isDone?: (assignmentId: string) => boolean;
  postLabel?: (a: Assignment) => string | null;
  /** One of seven in the phone's week list, rather than the day under the grid. */
  inWeek?: boolean;
}) {
  const isPast = iso < todayISO();
  const isToday = iso === todayISO();
  const empty = assignments.length === 0 && events.length === 0;
  return (
    <section
      className={'calendar-day' + (inWeek ? ' in-week' : '') + (inWeek && isPast ? ' is-past' : '') + (isToday ? ' is-today' : '')}
      aria-live={inWeek ? undefined : 'polite'}
    >
      <div className="calendar-day-head">
        <h3>
          {longDate(iso)}
          {inWeek && isToday && <span className="calendar-day-today">Today</span>}
        </h3>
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
                    {[cls?.name, postLabel?.(a), state.overdue && 'Overdue', state.done && 'Done']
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
