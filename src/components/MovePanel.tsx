import { currentFamily, Action } from '../engine/game';
import type { GameState } from '../engine/types';
import type { PathOption } from '../engine/movement';
import { t } from '../locales/i18n';
import { FAMILY_COLORS } from '../data/cards';

export interface Selection {
  mode: 'move' | 'campFrom' | 'campTo' | 'newCamp';
  origin: string | null;
}

interface Props {
  state: GameState;
  sel: Selection;
  origins: string[];
  dests: Map<string, PathOption> | null;
  chips: string[]; // 援助卡模式的候選城市
  onTap: (id: string) => void;
  onCancel: () => void;
  act: (a: Action) => void;
}

export function MovePanel({ state, sel, origins, dests, chips, onTap, onCancel, act }: Props) {
  if (state.phase !== 'action') return null;
  const f = currentFamily(state);
  const tn = state.turn;
  const left = tn.people - tn.moved;
  const color = FAMILY_COLORS[f.id];

  const chipRow = (ids: string[], active?: string | null) => (
    <div className="chips">
      {ids.map((id) => (
        <button key={id} className={`chip${active === id ? ' chip-on' : ''}`} onClick={() => onTap(id)}>
          {t(`nodes.${id}`)}
          {dests?.get(id)?.seaCount ? ' ⛵' : ''}
        </button>
      ))}
    </div>
  );

  if (sel.mode !== 'move') {
    const key = sel.mode === 'campFrom' ? 'ui.pickCamp' : sel.mode === 'campTo' ? 'ui.pickEU' : 'ui.pickCity';
    return (
      <div className="move" style={{ borderColor: color }}>
        <h4>{t(key)}</h4>
        {chipRow(chips)}
        <button className="btn ghost" onClick={onCancel}>{t('ui.cancel')}</button>
      </div>
    );
  }

  return (
    <div className="move" style={{ borderColor: color }}>
      <h4>{t('ui.step3')}</h4>
      {tn.step !== 'move' ? (
        <p className="muted">{t('errors.not-move-step')}</p>
      ) : left <= 0 ? (
        <p className="muted">{tn.people === 0 ? t('ui.noMoves') : t('ui.movesLeft', { n: 0, s: tn.steps })}</p>
      ) : (
        <>
          <p>{t('ui.movesLeft', { n: left, s: tn.steps })}</p>
          <p className="muted">{sel.origin ? t('ui.pickDest') : t('ui.pickOrigin')}</p>
          {chipRow(origins, sel.origin)}
          {sel.origin && dests && (
            <>
              <p className="muted">{t('ui.selected', { city: `@nodes.${sel.origin}` })}</p>
              {dests.size === 0 ? <p className="muted">{t('errors.illegal-move')}</p> : chipRow([...dests.keys()])}
            </>
          )}
        </>
      )}
      <button className="btn primary block" disabled={tn.step === 'sell' && false} onClick={() => act({ type: 'END_TURN' })}>
        {t('ui.endTurn')}
      </button>
    </div>
  );
}
