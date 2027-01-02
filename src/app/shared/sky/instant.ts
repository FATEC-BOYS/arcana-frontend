/** Finds the real moments of a local date and hour: none when the clock skipped it, two when it went back. */
export function instants(date: string, time: string, zone: string): Date[] {
  const wall = Date.parse(`${date}T${time}:00Z`);
  const clock = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
  const shown = (at: number) => {
    const part = Object.fromEntries(clock.formatToParts(at).map(({ type, value }) => [type, +value]));
    return Date.UTC(part["year"], part["month"] - 1, part["day"], part["hour"], part["minute"], part["second"]);
  };
  // The offsets of the day before and the day after cover any change of clock around the hour.
  const day = 86_400_000;
  const moments = [-day, day].map((away) => wall - (shown(wall + away) - (wall + away)));
  return [...new Set(moments)].filter((at) => shown(at) === wall).sort((a, b) => a - b).map((at) => new Date(at));
}
/** The date and hour that a clock of the zone shows now. */
export function nowIn(zone: string) {
  const part = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts().map(({ type, value }) => [type, value]),
  );
  return { date: `${part["year"]}-${part["month"]}-${part["day"]}`, time: `${part["hour"]}:${part["minute"]}` };
}
