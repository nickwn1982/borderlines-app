import { FAMILY_COLORS, MARKET_BY_ID, SLOT_PRICES, AidType } from '../data/cards';
import { NODE_BY_ID } from '../data/map';
import { canFreeMove, currentFamily, Action } from '../engine/game';
import type { GameState } from '../engine/types';
import { t } from '../locales/i18n';

export type AidPick = (aid: AidType) => void;

export function FamilySummary({ state }: { state: GameState }) {
  const cur = currentFamily(state);
  return (
    <div className="fam-grid">
      {state.families.map((f) => {
        const alive = f.members.filter((m) => m.alive).length;
        const eu = f.members.filter((m) => m.alive && NODE_BY_ID[m.loc].kind === 'eu').length;
        const isCur = state.phase === 'action' && f.id === cur.id;
        return (
          <div key={f.id} className={`fam-card${isCur ? ' fam-cur' : ''}`} style={{ borderColor: FAMILY_COLORS[f.id] }}>
            <div className="fam-name">
              <span className="dot" style={{ background: FAMILY_COLORS[f.id] }} />
              {t(`families.${f.id}`)}
              {isCur && <span className="badge">{t('ui.you')}</span>}
            </div>
            <dl className="fam-stats">
              <div><dt>{t('ui.cash')}</dt><dd>${f.cash}</dd></div>
              <div><dt>{t('ui.houses')}</dt><dd>{f.houses}</dd></div>
              <div><dt>{t('ui.alive')}</dt><dd>{alive}</dd></div>
              <div><dt>{t('ui.inEU')}</dt><dd>{eu}</dd></div>
              <div><dt>{t('ui.dead')}</dt><dd>{f.members.length - alive}</dd></div>
            </dl>
          </div>
        );
      })}
    </div>
  );
}

export function TurnPanel({ state, act, onAid }: { state: GameState; act: (a: Action) => void; onAid: AidPick }) {
  if (state.phase !== 'action') return null;
  const f = currentFamily(state);
  const tn = state.turn;
  const color = FAMILY_COLORS[f.id];
  return (
    <div className="turn" style={{ borderColor: color }}>
      <h3 style={{ color }}>{t('ui.turnOf', { fam: `@families.${f.id}` })}</h3>

      <div className={`step${tn.step === 'sell' ? ' step-on' : ' step-off'}`}>
        <h4>{t('ui.step1')}</h4>
        <div className="row wrap">
          <button className="btn" disabled={tn.step !== 'sell' || f.houses === 0} onClick={() => act({ type: 'SELL_HOUSE' })}>
            🏠 {t('ui.sellHouse')}
          </button>
        </div>
      </div>

      <div className={`step${tn.step !== 'move' ? ' step-on' : ' step-off'}`}>
        <h4>{t('ui.step2')}</h4>
        <div className="market">
          {state.market.slots.map((id, i) => {
            const c = id ? MARKET_BY_ID[id] : null;
            const price = SLOT_PRICES[i];
            return (
              <div key={i} className="slot">
                <div className="slot-price">${price}</div>
                {c ? (
                  <>
                    <div className="card-face">
                      <span>👥 {t('ui.people', { p: c.people })}</span>
                      <span>👣 {t('ui.steps', { s: c.steps })}</span>
                      {c.start && <small>START</small>}
                    </div>
                    <button className="btn primary" disabled={tn.step === 'move' || f.cash < price} onClick={() => act({ type: 'BUY', slot: i })}>
                      {t('ui.buy')}
                    </button>
                  </>
                ) : (
                  <div className="card-face empty">—</div>
                )}
              </div>
            );
          })}
        </div>
        <p className="muted">{t('ui.deckLeft', { n: state.market.deck.length })}</p>
        <div className="row wrap">
          <button className="btn ghost" disabled={tn.step === 'move'} onClick={() => act({ type: 'SKIP_BUY' })}>
            {t('ui.skipBuy')}
          </button>
          {canFreeMove(f) && tn.step !== 'move' && (
            <button className="btn warn" onClick={() => act({ type: 'FREE_MOVE' })}>
              {t('ui.freeMove')}
            </button>
          )}
        </div>
      </div>

      {f.aid.length > 0 && (
        <div className="step step-on">
          <h4>{t('ui.aidCards')}</h4>
          <div className="aid-list">
            {f.aid.map((a, i) => (
              <div key={i} className="aid">
                <div>
                  <strong>{t(`aidCards.${a}.name`)}</strong>
                  <p className="muted">{t(`aidCards.${a}.desc`)}</p>
                </div>
                <button className="btn" disabled={f.aidUsedRound === state.round} onClick={() => onAid(a)}>
                  {t('ui.useAid')}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
