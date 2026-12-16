// 【v451 ops・N1 の手元の検証】node の --import で先に読み込む「外に出さない」ための差し替え（本番のワークフローでは使わない）。
//
// なぜ要るか：
// - 自動更新のスクリプト（scripts/news・scripts/calendar・scripts/youtube）は、本物の住所（equal-love.jp・自分の GitHub Pages・
//   raw.githubusercontent.com・YouTube の API）を fetch で読む。手元の検証では、それをすべて自分の機械の模擬のサーバーへ向ける。
// - 決めた4つの住所以外（ほかの外部サイト）への fetch は、送る前に失敗させる（外に何も出さない）。
// - やり直しの待ち（5秒〜20秒）・時間切れ（20秒）を N1_TIME_SCALE 分の1に縮める（決まりの回数・順番はそのまま、待つ長さだけ短く）。
//
// 環境変数：N1_MOCK_PORT（模擬のサーバーの番号）・N1_TIME_SCALE（時間を何分の1にするか。1 なら縮めない）
//          N1_CRASH_SCRIPT（この名前を含むスクリプトを、何もせずに失敗で終わらせる。「手順が途中で落ちた」の再現）
const PORT = String(process.env.N1_MOCK_PORT ?? "9802");
const SCALE = Math.max(1, Number(process.env.N1_TIME_SCALE ?? "1") || 1);
const MOCK_HOSTS = new Set(["equal-love.jp", "togashi-sota.github.io", "raw.githubusercontent.com", "www.googleapis.com"]);

const crash = process.env.N1_CRASH_SCRIPT;
if (crash && String(process.argv[1] ?? "").replaceAll("\\", "/").includes(crash)) {
  console.error(`【検証】${crash} を途中で落とした（N1_CRASH_SCRIPT）`);
  process.exit(1);
}

const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? String(input) : input.url);
  if (url.hostname === "127.0.0.1" && url.port === PORT) return originalFetch(url, init);
  if (!MOCK_HOSTS.has(url.hostname)) throw new TypeError(`【検証】外部への接続は止めた：${url.hostname}`);
  // 例：https://equal-love.jp/news/?page=2 → http://127.0.0.1:9802/equal-love.jp/news/?page=2
  return originalFetch(`http://127.0.0.1:${PORT}/${url.hostname}${url.pathname}${url.search}`, init);
};

// 【v452 ops・長期の模擬】N1_FAKE_NOW（ISO の日時）があれば、このプロセスの「今」をその日時から進める。
// 30〜90日分を数十分で流すため。new Date()・Date.now() だけを差し替え、Date.parse・Date.UTC・引数つきの new Date はそのまま。
const FAKE_NOW = process.env.N1_FAKE_NOW;
if (FAKE_NOW && Number.isFinite(Date.parse(FAKE_NOW))) {
  const RealDate = Date;
  const offset = RealDate.parse(FAKE_NOW) - RealDate.now();
  class SimDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(RealDate.now() + offset);
      else super(...args);
    }
    static now() {
      return RealDate.now() + offset;
    }
  }
  globalThis.Date = SimDate;
}

if (SCALE > 1) {
  const originalSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (callback, ms, ...args) => originalSetTimeout(callback, ms >= 1000 ? Math.ceil(ms / SCALE) : ms, ...args);
  const originalTimeout = AbortSignal.timeout.bind(AbortSignal);
  AbortSignal.timeout = (ms) => originalTimeout(Math.max(100, Math.ceil(ms / SCALE)));
}
