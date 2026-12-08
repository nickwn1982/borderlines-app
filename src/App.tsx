import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { gameStore, useGame, useLocale } from './store';
import { applyDir, listLocales, setLocale, t } from './locales/i18n';
import { Action, currentFamily } from './engine/game';
import { legalDestinations } from './engine/movement';
import { AidType, FAMILY_COLORS } from './data/cards';
import { EU_CITIES, NODES } from './data/map';
import type { MoveReport } from './engine/types';
import { MapView } from './components/MapView';
import { HostBar } from './components/HostBar';
import { FamilySummary, TurnPanel } from './components/FamilyPanel';
import { MovePanel, Selection } from './components/MovePanel';
import { WarPanel } from './components/WarPanel';
import { WheelModal } from './components/Wheels';
import { BombingPanel, ScoringPanel } from './components/EndPanels';
import { SyncModal } from './components/SyncModal';
import { LangModal } from './components/LangModal';
import { ConfirmModal, Toasts, useToasts } from './components/ui';
import { sfx, speak, unlockAudio } from './services/voiceHost';
import { LanStatus, LanTransport } from './services/sync';

type View = 'tablet' | 'phone';
type Tab = 'map' | 'family' | 'war';

const initialView = (): View => {
  try {
    const v = localStorage.getItem('borderlines.view');
    if (v === 'tablet' || v === 'phone') return v;
  } catch {
    /* ignore */
  }
  return window.innerWidth >= 900 ? 'tablet' : 'phone';
};

export default function App() {
  const state = useGame();
  const locale = useLocale();
  const { items, push, done } = useToasts();
  const [view, setView] = useState<View>(initialView);
  const [tab, setTab] = useState<Tab>('map');
  const [sel, setSel] = useState<Selection>({ mode: 'move', origin: null });
  const [wheel, setWheel] = useState<MoveReport | null>(null);
  const [modal, setModal] = useState<'sync' | 'lang' | 'newgame' | 'setup' | null>(state ? null : 'setup');
  const [nFam, setNFam] = useState(4);
  const [zoom, setZoom] = useState(view === 'phone' ? 2.2 : 1);
  const [lanStatus, setLanStatus] = useState<LanStatus>('idle');
  const lastSeq = useRef(state?.feedSeq ?? 0);

  useEffect(() => applyDir(), [locale]);
  useEffect(() => {
    try {
      localStorage.setItem('borderlines.view', view);
    } catch {
      /* ignore */
    }
    setZoom(view === 'phone' ? 2.2 : 1);
  }, [view]);

  // 區網同步（選配）
  const lan = useMemo(
    () => new LanTransport((code) => {
      try {
        gameStore.load(code, true);
      } catch {
        /* ignore */
      }
    }, setLanStatus),
    []
  );
  useEffect(() => {
    gameStore.setOnChange((code) => lan.send(code));
    return () => gameStore.setOnChange(null);
  }, [lan]);

  // 自動主持人：播報新事件
  useEffect(() => {
    if (!state) return;
    if (gameStore.takeSilent()) {
      lastSeq.current = state.feedSeq;
      return;
    }
    const n = Math.min(state.feedSeq - lastSeq.current, state.feed.length);
    lastSeq.current = state.feedSeq;
    if (n <= 0) return;
    for (const line of state.feed.slice(-n)) {
      if (line.key === 'roundStart') sfx('round');
      speak(t(`hostScripts.${line.key}`, line.vars), line.vars ? undefined : line.key);
    }
  }, [state?.feedSeq]); // eslint-disable-line react-hooks/exhaustive-deps

  const toastErr = useCallback((code: string) => {
    sfx('bad');
    push(t('ui.error', { e: t(`errors.${code}`) }), 'error');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const act = useCallback(
    (a: Action) => {
      sfx('tap');
      const err = gameStore.dispatch(a);
      if (err) return toastErr(err), false;
      const s = gameStore.get();
      if (a.type === 'MOVE' && s?.lastMove && (s.lastMove.sea.length || s.lastMove.traffick)) setWheel(s.lastMove);
      else if (a.type === 'MOVE' && s?.lastMove?.euBonus) sfx('good');
      if (a.type !== 'MOVE' && a.type !== 'USE_AID') setSel({ mode: 'move', origin: null });
      return true;
    },
    [toastErr]
  );

  // 地圖候選
  const fam = state && state.phase === 'action' ? currentFamily(state) : null;
  const movesLeft = state ? state.turn.people - state.turn.moved : 0;
  const origins = useMemo(() => {
    if (!state || !fam || state.turn.step !== 'move' || movesLeft <= 0) return [];
    return NODES.filter((n) => fam.members.some((m) => m.alive && m.loc === n.id)).map((n) => n.id);
  }, [state, fam, movesLeft]);
  const dests = useMemo(() => {
    if (!state || !sel.origin || sel.mode !== 'move') return null;
    return legalDestinations(state, sel.origin, state.turn.steps);
  }, [state, sel]);
  const chips = useMemo(() => {
    if (!state || !fam) return [];
    if (sel.mode === 'campFrom') return NODES.filter((n) => (state.camps[n.id] ?? 0) > 0 && fam.members.some((m) => m.alive && m.loc === n.id)).map((n) => n.id);
    if (sel.mode === 'campTo') return EU_CITIES;
    if (sel.mode === 'newCamp') return NODES.filter((n) => n.kind === 'transit').map((n) => n.id);
    return [];
  }, [state, fam, sel.mode]);

  const highlight = useMemo(() => {
    if (sel.mode !== 'move') return new Set(chips);
    if (sel.origin && dests) return new Set(dests.keys());
    return new Set(origins);
  }, [sel, dests, origins, chips]);

  const onAid = (aid: AidType) => {
    if (aid === 'campToEU') return setSel({ mode: 'campFrom', origin: null });
    if (aid === 'newCamp') return setSel({ mode: 'newCamp', origin: null });
    act({ type: 'USE_AID', aid });
  };

  const onTap = useCallback(
    (id: string) => {
      if (!state || state.phase !== 'action') return;
      if (sel.mode === 'campFrom') {
        if (chips.includes(id)) setSel({ mode: 'campTo', origin: id });
        return;
      }
      if (sel.mode === 'campTo') {
        if (EU_CITIES.includes(id) && act({ type: 'USE_AID', aid: 'campToEU', from: sel.origin!, to: id })) setSel({ mode: 'move', origin: null });
        return;
      }
      if (sel.mode === 'newCamp') {
        if (chips.includes(id) && act({ type: 'USE_AID', aid: 'newCamp', city: id })) setSel({ mode: 'move', origin: null });
        return;
      }
      if (sel.origin && dests?.has(id)) {
        act({ type: 'MOVE', from: sel.origin, to: id });
        setSel({ mode: 'move', origin: null });
        return;
      }
      if (origins.includes(id)) {
        sfx('tap');
        setSel({ mode: 'move', origin: sel.origin === id ? null : id });
      }
    },
    [state, sel, chips, dests, origins, act]
  );

  if (!state || modal === 'setup') {
    return (
      <div className="app setup-screen">
        <div className="setup-card">
          <h1>{t('ui.appTitle')}</h1>
          <p className="muted">Borderlines · offline</p>
          <label className="field">
            {t('ui.language')}
            <select className="input" value={locale} onChange={(e) => setLocale(e.target.value)}>
              {listLocales().map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </label>
          <div className="field">
            {t('ui.families_count')}
            <div className="seg big">
              {[2, 3, 4].map((n) => (
                <button key={n} className={`seg-btn${nFam === n ? ' on' : ''}`} onClick={() => setNFam(n)}>{n}</button>
              ))}
            </div>
            <div className="row center">
              {(['green', 'purple', 'yellow', 'red'] as const).slice(0, nFam).map((f) => (
                <span key={f} className="chip static"><span className="dot" style={{ background: FAMILY_COLORS[f] }} />{t(`families.${f}`)}</span>
              ))}
            </div>
          </div>
          <button
            className="btn primary block big"
            onClick={() => {
              unlockAudio();
              lastSeq.current = 0;
              gameStore.start(nFam);
              setModal(null);
              setTab('map');
            }}
          >
            ▶ {t('ui.start')}
          </button>
          <div className="row center wrap">
            <button className="btn ghost" onClick={() => setModal('sync')}>⇄ {t('ui.syncImport')}</button>
            {state && <button className="btn ghost" onClick={() => setModal(null)}>{t('ui.cancel')}</button>}
          </div>
        </div>
        {modal === 'sync' && <SyncModal state={null} onClose={() => setModal(state ? null : 'setup')} toast={push} lan={{ status: lanStatus, connect: (u) => lan.connect(u), disconnect: () => lan.disconnect() }} />}
        <Toasts items={items} onDone={done} />
      </div>
    );
  }

  const last = state.feed[state.feed.length - 1];
  const hostText = last ? t(`hostScripts.${last.key}`, last.vars) : '';
  let hint: string | undefined;
  if (state.phase === 'action') {
    const st = state.turn.step;
    hint = st === 'sell' ? t('ui.step1') : st === 'buy' ? t('ui.step2') : movesLeft > 0 ? (sel.origin ? t('ui.pickDest') : t('ui.pickOrigin')) : t('ui.endTurn');
  }

  const mapBlock = (
    <div className="map-block">
      <div className="map-tools">
        <button className="btn ghost" onClick={() => setZoom(zoom > 1 ? 1 : view === 'phone' ? 2.2 : 1.6)}>🔍 {zoom > 1 ? '1x' : `${view === 'phone' ? 2.2 : 1.6}x`}</button>
      </div>
      <MapView state={state} highlight={highlight} selected={sel.origin} path={sel.origin && dests ? null : state.lastMove?.path ?? null} onTap={onTap} zoom={zoom} />
    </div>
  );
  const movePanel = (
    <MovePanel state={state} sel={sel} origins={origins} dests={dests} chips={chips} onTap={onTap} onCancel={() => setSel({ mode: 'move', origin: null })} act={act} />
  );
  const familyBlock = (
    <>
      <FamilySummary state={state} />
      <TurnPanel state={state} act={act} onAid={onAid} />
    </>
  );
  const endBlock =
    state.phase === 'bombing' ? <BombingPanel state={state} act={act} /> : state.phase === 'scoring' || state.phase === 'ended' ? <ScoringPanel state={state} /> : null;

  return (
    <div className={`app view-${view}`}>
      <header className="topbar">
        <h1 className="brand">{t('ui.appTitle')}</h1>
        <span className="round-pill">{t('ui.round', { r: state.round })} / 6</span>
        {fam && <span className="turn-pill" style={{ background: FAMILY_COLORS[fam.id] }}>{t(`families.${fam.id}`)}</span>}
        <div className="top-actions">
          <select className="input sm" value={locale} onChange={(e) => setLocale(e.target.value)} aria-label={t('ui.language')}>
            {listLocales().map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
          <button className="btn ghost" onClick={() => setView(view === 'tablet' ? 'phone' : 'tablet')} title={view === 'tablet' ? t('ui.viewPhone') : t('ui.viewTablet')}>
            {view === 'tablet' ? '📱' : '🖥'} <span className="lbl">{view === 'tablet' ? t('ui.viewPhone') : t('ui.viewTablet')}</span>
          </button>
          <button className="btn ghost" onClick={() => setModal('sync')}>⇄ <span className="lbl">{t('ui.sync')}</span></button>
          <button className="btn ghost" onClick={() => setModal('lang')}>🌐 <span className="lbl">{t('ui.importLang')}</span></button>
          <button className="btn ghost" onClick={() => setModal('newgame')}>＋ <span className="lbl">{t('ui.newGame')}</span></button>
        </div>
      </header>

      <HostBar text={hostText} hint={hint} />

      {view === 'tablet' ? (
        <main className="tablet-grid">
          <div className="col-left">
            {mapBlock}
            {movePanel}
          </div>
          <div className="col-right">
            {endBlock}
            {familyBlock}
            <WarPanel state={state} />
          </div>
        </main>
      ) : (
        <>
          <main className="phone-main">
            {endBlock}
            {tab === 'map' && (
              <>
                {mapBlock}
                {movePanel}
              </>
            )}
            {tab === 'family' && familyBlock}
            {tab === 'war' && <WarPanel state={state} />}
          </main>
          <nav className="tabbar">
            {([['map', '🗺', 'ui.tabMap'], ['family', '👪', 'ui.tabFamily'], ['war', '⚔', 'ui.tabWar']] as const).map(([k, ic, lb]) => (
              <button key={k} className={`tab${tab === k ? ' on' : ''}`} onClick={() => setTab(k)}>
                <span aria-hidden="true">{ic}</span>
                <span>{t(lb)}</span>
              </button>
            ))}
          </nav>
        </>
      )}

      {wheel && <WheelModal report={wheel} onClose={() => setWheel(null)} />}
      {modal === 'sync' && <SyncModal state={state} onClose={() => setModal(null)} toast={push} lan={{ status: lanStatus, connect: (u) => lan.connect(u), disconnect: () => lan.disconnect() }} />}
      {modal === 'lang' && <LangModal onClose={() => setModal(null)} toast={push} />}
      {modal === 'newgame' && <ConfirmModal text={t('ui.newGameConfirm')} onNo={() => setModal(null)} onYes={() => setModal('setup')} />}
      <Toasts items={items} onDone={done} />
    </div>
  );
}
