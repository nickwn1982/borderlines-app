import { useState } from 'react';
import { getVoiceSettings, Rate, replay, setVoiceSettings, sfx } from '../services/voiceHost';
import { t } from '../locales/i18n';

export function HostBar({ text, hint }: { text: string; hint?: string }) {
  const [vs, setVs] = useState(getVoiceSettings());
  const update = (p: Partial<typeof vs>) => {
    setVoiceSettings(p);
    setVs(getVoiceSettings());
  };
  const rates: Rate[] = [0.9, 1, 1.15];
  return (
    <section className="hostbar" aria-live="polite">
      <div className="host-avatar" aria-hidden="true">🎙</div>
      <div className="host-text">
        <p className="host-line">{text}</p>
        {hint && <p className="host-hint">{hint}</p>}
      </div>
      <div className="host-ctrl">
        <button className="btn ghost" onClick={() => { sfx('tap'); replay(); }}>
          ↺ {t('ui.replay')}
        </button>
        <div className="seg" role="group" aria-label={t('ui.speed')}>
          {rates.map((r) => (
            <button key={r} className={`seg-btn${vs.rate === r ? ' on' : ''}`} onClick={() => update({ rate: r })}>
              {r}x
            </button>
          ))}
        </div>
        <button className="btn ghost" onClick={() => update({ muted: !vs.muted })} aria-pressed={vs.muted}>
          {vs.muted ? `🔇 ${t('ui.unmute')}` : `🔊 ${t('ui.mute')}`}
        </button>
      </div>
    </section>
  );
}
