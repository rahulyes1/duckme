import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Settings2 } from 'lucide-react';
import type { Card } from '../../lib/types';
import { isActive } from '../../lib/types';
import { useApp } from '../../app-context';
import { useCards, useNavReset, useSettings } from '../../lib/hooks';
import { saveSettings } from '../../lib/db';
import { today, todayISO } from '../../lib/format';
import { NotesBento } from './NotesBento';
import { MonthMap } from './MonthMap';
import { SafeHero } from './SafeHero';
import { BudgetPace } from './BudgetPace';
import { QuickTaskSheet } from '../notes/QuickTaskSheet';
import { openQuickSearch } from '../../ui/QuickSearch';
import { isSpend } from '../../lib/logic';
import { cashFlow } from '../money/cashflow';
import { AheadList, DueList, RecentSpends } from './HomeLists';
import { aheadItems } from './helpers';
import { homeNotes } from './home-notes';
import { CloseDay } from './CloseDay';
import { BackupNudge } from './BackupNudge';
import { TodayPriorities } from './TodayPriorities';
import { todayPriorities } from './priorities';
import { Fab, type FanPick } from './Fab';
import './home.css';

const QuickExpense = lazy(() => import('../money/QuickExpense'));

export default function HomeScreen() {
  const app = useApp();
  const cards = useCards();
  const settings = useSettings();
  const [adding, setAdding] = useState<'expense' | 'income' | null>(null);
  const [tasking, setTasking] = useState(false);
  /** The add screen loads the first time it is asked for, then stays mounted so it can animate closed. */
  const [addLoaded, setAddLoaded] = useState(false);
  const [fanOpen, setFanOpen] = useState(false);

  // Today tapped again: nothing open.
  useNavReset('home', () => { setFanOpen(false); setAdding(null); setTasking(false); });
  // Re-render when the app comes back to the front, so priorities and the month total follow the date.
  const [, wake] = useState(0);
  useEffect(() => {
    const on = () => { if (document.visibilityState === 'visible') wake(n => n + 1); };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  const iso = todayISO();

  const isHidden = useCallback((c: Card) => !!c.locked && !app.isUnlocked(c.id), [app]);

  // Journal pages live in Notes → Today, not in the Home grid.
  const open = useMemo(() => (cards ?? []).filter(c => isActive(c) && !c.journalDate), [cards]);
  const salary = settings.salaryAmount ?? 0;
  const flow = useMemo(() => cashFlow(cards ?? [], salary, settings.salaryDay, today(), settings.incomes), [cards, salary, settings.salaryDay, settings.incomes, iso]); // eslint-disable-line react-hooks/exhaustive-deps
  // Bills due before salary get their own list (with Pay), so priorities skip them. Three of each.
  const dueIds = useMemo(() => new Set(flow.bills.slice(0, 3).map(b => b.card.id)), [flow]);
  const prio = useMemo(() => {
    const all = todayPriorities(cards ?? [], today(), 99);
    const rest = all.items.filter(c => !dueIds.has(c.id));
    return { items: rest.slice(0, 3), more: Math.max(0, rest.length - 3) };
  }, [cards, iso, dueIds]); // eslint-disable-line react-hooks/exhaustive-deps
  // The last three real spends (not investments, not card-bill payments).
  const recent = useMemo(() => (cards ?? [])
    .filter(c => isSpend(c) && !!c.date && c.date <= iso)
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.createdAt - a.createdAt)
    .slice(0, 5), [cards, iso]);
  // Yearly bills, renewals, expiries, maturities: next 60 days, after this salary.
  const ahead = useMemo(() => aheadItems(cards ?? [], today(), flow.cycle.end), [cards, flow.cycle.end, iso]); // eslint-disable-line react-hooks/exhaustive-deps
  const pinned = useMemo(() => homeNotes(cards ?? []).pinned, [cards]);

  /** Note button: a blank note straight into the editor. */
  const quickNote = useCallback(() => {
    setFanOpen(false);
    void app.createAndOpen({ type: 'note' }, document.querySelector('.home-fab'));
  }, [app]);
  /** The add screen, on Home itself: spend or income. */
  const add = useCallback((kind: 'expense' | 'income') => { setFanOpen(false); setAddLoaded(true); setAdding(kind); }, []);
  const addSpend = useCallback(() => add('expense'), [add]);
  const closeAdd = useCallback(() => setAdding(null), []);

  const pick = useCallback((t: FanPick) => {
    setFanOpen(false);
    if (t === 'spend') addSpend(); else if (t === 'note') quickNote(); else setTasking(true);
  }, [addSpend, quickNote]);

  const closeFan = useCallback(() => setFanOpen(false), []);
  const retireHint = useCallback(() => { if (!settings.seenSwipeHint) void saveSettings({ seenSwipeHint: true }); }, [settings.seenSwipeHint]);

  return (
    <div className="screen home is-home is-tracker">
      <header className="topbar">
        <div className="home-brand">
          <h1 className="screen-title">Today</h1>
          <button type="button" className="icon-btn" aria-label="Search everything" onClick={openQuickSearch}><Search size={20} aria-hidden="true" /></button>
          <a className="icon-btn" href="#more" aria-label="More: settings, backup, reminders"><Settings2 size={20} aria-hidden="true" /></a>
        </div>
      </header>

      {cards !== undefined && (
        <>
          <SafeHero cards={cards} settings={settings} flow={flow} />
          <DueList bills={flow.bills} salaryISO={flow.cycle.end} />
          <TodayPriorities items={prio.items} more={prio.more} />
          <BudgetPace cards={cards} settings={settings} />
          <MonthMap cards={cards} settings={settings} />
          {pinned.length > 0 && (
            <section className="rn" aria-labelledby="rn-pin">
              <div className="rn-head"><h2 id="rn-pin">Pinned</h2></div>
              <NotesBento cards={pinned} settings={settings} isHidden={isHidden} newId={null} onSwiped={retireHint} />
            </section>
          )}
          <RecentSpends spends={recent} cards={cards} incomes={(settings.incomes ?? []).filter(i => i.date <= iso)} />
          <AheadList items={ahead} />
          <CloseDay cards={cards} onSpend={addSpend} />
          <BackupNudge cardCount={cards.filter(c => c.status !== 'trashed').length} settings={settings} />
        </>
      )}

      <div className="home-dock">
        <Fab fanOpen={fanOpen} active={fanOpen} items={['spend', 'note', 'task']}
          onOpen={() => setFanOpen(true)} onPick={pick} onCloseFan={closeFan} />
      </div>

      <QuickTaskSheet open={tasking} onClose={() => setTasking(false)} />

      {addLoaded && <Suspense fallback={null}><QuickExpense open={!!adding} kind={adding ?? 'expense'} onClose={closeAdd} /></Suspense>}
    </div>
  );
}
