import { describe, expect, it } from 'vitest';
import type { Card } from './types';
import { billsToICS } from './ics';

const bill = (p: Partial<Card>) => ({ id: 'a', type: 'bill', status: 'open', title: 'Rent, flat', due: '2026-12-31', ...p }) as Card;

describe('billsToICS', () => {
  it('writes an all-day event with an alarm, escaping commas', () => {
    const s = billsToICS([bill({})]);
    expect(s).toContain('DTSTART;VALUE=DATE:20261231');
    expect(s).toContain('DTEND;VALUE=DATE:20270101');
    expect(s).toContain('SUMMARY:Pay Rent\\, flat');
    expect(s).toContain('TRIGGER:-PT15H');
  });
  it('skips paid and undated bills', () => {
    expect(billsToICS([bill({ status: 'done' }), bill({ due: undefined })])).not.toContain('VEVENT');
  });
});
