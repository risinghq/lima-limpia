import type { Arrival, PublicRoute, PublicSchedule } from '@lima-garbage/api-types';

/** Schedules, ETAs and the API's `day_of_week` are all in Lima time. */
const LIMA = 'America/Lima';

// Indexed by the API's day_of_week, where 0 is Sunday.
const DAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const DAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

// Monday first, as a Peruvian calendar reads.
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const SECONDS_PER_MINUTE = 60;
const MS_PER_SECOND = 1000;
const MS_PER_DAY = 86_400_000;
const DIACRITICS = /\p{M}/gu;

/** "Lun, Mié, Vie · 07:00", one group per start time, or "Sin horario". */
export function scheduleSummary(schedules: PublicSchedule[]): string {
  if (schedules.length === 0) {
    return 'Sin horario';
  }
  const byTime = new Map<string, number[]>();
  for (const { start_time, day_of_week } of schedules) {
    byTime.set(start_time, [...(byTime.get(start_time) ?? []), day_of_week]);
  }
  return [...byTime.entries()]
    .toSorted(([a], [b]) => a.localeCompare(b))
    .map(([time, days]) => {
      const names = [...new Set(days)].toSorted((a, b) => WEEK_ORDER.indexOf(a) - WEEK_ORDER.indexOf(b));
      return `${names.map((day) => DAY_SHORT[day]).join(', ')} · ${time}`;
    })
    .join(' / ');
}

/** The headline and detail line of an arrival card. */
export function arrivalText(arrival: Arrival, now: Date): { headline: string; detail: string } {
  switch (arrival.status) {
    case 'approaching':
      return {
        headline: arrival.eta_minutes <= 1 ? 'El camión está llegando' : `Camión a ~${arrival.eta_minutes} min`,
        detail: `${arrival.truck_name} · ${arrival.route_name}`,
      };
    case 'passed':
      return { headline: 'El camión ya pasó', detail: arrival.route_name };
    case 'scheduled':
      return { headline: `Pasa ${dayAndTime(new Date(arrival.next_pass_at), now)}`, detail: arrival.route_name };
    case 'unscheduled':
      return { headline: 'Sin horario publicado', detail: arrival.route_name };
    default:
      return arrival satisfies never;
  }
}

const limaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: LIMA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const limaClock = new Intl.DateTimeFormat('es-PE', {
  timeZone: LIMA,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Whole days between two Lima calendar dates. */
function limaDayDistance(from: Date, to: Date): number {
  return Math.round((Date.parse(limaDate.format(to)) - Date.parse(limaDate.format(from))) / MS_PER_DAY);
}

/** "hoy", "mañana" or "el jueves", for a day `distance` days away that falls on `weekday`. */
function dayLabel(distance: number, weekday: number): string {
  if (distance === 0) {
    return 'hoy';
  }
  return distance === 1 ? 'mañana' : `el ${DAY_NAMES[weekday]}`;
}

/** "hoy ~07:40", "mañana ~07:40" or "el jueves ~07:40". */
export function dayAndTime(at: Date, now: Date): string {
  const weekday = new Date(limaDate.format(at)).getUTCDay();
  return `${dayLabel(limaDayDistance(now, at), weekday)} ~${limaClock.format(at)}`;
}

const DAYS_IN_WEEK = 7;

/** "hoy 07:00", "mañana 07:00" or "el jueves 07:00": the next scheduled start, or null without a schedule. */
export function nextPickup(schedules: PublicSchedule[], now: Date): string | null {
  const today = new Date(limaDate.format(now)).getUTCDay();
  const clock = limaClock.format(now);
  for (let ahead = 0; ahead <= DAYS_IN_WEEK; ahead++) {
    const weekday = (today + ahead) % DAYS_IN_WEEK;
    const start = schedules
      .filter((schedule) => schedule.day_of_week === weekday)
      .map((schedule) => schedule.start_time.slice(0, 5))
      .filter((time) => ahead > 0 || time > clock)
      .toSorted()[0];
    if (start) {
      return `${dayLabel(ahead, weekday)} ${start}`;
    }
  }
  return null;
}

/** "hace 20 s", "hace 3 min": how old a truck's last position is. */
export function age(recordedAt: string, now: Date): string {
  const seconds = Math.max(0, Math.floor((now.getTime() - Date.parse(recordedAt)) / MS_PER_SECOND));
  return seconds < SECONDS_PER_MINUTE ? `hace ${seconds} s` : `hace ${Math.floor(seconds / SECONDS_PER_MINUTE)} min`;
}

/** Minutes behind plan at which the API opens a delay. Keep equal to `DELAY_OPEN_MINUTES` in the API. */
export const LATE_MINUTES = 15;

export function isLate(position: { minutes_behind: number }): boolean {
  return position.minutes_behind >= LATE_MINUTES;
}

/** "Va 20 min retrasado": how far a truck is from where the plan puts it. */
export function lateText(minutesBehind: number): string {
  return `Va ${Math.round(minutesBehind)} min retrasado`;
}

/** "Sin señal hace 25 min": how long a run has sent no fix. */
export function silentText(lastSeenAt: string | null, now = Date.now()): string {
  if (lastSeenAt === null) {
    return 'Sin señal desde que salió';
  }
  return `Sin señal hace ${Math.max(1, Math.round((now - new Date(lastSeenAt).getTime()) / 60_000))} min`;
}

export function truckCount(count: number): string {
  if (count === 0) {
    return 'Ningún camión en ruta ahora';
  }
  return count === 1 ? '1 camión en ruta' : `${count} camiones en ruta`;
}

function fold(text: string): string {
  return text.toLowerCase().normalize('NFD').replaceAll(DIACRITICS, '');
}

/** Routes whose name or district holds every word of the query, ignoring case and accents. */
export function searchRoutes<T extends PublicRoute>(routes: T[], query: string): T[] {
  const words = fold(query).split(' ').filter(Boolean);
  if (words.length === 0) {
    return routes;
  }
  return routes.filter((route) => {
    const text = fold(`${route.name} ${route.municipality_name}`);
    return words.every((word) => text.includes(word));
  });
}
