/** Persistent pilot record: logbook, per-mission bests, achievements, totals (localStorage). */
export interface LogEntry { date: string; mission: string; title: string; seconds: number; score: number; result: 'success' | 'failed' | 'free'; landings: number; maxG: number; maxMach: number; distanceKm: number; weather: string; time: number }
export interface Progress { log: LogEntry[]; best: Record<string, number>; achievements: Record<string, string>; totalSeconds: number; totalLandings: number; kills: number }

export const ACHIEVEMENTS: { id: string; title: string; desc: string }[] = [
  { id: 'firstFlight', title: 'First Flight', desc: 'Take off for the first time.' },
  { id: 'greaser', title: 'Greaser', desc: 'Touch down at less than 1 m/s sink rate.' },
  { id: 'supersonic', title: 'Boom', desc: 'Exceed Mach 1.' },
  { id: 'nineG', title: '9-G Club', desc: 'Pull 9 g.' },
  { id: 'lowFast', title: 'Low & Fast', desc: 'Below 50 m above ground at more than 450 kt.' },
  { id: 'nightOwl', title: 'Night Owl', desc: 'Land safely at night.' },
  { id: 'stormRider', title: 'Storm Rider', desc: 'Complete the storm mission.' },
  { id: 'deadStick', title: 'Dead Stick', desc: 'Complete the emergency landing.' },
  { id: 'mountainGoat', title: 'Mountain Goat', desc: 'Land on the mountain strip.' },
  { id: 'aerobat', title: 'Aerobat', desc: 'Complete the aerobatics routine.' },
  { id: 'ace', title: 'Ace', desc: 'Destroy 5 target drones.' },
  { id: 'graduate', title: 'Graduate', desc: 'Finish all flight-school lessons.' },
  { id: 'formation', title: 'Tight Formation', desc: 'Score gold in the formation mission.' },
  { id: 'marathon', title: 'Marathon', desc: 'Log one hour of flight time.' },
];

const KEY = 'falcon.progress.v1';
export function loadProgress(): Progress {
  const def: Progress = { log: [], best: {}, achievements: {}, totalSeconds: 0, totalLandings: 0, kills: 0 };
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) return { ...def, ...s }; } catch { /* ignore */ }
  return def;
}
export function saveProgress(p: Progress): void { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ } }

/** Unlock an achievement; returns its title if it is new. */
export function unlock(p: Progress, id: string): string | null {
  if (p.achievements[id]) return null;
  const a = ACHIEVEMENTS.find((x) => x.id === id); if (!a) return null;
  p.achievements[id] = new Date().toISOString();
  saveProgress(p);
  return a.title;
}
