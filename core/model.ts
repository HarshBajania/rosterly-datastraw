export type Process = { id: string; name: string };
export type Employee = { id: string; name: string; podId: string; preferredOff: number; fixedOff: number | null; holidayOff: boolean; skills: string[]; active: boolean };
export type Pod = { id: string; name: string; leadId: string };
export type Brand = { id: string; name: string; podId: string };
export type Rule = { id: string; brandId: string; processId: string; calendar: 'always' | 'holidays-off' | 'sundays-holidays-off'; shift: 'AM' | 'PM'; minimum: number; dayMinimum: Record<string, number> };
export type Allocation = { id: string; employeeId: string; ruleId: string; role: 'primary' | 'backup' };
export type Absence = { id: string; employeeId: string; start: string; end: string; type: 'leave' | 'comp-off' | 'unavailable' };
export type Holiday = { date: string; name: string };
export type Status = 'work' | 'off' | 'leave' | 'comp-off' | 'unavailable' | 'holiday';
export type Duty = { date: string; employeeId: string; ruleId: string };
export type Roster = { month: string; statuses: Record<string, Status>; duties: Duty[]; locks: Record<string, Status>; publishedAt: string | null; approvals: string[]; generatedAt: string };
export type Event = { at: string; message: string };
export type State = { employees: Employee[]; pods: Pod[]; brands: Brand[]; processes: Process[]; rules: Rule[]; allocations: Allocation[]; absences: Absence[]; holidays: Holiday[]; rosters: Record<string, Roster>; snapshots: { name: string; roster: Roster }[]; audit: Event[] };
export type Conflict = { id: string; severity: 'error' | 'warning'; type: string; date: string; employeeId?: string; ruleId?: string; message: string; suggestion: string };
export const cellKey = (id: string, date: string) => `${id}|${date}`;
export const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
export function monthDates(month: string): string[] {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Choose a valid month.');
  const [y,m] = month.split('-').map(Number);
  if(y < 2020 || y > 2100) throw new Error('Choose a year from 2020 to 2100.');
  return Array.from({ length: new Date(Date.UTC(y,m,0)).getUTCDate() }, (_,i)=>`${month}-${String(i+1).padStart(2,'0')}`);
}
export function required(s: State, rule: Rule, date: string): number {
  const holiday = s.holidays.some(h=>h.date===date);
  if(rule.calendar !== 'always' && holiday) return 0;
  if(rule.calendar === 'sundays-holidays-off' && weekday(date)===0) return 0;
  return rule.dayMinimum[date] ?? rule.dayMinimum[String(weekday(date))] ?? rule.minimum;
}
export function absence(s: State, employeeId: string, date: string) { return s.absences.find(a=>a.employeeId===employeeId && a.start<=date && a.end>=date); }
export function mandatoryStatus(s: State, e: Employee, date: string): Status | null {
  if(!e.active) return 'unavailable';
  const a=absence(s,e.id,date); if(a) return a.type;
  if(e.fixedOff===weekday(date)) return 'off';
  if(e.holidayOff && s.holidays.some(h=>h.date===date)) return 'holiday';
  return null;
}
