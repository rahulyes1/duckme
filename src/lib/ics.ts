/** Open bills as a calendar file, so the phone's own calendar reminds you even when Hisaab is closed. */
import type { Card } from './types';
import { isActive } from './types';
import { addDays, fromISO, inr, toISO } from './format';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/[,;]/g, m => `\\${m}`).replace(/\r?\n/g, '\\n');
const day = (iso: string) => iso.replace(/-/g, '');

export function billEvents(cards: Card[]): Card[] {
  return cards.filter(c => c.type === 'bill' && isActive(c) && !!c.due);
}

export function billsToICS(cards: Card[], now: Date = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const events = billEvents(cards).flatMap(c => {
    const title = `${c.title || 'Bill'}${c.amount ? ` ${inr(c.amount)}` : ''}`;
    return [
      'BEGIN:VEVENT',
      `UID:${c.id}-${c.due}@hisaab`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${day(c.due!)}`,
      `DTEND;VALUE=DATE:${day(toISO(addDays(fromISO(c.due!), 1)))}`,
      `SUMMARY:${esc(`Pay ${title}`)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`Due tomorrow: ${title}`)}`, 'TRIGGER:-PT15H', 'END:VALARM',
      'END:VEVENT',
    ];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hisaab//Bills//EN', ...events, 'END:VCALENDAR', ''].join('\r\n');
}

export function downloadBillsCalendar(cards: Card[]): number {
  const n = billEvents(cards).length;
  if (!n) return 0;
  const url = URL.createObjectURL(new Blob([billsToICS(cards)], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'hisaab-bills.ics';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return n;
}
