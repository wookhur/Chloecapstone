import { useState } from 'react';
import { useApp } from '../context/AppContext';
import * as repo from '../lib/repository';
import { confirmedLabel, othersConfirmed } from '../lib/classPosts';
import { takenCount, takenLabel } from '../lib/market';
import { displayName } from '../lib/names';
import type { Assignment, Profile } from '../lib/types';
import Icon from './Icon';

/**
 * Under an assignment a student posted for the class: who posted it, how many
 * classmates have it too, and, for a classmate, "I have this too". One person
 * can be wrong; a second person confirming is what turns their claim into the
 * class's. Teacher-posted work never gets this: there is nothing to check.
 *
 * Phase 5: with the Market available, having it on your calendar *is* having
 * it, so there is no checkbox here. Students pick and remove it in the Market;
 * the card says how many have taken it.
 */
export default function ClassPostStatus({
  assignment,
  poster,
}: {
  assignment: Assignment;
  poster: Profile;
}) {
  const { currentUser, confirmations, classPostingAvailable, marketAvailable, myClassIds, refresh } = useApp();
  const [busy, setBusy] = useState(false);
  const isPoster = poster.id === currentUser?.id;
  const others = othersConfirmed(assignment.id, confirmations);
  const taken = takenCount(assignment.id, confirmations);
  const mine = confirmations.some(
    (c) => c.assignment_id === assignment.id && c.student_id === currentUser?.id,
  );
  // Any classmate in the class may confirm; the poster already counts.
  const canConfirm =
    classPostingAvailable &&
    !marketAvailable &&
    currentUser?.role === 'student' &&
    !isPoster &&
    myClassIds.includes(assignment.class_id);

  const toggle = async () => {
    if (!currentUser) return;
    setBusy(true);
    try {
      await repo.setConfirmed(assignment.id, currentUser.id, !mine);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="class-post mt-2">
      <p className="meta m-0 class-post-by">
        <Icon name="users" /> Posted for the class by {isPoster ? 'you' : displayName(poster)}
        {classPostingAvailable && (
          <>
            {' · '}
            {marketAvailable ? (
              <span className={'class-post-count' + (taken === 0 ? ' is-unconfirmed' : '')}>
                {takenLabel(taken)}
              </span>
            ) : (
              <span className={'class-post-count' + (others === 0 ? ' is-unconfirmed' : '')}>
                {confirmedLabel(others)}
              </span>
            )}
          </>
        )}
      </p>
      {canConfirm && (
        <label className="switch-row class-post-confirm">
          <input type="checkbox" checked={mine} disabled={busy} onChange={toggle} />
          I have this too
        </label>
      )}
    </div>
  );
}
