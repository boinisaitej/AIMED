// Compute a precise age breakdown from a date of birth.
export type AgeBreakdown = { years: number; months: number; days: number; totalDays: number };

export function calcAge(dob: Date, now: Date = new Date()): AgeBreakdown | null {
  if (isNaN(dob.getTime()) || dob > now) return null;

  let years = now.getFullYear() - dob.getFullYear();
  let months = now.getMonth() - dob.getMonth();
  let days = now.getDate() - dob.getDate();

  if (days < 0) {
    months -= 1;
    // days in the previous month relative to `now`
    const prevMonthDays = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    days += prevMonthDays;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalDays = Math.floor((now.getTime() - dob.getTime()) / 86_400_000);
  return { years, months, days, totalDays };
}

// "52 years, 3 months, 11 days"
export function formatAge(a: AgeBreakdown): string {
  const part = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  return `${part(a.years, "year")}, ${part(a.months, "month")}, ${part(a.days, "day")}`;
}
