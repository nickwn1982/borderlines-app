# 穿越邊界 Borderlines — 離線雙機互動桌遊 APP

Vite + React + TypeScript + vite-plugin-pwa。加入主畫面後可完全離線遊玩（無外部 CDN、字型、圖磚或語音 API）。

## 指令
```bash
npm install
npm run dev        # 開發
npm test           # 規則單元測試（vitest）
npm run build      # 產出 dist/（可部署到 GitHub Pages 或任何靜態主機）
npm run preview    # 區網預覽（--host），手機/平板連同一 Wi-Fi 開啟後「加入主畫面」
node tools/relay.mjs 8787   # 選配：區網 WebSocket 中繼（零依賴）
```
> iOS 需 HTTPS 才會註冊 Service Worker：部署到 GitHub Pages 後於 Safari「加入主畫面」，之後即可飛航模式使用。

## 目錄
| 路徑 | 內容 |
| --- | --- |
| `src/data/map.ts` | 地圖節點、路線、A/B 邊界、海路（**示意配置，可依實體版圖校正**） |
| `src/data/cards.ts` | 黑市卡、戰爭卡死亡表、援助卡、轉盤、常數 |
| `src/engine/` | 純函式狀態機：`game.ts`（回合/事件/轟炸/計分）、`movement.ts`（合法路徑）、`rng.ts`（可序列化種子亂數） |
| `src/locales/` | `zh-TW.json`、`en.json`、`i18n.ts`（熱切換、JSON 匯入、RTL） |
| `src/services/` | `voiceHost.ts`（音檔→TTS→Web Audio 音效）、`sync.ts`（狀態碼、QR 分段、區網） |
| `src/components/` | 地圖、主持人列、家族/黑市、移動、戰爭事件、轉盤、轟炸、計分與反思、同步、語系 |

## 新增語系
複製 `src/locales/en.json`，修改 `meta`（`label`、`ttsLang`、`code`、`dir: "rtl"` 用於阿拉伯文等）與內容，
在 APP 內「🌐 匯入 JSON 語言包」即可立即生效；缺少的鍵自動退回英文。要內建則在 `i18n.ts` 的 `builtIn` 加一行。

## 語音覆寫
放入 `public/audio/<語系代碼>/<scriptKey>.mp3`（例：`public/audio/zh-TW/roundStart.mp3`、`debrief1.mp3`）即優先播放，
否則使用裝置 TTS。含變數的播報（城市、家族名）一律走 TTS。

## 雙機同步
「⇄ 雙機同步」：顯示 QR Code（過長自動分段）、複製/分享（AirDrop）/下載存檔；另一台用相機掃描、從照片讀 QR、或貼上狀態碼接續同一局。
亂數種子包含在狀態內，兩台載入同一碼後的結果一致。

## 需校正的假設（請對照實體桌遊）
1. 地圖路線、港口與 5 個 A／3 個 B 邊界的位置。
2. 12 張黑市卡的人數／步數；邊界翻開後封閉數量（目前 A：2 封 3 通；B：1 封 2 通，見 `BORDER_*_PATTERN`）。
3. 歐盟城市不限人數；歐盟內部渡輪不觸發海路轉盤。
4. 人口販運轉盤於停留後城市人數達 3 或達容量上限時觸發；付得起自動付款，付不起則喪命。
5. 6 題反思問題為自擬，可在語系檔 `debriefQuestions` 替換為說明書版本。
