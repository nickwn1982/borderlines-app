import { useEffect, useState } from 'react';
import { FAMILY_COLORS, WAR_CARDS } from '../data/cards';
import { REGION_NODE } from '../data/map';
import { computeScores, Action } from '../engine/game';
import type { GameState } from '../engine/types';
import { raw, t } from '../locales/i18n';
import { sfx, speak, speakNow } from '../services/voiceHost';

export function BombingPanel({ state, act }: { state: GameState; act: (a: Action) => void }) {
  const rounds = state.round === 3 ? [1, 2, 3] : [1, 2, 3, 4, 5, 6];
  const [shown, setShown] = useState(0);
  useEffect(() => {
    setShown(0);
  }, [state.round]);
  useEffect(() => {
    if (shown >= rounds.length) return;
    const h = setTimeout(() => {
      sfx('dice');
      setShown((x) => x + 1);
    }, 900);
    return () => clearTimeout(h);
  }, [shown, rounds.length]);

  return (
    <div className="bombing">
      <h3>💥 {t('ui.bombing')} · R1–R{state.round}</h3>
      {rounds.slice(0, shown).map((r) => {
        const z = state.warZones[r];
        const rolls = state.bombResults.filter((b) => b.round === r);
        return (
          <div key={r} className="bomb-zone">
            <h4>
              R{r} {t(`warCards.${WAR_CARDS[r - 1].key}.name`)} → {t('ui.region', { z })} {t(`nodes.${REGION_NODE[z]}`)}
            </h4>
            {rolls.length === 0 ? (
              <p className="muted">{t('ui.noBombVictims')}</p>
            ) : (
              rolls.map((b, i) => (
                <div key={i} className="bomb-roll">
                  <span className="dot" style={{ background: FAMILY_COLORS[b.family] }} />
                  <span className="dice">{b.dice.map((d) => '⚀⚁⚂⚃⚄⚅'[d - 1]).join(' ')}</span>
                  <span>{t('ui.bombRoll', { fam: `@families.${b.family}`, n: b.dice.length, sum: b.sum, d: b.deaths })}</span>
                </div>
              ))
            )}
          </div>
        );
      })}
      <button className="btn primary block" disabled={shown < rounds.length} onClick={() => act({ type: 'CONTINUE' })}>
        {t('ui.continue')}
      </button>
    </div>
  );
}

export function ScoringPanel({ state }: { state: GameState }) {
  const rows = computeScores(state);
  const qs: string[] = raw('debriefQuestions') ?? [];
  return (
    <div className="scoring">
      <h3>🏁 {t('ui.scoring')}</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t('ui.rank')}</th>
              <th></th>
              <th>{t('ui.alive')} +1</th>
              <th>{t('ui.inEU')} +1</th>
              <th>{t('ui.houses')} +1</th>
              <th>{t('ui.dead')} −1</th>
              <th>{t('ui.cash')}</th>
              <th>{t('ui.total')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.family}>
                <td>{i + 1}</td>
                <td><span className="dot" style={{ background: FAMILY_COLORS[r.family] }} /> {t(`families.${r.family}`)}</td>
                <td>{r.alive}</td>
                <td>{r.inEU}</td>
                <td>{r.houses}</td>
                <td>{r.dead}</td>
                <td>${r.cash}</td>
                <td><strong>{r.total}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>💬 {t('ui.debrief')}</h3>
      <button className="btn" onClick={() => { speakNow(qs[0] ?? ''); qs.slice(1).forEach((q) => speak(q)); }}>
        🔊 {t('ui.speakAll')}
      </button>
      <ol className="debrief">
        {qs.map((q, i) => (
          <li key={i}>
            <p>{q}</p>
            <button className="btn ghost" onClick={() => speakNow(q, `debrief${i + 1}`)}>🔊 {t('ui.speakQuestion')}</button>
          </li>
        ))}
      </ol>
    </div>
  );
}
