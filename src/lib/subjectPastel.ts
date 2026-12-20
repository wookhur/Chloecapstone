import type { CSSProperties } from 'react';

/**
 * Calendar-only subject colours: a pastel fill with text in a deeper tone of
 * the same hue, so one filled bar carries the colour instead of a border, a dot
 * and a label all competing.
 *
 * This is deliberately separate from subjectColor(). That palette is a set of
 * mid-tones used as text, borders and dots on course cards, filter chips and
 * course headers; these fills would all but vanish there. Each pair below is
 * mapped to the hue its subject already has in subjectColor(), so Math is still
 * blue and Science still green, wherever the student sees it.
 */
interface Pastel {
  bg: string;
  text: string;
}

// The text tones are one step darker than the first set (each channel x0.82),
// so a title reads at a glance instead of looking disabled. Every pair is now
// at least 5.4:1 on its pastel; English was 3.98:1 before.
const PASTELS: Record<string, Pastel> = {
  Math: { bg: '#E6F1FD', text: '#225897' },
  Science: { bg: '#E4F5EC', text: '#266646' },
  English: { bg: '#FDEDE8', text: '#9F4627' },
  History: { bg: '#FBF3DC', text: '#715715' },
  'World Language': { bg: '#EDEBFB', text: '#4B41A1' },
  'Computer Science': { bg: '#E3F2F5', text: '#205966' },
  Arts: { bg: '#FBE9EF', text: '#903050' },
  'PE / Health': { bg: '#EEF4E5', text: '#3E5824' },
};

/** A course with no subject, or one not listed above: neutral grey. */
const FALLBACK: Pastel = { bg: '#EFEFF1', text: '#4E5155' };

export function subjectPastel(subject: string | undefined): Pastel {
  return (subject && PASTELS[subject]) || FALLBACK;
}

/**
 * Hand the pair to CSS as custom properties, the same way accent() does for
 * --subject: the component knows the values, the stylesheet decides what to do
 * with them.
 */
export function pastelVars(subject: string | undefined): CSSProperties {
  const { bg, text } = subjectPastel(subject);
  return { '--pill-bg': bg, '--pill-ink': text } as CSSProperties;
}
