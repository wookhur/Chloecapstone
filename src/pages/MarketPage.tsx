import { useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import * as repo from '../lib/repository';
import { today } from '../lib/dates';
import { displayName } from '../lib/names';
import { subjectColor } from '../lib/subjectColor';
import { fullDate, takenCount, takenLabel, unpickedAssignments } from '../lib/market';
import type { Assignment, ClassInfo } from '../lib/types';

/**
 * Phase 5: the Market. Everything posted to a student's classes that they
 * haven't put on their calendar, grouped by course, with who posted it and how
 * many classmates have taken it. Add puts it on the calendar at the posted
 * date; a post nobody picks bothers nobody.
 *
 * "Picked" lists what they have taken, so something added by mistake can come
 * off again. Removing takes it off their calendar only.
 */
export default function MarketPage() {
  const {
    currentUser,
    assignments,
    myClassIds,
    classById,
    profileById,
    confirmations,
    myPicks,
    marketAvailable,
    refresh,
  } = useApp();
  const [view, setView] = useState<'pick' | 'picked'>('pick');
  const [busy, setBusy] = useState<string | null>(null);

  const from = today();
  const toPick = useMemo(
    () => unpickedAssignments(assignments, myClassIds, myPicks, from),
    [assignments, myClassIds, myPicks, from],
  );
  // What's still to come, at either date: last month's homework isn't worth
  // scrolling past to undo a mistake made today.
  const picked = useMemo(() => {
    const mine = new Set(myClassIds);
    return assignments.filter((a) => {
      const own = myPicks.get(a.id);
      return mine.has(a.class_id) && own && (a.due_date >= from || (own.due_date ?? '') >= from);
    });
  }, [assignments, myClassIds, myPicks, from]);

  if (!currentUser) return <div className="empty">Select a user to begin.</div>;
  // The Market is a student's view; a teacher's calendar has their classes' work.
  if (currentUser.role !== 'student') return <Navigate to="/calendar" replace />;

  const isTeacherPost = (a: Assignment) => profileById(a.created_by ?? '')?.role === 'teacher';
  const postedBy = (a: Assignment) => {
    const author = a.created_by ? profileById(a.created_by) : undefined;
    if (!author) return null;
    if (author.id === currentUser.id) return 'Posted by you';
    return `Posted by ${displayName(author)}${author.role === 'teacher' ? ' (teacher)' : ''}`;
  };

  const run = async (key: string, work: () => Promise<unknown>) => {
    setBusy(key);
    try {
      await work();
      await refresh();
    } finally {
      setBusy(null);
    }
  };
  const add = (ids: string[], key: string) => run(key, () => repo.addPicks(ids, currentUser.id));
  const remove = (id: string) => run(id, () => repo.setConfirmed(id, currentUser.id, false));

  const list = view === 'pick' ? toPick : picked;
  // By course, then a teacher's post above students', then newest first.
  const groups = new Map<string, Assignment[]>();
  for (const a of list) groups.set(a.class_id, [...(groups.get(a.class_id) ?? []), a]);
  const courses = [...groups.keys()]
    .map((id) => classById(id))
    .filter((c): c is ClassInfo => Boolean(c))
    .sort((a, b) => a.name.localeCompare(b.name));
  const order = (a: Assignment, b: Assignment) =>
    Number(isTeacherPost(b)) - Number(isTeacherPost(a)) ||
    (b.created_at ?? '').localeCompare(a.created_at ?? '') ||
    a.due_date.localeCompare(b.due_date);

  return (
    <div className="market">
      {/* No standing paragraph: the To pick / Picked switch says what the page
          is. What the Market is for is said in the empty state, where it helps. */}
      <div className="page-head">
        <h1>Market</h1>
      </div>

      {!marketAvailable ? (
        <p className="market-unavailable" role="status">
          The Market isn't switched on here yet, so your calendar shows all of your classes' work.
        </p>
      ) : (
        <>
          <div className="toggle-group market-view" role="group" aria-label="Show">
            <button
              className={`toggle ${view === 'pick' ? 'on' : ''}`}
              aria-pressed={view === 'pick'}
              onClick={() => setView('pick')}
            >
              To pick · <span className="num">{toPick.length}</span>
            </button>
            <button
              className={`toggle ${view === 'picked' ? 'on' : ''}`}
              aria-pressed={view === 'picked'}
              onClick={() => setView('picked')}
            >
              Picked · <span className="num">{picked.length}</span>
            </button>
          </div>

          {courses.length === 0 && (
            <div className="empty">
              {view === 'pick'
                ? myClassIds.length === 0
                  ? 'Pick your classes first, and what they post shows up here.'
                  : "You're up to date: everything your classes have posted is on your calendar."
                : 'Nothing picked that is still to come.'}
              {view === 'pick' && (
                <p className="market-explain">
                  What your classes post lands here. Add what applies to you and it goes on your
                  calendar at the date it was posted with.
                </p>
              )}
            </div>
          )}

          {courses.map((cls) => {
            const rows = [...(groups.get(cls.id) ?? [])].sort(order);
            const color = subjectColor(cls.subject);
            return (
              <section className="market-course" key={cls.id} aria-label={cls.name}>
                <div className="market-course-head">
                  <h2>
                    <span className="legend-dot" style={{ background: color }} />
                    {cls.name}
                  </h2>
                  {view === 'pick' && rows.length > 1 && (
                    <button
                      className="btn secondary small"
                      disabled={busy !== null}
                      onClick={() => add(rows.map((a) => a.id), `all-${cls.id}`)}
                    >
                      Add all {rows.length}
                    </button>
                  )}
                </div>
                <ul className="plain-list boxed">
                  {rows.map((a) => {
                    const taken = takenCount(a.id, confirmations);
                    return (
                      <li className="list-row market-row" key={a.id}>
                        <div className="market-row-main">
                          <span className="market-title">{a.title}</span>
                          <span className="meta">
                            Due {fullDate(a.due_date)}
                            {postedBy(a) && <> · {postedBy(a)}</>}
                            {' · '}
                            <span className={'market-taken' + (taken === 0 ? ' is-none' : '')}>
                              {takenLabel(taken)}
                            </span>
                          </span>
                        </div>
                        {view === 'pick' ? (
                          <button
                            className="btn small"
                            aria-label={`Add ${a.title}`}
                            disabled={busy !== null}
                            onClick={() => add([a.id], a.id)}
                          >
                            Add
                          </button>
                        ) : (
                          <button
                            className="btn ghost small"
                            aria-label={`Remove ${a.title} from my calendar`}
                            disabled={busy !== null}
                            onClick={() => remove(a.id)}
                          >
                            Remove
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}
