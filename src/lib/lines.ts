/**
 * Everything Evelyn says, in one place. Her voice: a warrior who stands guard over
 * your work. Calm, sure, a little poetic, never more than two short sentences.
 * Edit freely: {title}, {when} and {name} are filled in for you; {n} is a number
 * as a word (“two”), {N} the same at the start of a sentence (“Two”).
 */

export const NAME = 'LEGION';

/** Openers, by time of day (IST hour). */
export const GREETINGS = {
  lateNight: ['Still standing, {name}?', 'Night watch, {name}.', 'The camp sleeps, {name}. You don’t.'],
  morning: ['Dawn’s up, {name}.', 'Morning, {name}. Blades out.', 'First light, {name}.'],
  afternoon: ['Afternoon, {name}.', 'Midday watch, {name}.', 'Sun’s high, {name}.'],
  evening: ['Evening, {name}.', 'Dusk falls, {name}.', 'The light’s going, {name}.'],
};

/** The note at the top of Today. */
export const BRIEFING = {
  slippedOne: ['One fight slipped past the gate — “{title}”. We take it first.', 'One left unfinished: “{title}”. Strike it first.'],
  slippedMany: ['{N} battles slipped past the gate. Start with “{title}”.', '{N} left unfinished. “{title}” falls first.'],
  thenToday: ['After that, {n} on today’s field — “{title}” leads.', 'Then {n} more today; “{title}” comes first.'],
  thenNothing: ['Nothing else marches today. The rest is yours.', 'After that, the field is quiet.'],
  todayOnly: [
    'Clean ground so far. {n} on today’s field; “{title}” leads the charge. I’ll hold the line.',
    '{N} to face today. “{title}” first — I’ll keep the noise out.',
  ],
  allWon: ['Every one of today’s battles is won — {n} fallen. Rest your blade, or scout tomorrow.', 'Today’s field is clear. {n} down. You’ve earned the quiet.'],
  upcoming: ['Nothing at the gates today. “{title}” arrives {when}.', 'A quiet day. Next to meet us: “{title}”, {when}.'],
  empty: ['The field is empty. Name a target below, or keep watch with me a while.', 'No enemies in sight. Tell me what we hunt next.'],
};

/** Said (and shown) when you finish something. */
export const COMPLETE = ['Struck clean.', 'Down it goes.', 'One less at the gate.', 'That’s how it’s done.', 'Fallen. Next.'];
export const REMAINING = {
  some: ['{N} still standing.', '{N} left on the field.'],
  one: ['One left standing.', 'Just one remains.'],
  none: ['That was the last of today. The field is yours.', 'Today is won. Rest your blade.'],
};
export const RECURRING = ['Done for now — it returns {when}. I’ll be ready.', 'Beaten back. It returns {when}.'];
export const ADDED = ['Marked. I’ll keep watch on it.', 'On the list. It won’t slip past me.', 'In my sights.'];
export const REOPENED = ['Back on the field.', 'Not finished after all — it’s back.'];

/** Focus timer. */
export const FOCUS_START = ['Twenty-five minutes. Only “{title}” exists now.', 'Steel yourself. I’ll guard the door.', 'Eyes on “{title}”. Nothing gets past me.'];
export const FOCUS_DONE = ['Hold. The round is yours — breathe before the next.', 'Time. Well fought. Stretch, then we go again.'];

/** Login screen. */
export const LOGIN = ['Welcome back. The watch is yours.', 'The gates are open for you.', 'Steel’s sharp. Come in.', 'I kept your post warm.'];

/** Sample line for the voice preview. */
export const VOICE_SAMPLE = ['I’m Evelyn. I keep the gate, you win the day.', 'Your blade, my watch. Shall we begin, {name}?'];

// ───────── helpers ─────────

export function fill(line: string, vars: Record<string, string | number> = {}) {
  return line.replace(/\{(\w+)\}/g, (_, k: string) => {
    if (k === 'name') return NAME;
    if (k === 'n' || k === 'N') {
      const word = typeof vars.n === 'number' ? numberWord(vars.n) : String(vars.n ?? '');
      return k === 'N' ? word.charAt(0).toUpperCase() + word.slice(1) : word;
    }
    return String(vars[k] ?? '');
  });
}

/** A random line. */
export function line(options: string[], vars?: Record<string, string | number>) {
  return fill(options[Math.floor(Math.random() * options.length)], vars);
}

/** The same line for the same seed (so the briefing doesn't change every minute). */
export function steadyLine(options: string[], seed: string, vars?: Record<string, string | number>) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return fill(options[h % options.length], vars);
}

export function greeting(hour: number, seed: string) {
  const set = hour < 5 || hour >= 22 ? GREETINGS.lateNight : hour < 12 ? GREETINGS.morning : hour < 17 ? GREETINGS.afternoon : GREETINGS.evening;
  return steadyLine(set, seed);
}

/** "One left standing." etc. for after a completion. */
export function remaining(n: number) {
  if (n <= 0) return line(REMAINING.none);
  if (n === 1) return line(REMAINING.one);
  return line(REMAINING.some, { n });
}

function numberWord(n: number) {
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  return n >= 0 && n < words.length ? words[n] : String(n);
}
