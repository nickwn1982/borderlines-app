import { useEffect, useRef, useState } from 'react';
import type { GameState } from '../engine/types';
import { t } from '../locales/i18n';
import { decodeQRFromFile, decodeQRFromImageData, encodeState, LanStatus, qrDataUrl, QRAssembler, splitForQR } from '../services/sync';
import { gameStore } from '../store';
import { Modal } from './ui';

interface Props {
  state: GameState | null;
  onClose: () => void;
  toast: (s: string, k?: 'info' | 'error') => void;
  lan: { status: LanStatus; connect: (url: string) => void; disconnect: () => void };
}

export function SyncModal({ state, onClose, toast, lan }: Props) {
  const [qrs, setQrs] = useState<string[]>([]);
  const [qrIdx, setQrIdx] = useState(0);
  const [paste, setPaste] = useState('');
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState('');
  const [lanUrl, setLanUrl] = useState(() => {
    try {
      return localStorage.getItem('borderlines.lan') || 'ws://192.168.1.10:8787';
    } catch {
      return 'ws://192.168.1.10:8787';
    }
  });
  const code = state ? encodeState(state) : '';
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!code) return;
    let alive = true;
    Promise.all(splitForQR(code).map(qrDataUrl)).then((urls) => alive && (setQrs(urls), setQrIdx(0)));
    return () => {
      alive = false;
    };
  }, [code]);

  useEffect(() => () => stopScan(), []);

  const load = (c: string) => {
    try {
      gameStore.load(c);
      toast(t('ui.syncLoaded'));
      onClose();
    } catch {
      toast(t('ui.syncInvalid'), 'error');
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast(t('ui.syncCopied'));
    } catch {
      setPaste(code);
    }
  };

  const share = async () => {
    const file = new File([code], `borderlines-r${state?.round}.blsave.txt`, { type: 'text/plain' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Borderlines' });
      else await navigator.share({ text: code, title: 'Borderlines' });
    } catch {
      download();
    }
  };

  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
    a.download = `borderlines-r${state?.round}.blsave.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const fromFile = async (f: File) => {
    if (f.type.startsWith('image/')) {
      const txt = await decodeQRFromFile(f);
      if (!txt) return toast(t('ui.syncInvalid'), 'error');
      const asm = new QRAssembler();
      const full = asm.push(txt);
      if (full) load(full);
      else toast(t('ui.qrPart', { i: asm.progress().got, n: asm.progress().total }));
    } else load(await f.text());
  };

  const stopScan = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setScanning(false);
  };

  const startScan = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setScanning(true);
      const asm = new QRAssembler();
      requestAnimationFrame(async function tick() {
        const v = videoRef.current;
        if (!streamRef.current || !v) return;
        if (v.readyState >= 2) {
          const c = document.createElement('canvas');
          c.width = v.videoWidth;
          c.height = v.videoHeight;
          const g = c.getContext('2d')!;
          g.drawImage(v, 0, 0);
          const txt = await decodeQRFromImageData(g.getImageData(0, 0, c.width, c.height));
          if (txt) {
            const full = asm.push(txt);
            const p = asm.progress();
            if (p.total > 1) setProgress(t('ui.qrPart', { i: p.got, n: p.total }));
            if (full) {
              stopScan();
              load(full);
              return;
            }
          }
        }
        setTimeout(() => requestAnimationFrame(tick), 250);
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      toast(t('ui.syncInvalid'), 'error');
      stopScan();
    }
  };

  return (
    <Modal title={t('ui.sync')} onClose={() => { stopScan(); onClose(); }} wide>
      <div className="sync-grid">
        {state && (
          <section>
            <h3>{t('ui.syncExport')}</h3>
            {qrs.length > 0 && (
              <div className="qr-box">
                <img src={qrs[qrIdx]} alt="QR" />
                {qrs.length > 1 && (
                  <div className="row center">
                    <button className="btn ghost" onClick={() => setQrIdx((qrIdx + qrs.length - 1) % qrs.length)}>‹</button>
                    <span>{t('ui.qrPart', { i: qrIdx + 1, n: qrs.length })}</span>
                    <button className="btn ghost" onClick={() => setQrIdx((qrIdx + 1) % qrs.length)}>›</button>
                  </div>
                )}
              </div>
            )}
            <textarea readOnly value={code} rows={3} className="code" onFocus={(e) => e.currentTarget.select()} />
            <div className="row wrap">
              <button className="btn" onClick={copy}>📋 {t('ui.syncCopy')}</button>
              {'share' in navigator && <button className="btn" onClick={share}>📤 {t('ui.syncShare')}</button>}
              <button className="btn" onClick={download}>💾 {t('ui.syncDownload')}</button>
            </div>
          </section>
        )}
        <section>
          <h3>{t('ui.syncImport')}</h3>
          <div className="row wrap">
            {scanning ? (
              <button className="btn warn" onClick={stopScan}>■ {t('ui.cancel')}</button>
            ) : (
              <button className="btn primary" onClick={startScan}>📷 {t('ui.syncScan')}</button>
            )}
            <label className="btn">
              🖼 {t('ui.syncScanImage')} / {t('ui.syncFile')}
              <input type="file" accept="image/*,.txt,text/plain" hidden onChange={(e) => e.target.files?.[0] && fromFile(e.target.files[0])} />
            </label>
          </div>
          <video ref={videoRef} playsInline muted className={scanning ? 'scan-video' : 'hidden'} />
          {progress && <p className="muted">{progress}</p>}
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={3} placeholder={t('ui.syncPaste')} className="code" />
          <button className="btn primary" disabled={!paste.trim()} onClick={() => load(paste)}>{t('ui.apply')}</button>

          <h3>{t('ui.lan')}</h3>
          <p className="muted small">{t('ui.lanHint')}</p>
          <input className="input" value={lanUrl} onChange={(e) => setLanUrl(e.target.value)} inputMode="url" />
          <div className="row wrap">
            <button
              className="btn"
              onClick={() => {
                try {
                  localStorage.setItem('borderlines.lan', lanUrl);
                } catch {
                  /* ignore */
                }
                lan.connect(lanUrl);
              }}
            >
              {t('ui.lanConnect')}
            </button>
            <button className="btn ghost" onClick={lan.disconnect}>{t('ui.lanDisconnect')}</button>
            <span className="muted">{t('ui.lanStatus', { s: lan.status })}</span>
          </div>
        </section>
      </div>
    </Modal>
  );
}
