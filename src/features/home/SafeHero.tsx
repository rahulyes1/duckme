/** Top of Today: what is safe to spend, with the salary cycle behind it. */
import type { Card, Settings } from '../../lib/types';
import { inr, today, todayISO } from '../../lib/format';
import { isSpend, monthSpend } from '../../lib/logic';
import type { CashFlow } from '../money/cashflow';

export function SafeHero({ cards, settings, flow }: { cards: Card[]; settings: Settings; flow: CashFlow }) {
  const iso = todayISO();
  const spentToday = cards.reduce((s, c) => s + (isSpend(c) && c.date === iso ? c.amount ?? 0 : 0), 0);
  const month = monthSpend(cards, today()).total;
  const set = !!settings.salaryAmount;
  const days = flow.cycle.daysLeft;
  return (
    <a className={`spend${set && flow.overBy ? ' is-over' : ''}`} href="#money">
      <span className="spend-k">{!set ? 'Spent this month' : flow.overBy ? 'Over budget by' : 'Safe to spend per day'}</span>
      <b className="spend-big num">{inr(!set ? month : flow.overBy || flow.safeToday)}</b>
      <span className="spend-note">{set ? `${days} ${days === 1 ? 'day' : 'days'} to salary` : 'Add your salary in Money to see what is safe to spend'}</span>
      <span className="spend-two num">
        <span><small>Spent today</small>{inr(spentToday)}</span>
        <span><small>{set ? 'Left till salary' : 'Daily average'}</small>{inr(set ? Math.max(0, flow.left) : month / today().getDate())}</span>
      </span>
    </a>
  );
}
