export interface BusinessHours {
  days: number[]; // 0 = Sunday, 1 = Monday …
  start: string; // "09:00"
  end: string; // "17:00"
  holidays?: string[]; // "YYYY-MM-DD" in the tenant's timezone
}

const partsFormatter = (timeZone: string) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

function scalarMinutes(value: Date, formatter: Intl.DateTimeFormat): number {
  const parts = Object.fromEntries(formatter.formatToParts(value).map((p) => [p.type, p.value]));
  return (
    Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute)
    ) / 60_000
  );
}

/** Wall-clock business minutes between two instants in the tenant's timezone. */
export function businessMinutesBetween(
  from: Date,
  to: Date,
  timeZone: string,
  hours: BusinessHours
): number {
  if (to <= from) return 0;
  const formatter = partsFormatter(timeZone);
  const fromScalar = scalarMinutes(from, formatter);
  const toScalar = scalarMinutes(to, formatter);
  const [startHour, startMinute] = hours.start.split(":").map(Number);
  const [endHour, endMinute] = hours.end.split(":").map(Number);
  if (endHour * 60 + endMinute <= startHour * 60 + startMinute) {
    // Overnight shifts are not supported; fall back to calendar minutes.
    return (to.getTime() - from.getTime()) / 60_000;
  }

  const first = new Date(from);
  const localFirst = Object.fromEntries(formatter.formatToParts(first).map((p) => [p.type, p.value]));
  const cursor = new Date(
    Date.UTC(Number(localFirst.year), Number(localFirst.month) - 1, Number(localFirst.day))
  );
  let total = 0;

  for (let i = 0; i < 400 && cursor.getTime() <= to.getTime() + 86_400_000; i += 1) {
    const weekday = cursor.getUTCDay();
    const localDate = cursor.toISOString().slice(0, 10);
    if (hours.days.includes(weekday) && !hours.holidays?.includes(localDate)) {
      const dayStart = Date.UTC(
        cursor.getUTCFullYear(),
        cursor.getUTCMonth(),
        cursor.getUTCDate(),
        startHour,
        startMinute
      ) / 60_000;
      const dayEnd = Date.UTC(
        cursor.getUTCFullYear(),
        cursor.getUTCMonth(),
        cursor.getUTCDate(),
        endHour,
        endMinute
      ) / 60_000;
      total += Math.max(0, Math.min(dayEnd, toScalar) - Math.max(dayStart, fromScalar));
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (cursor.getTime() > to.getTime() + 86_400_000) break;
  }
  return total;
}
