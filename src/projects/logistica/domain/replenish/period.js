// Períodos da reposição recorrente: semana ISO ("2026-W50", segunda a domingo) ou mês ("2026-12").
const pad = (n) => String(n).padStart(2, "0");

// Dia da semana ISO: 1 = segunda … 7 = domingo.
export const isoWeekday = (date) => date.getDay() || 7;

function isoWeek(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + 4 - isoWeekday(d)); // a quinta da mesma semana decide o ano
  const yearStart = new Date(d.getFullYear(), 0, 1);
  const week = Math.floor((d - yearStart) / 86400000 / 7) + 1;
  return { year: d.getFullYear(), week };
}

export function periodKey(every, date) {
  if (every === "month") return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
  const { year, week } = isoWeek(date);
  return `${year}-W${pad(week)}`;
}

// O dia combinado já chegou dentro do período atual?
export function isDue(combo, date) {
  return combo.every === "month" ? date.getDate() >= combo.day : isoWeekday(date) >= combo.day;
}
