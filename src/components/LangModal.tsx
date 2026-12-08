import { useState } from 'react';
import { importLocale, t } from '../locales/i18n';
import { Modal } from './ui';

export function LangModal({ onClose, toast }: { onClose: () => void; toast: (s: string, k?: 'info' | 'error') => void }) {
  const [text, setText] = useState('');
  const apply = (json: string) => {
    try {
      importLocale(json);
      onClose();
    } catch (e) {
      toast(t('ui.error', { e: (e as Error).message }), 'error');
    }
  };
  return (
    <Modal title={t('ui.importLang')} onClose={onClose}>
      <p className="muted">{t('ui.importLangHint')}</p>
      <label className="btn">
        📄 JSON
        <input type="file" accept=".json,application/json" hidden onChange={async (e) => e.target.files?.[0] && apply(await e.target.files[0].text())} />
      </label>
      <textarea className="code" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder='{"meta":{"label":"日本語","ttsLang":"ja-JP","code":"ja","dir":"ltr"},"ui":{...}}' />
      <div className="row end">
        <button className="btn ghost" onClick={onClose}>{t('ui.cancel')}</button>
        <button className="btn primary" disabled={!text.trim()} onClick={() => apply(text)}>{t('ui.apply')}</button>
      </div>
    </Modal>
  );
}
