import { WAR_CARDS } from '../data/cards';
import { BORDER_A, BORDER_B, EDGES, REGION_NODE } from '../data/map';
import type { GameState } from '../engine/types';
import { t } from '../locales/i18n';

export function WarPanel({ state }: { state: GameState }) {
  const lines = state.feed.slice(-12).reverse();
  return (
    <div className="war">
      <h3>{t('ui.warBoard')}</h3>
      <ol className="war-list">
        {WAR_CARDS.map((w) => {
          const z = state.warZones[w.round];
          const drawn = z !== undefined;
          const shown = drawn && state.warRevealed[w.round];
          return (
            <li key={w.round} className={`war-card${w.round === state.round ? ' war-now' : ''}${!drawn ? ' war-future' : ''}`}>
              <span className="war-r">R{w.round}</span>
              <span className="war-name">{t(`warCards.${w.key}.name`)}</span>
              <span className="war-zone">
                {!drawn ? '—' : shown ? `${t('ui.region', { z })} ${t(`nodes.${REGION_NODE[z]}`)}` : `🂠 ${t('ui.hidden')}`}
              </span>
              <span className="war-table">
                {w.table[0] > 0 ? `1–${w.table[0]}:0` : ''} · {w.table[0] + 1}–{w.table[1]}:1 · {w.table[1] + 1}+:☠
              </span>
            </li>
          );
        })}
      </ol>

      <h3>{t('ui.camps')}</h3>
      <div className="chips static">
        {Object.entries(state.camps).length === 0 ? (
          <span className="muted">—</span>
        ) : (
          Object.entries(state.camps).map(([c, n]) => (
            <span key={c} className="chip">⛺ {t(`nodes.${c}`)} ×{n}</span>
          ))
        )}
      </div>

      <h3>{t('ui.borders')}</h3>
      <div className="border-grid">
        {[...BORDER_A, ...BORDER_B].map((id) => {
          const e = EDGES.find((x) => x.id === id)!;
          const b = state.borders[id];
          return (
            <div key={id} className={`border-row b-${b.revealed ? (b.open ? 'open' : 'closed') : 'hidden'}`}>
              <strong>{id}</strong>
              <span>{t(`nodes.${e.a}`)} ↔ {t(`nodes.${e.b}`)}</span>
              <span>{b.revealed ? (b.open ? t('ui.borderOpen') : t('ui.borderClosed')) : t('ui.borderHidden')}</span>
            </div>
          );
        })}
      </div>

      <h3>{t('ui.log')}</h3>
      <ul className="log">
        {lines.map((l, i) => (
          <li key={i}>{t(`hostScripts.${l.key}`, l.vars)}</li>
        ))}
      </ul>
      <p className="muted small">{t('ui.rulesNote')}</p>
    </div>
  );
}
