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

const PASTELS: Record<string, Pastel> = {
  Math: { bg: '#E6F1FD', text: '#2A6BB8' },
  Science: { bg: '#E4F5EC', text: '#2E7D55' },
  English: { bg: '#FDEDE8', text: '#C2552F' },
  History: { bg: '#FBF3DC', text: '#8A6A1A' },
  'World Language': { bg: '#EDEBFB', text: '#5B4FC4' },
  'Computer Science': { bg: '#E3F2F5', text: '#276C7D' },
  Arts: { bg: '#FBE9EF', text: '#B03A62' },
  'PE / Health': { bg: '#EEF4E5', text: '#4C6B2C' },
};

/** A course with no subject, or one not listed above: neutral grey. */
const FALLBACK: Pastel = { bg: '#EFEFF1', text: '#5F6368' };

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
