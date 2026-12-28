// 【v471 news】新着聖地の決まり（2026-12-28 新設。本人の依頼 2026-12-28 の 1「新着聖地とSNSの調査」）。DOM に触れない。
//
// この1か所で決めること（画面 js/seichiPlannerScreen.js・計算 js/seichiPlannerFacets.js・質問AI js/qaSeichiPlanner.js が同じものを使う）：
//   1) 新着聖地の期間：最初は 7日。7・30・90日に切り替えられる
//   2) 「新着」に数えない日付：聖地巡礼の公開日（最初の一式）と、データの整理・移行の版
//   3) 4種類の日付の呼び方（取り違えないように、どの日付かを札と文ではっきり言う）
//        聖地を登録 … 新しく登録した聖地（場所の addedOn：アプリのデータに入った日）
//        登場を追加 … 前からある聖地に足した新しい登場（登場の addedOn）
//        投稿の公開・動画の公開 … SNS の投稿（post.postedAt）・YouTube の動画（登場の date）が公開された日
//        出来事の日 … 登場の date（ライブ・イベントの開催日、番組の放送日、動画の公開日など）。
//                     撮影した日・メンバーが訪れた日そのものとは限らない（撮影日・訪問日を確かめた項目はデータに無い）
//   ※利用者が［✓ 行った］で記録した日（あなたの訪問日）は端末の記録で、ここの4種類とは別のもの（新着には使わない）
//
// 【2) の根拠（事実。推測で日付を作らない）】
//   ・addedOn は git の本線の履歴から入れた「アプリのデータに入った日」（tools/seichi/added-dates-from-git.mjs、v461 seichi10）。
//   ・聖地巡礼モードが初めて公開されたのは v428（タグ v428-public-564ca00-2026-12-03、2026-12-03 16:41。場所 177）で、
//     同じ日の夜に v429（タグ v429-public-541b114-2026-12-03、21:42。場所 240）。v422 までの公開の版には聖地のデータが無い。
//     → addedOn が 2026-12-03 以前・addedIn が v429 以前のものは「公開したときからある聖地」（最初の一式）として新着に数えない。
//   ・整理・移行（id の付け直し・別のファイルからの移し替え）で日付が新しくなったものは、2026-12-28 の時点では見つからなかった
//     （本線の全コミットで、消えた id と同じ名前の場所が別の id で入った例は 0。海外の聖地 v437 は下書きからの初めての公開）。
//     将来そういう版ができたら SEICHI_NEWS_ARRANGED に版（と id）と理由を書く。id を変えるときは元の addedOn・addedIn を引き継ぐのが基本。

export const SEICHI_NEWS_DAYS = Object.freeze([7, 30, 90]);
export const SEICHI_NEWS_DEFAULT_DAYS = 7;

// 最初の一式：この日・この版までに入った場所・登場は、新着に数えない
export const SEICHI_NEWS_BASELINE = Object.freeze({
  through: "2026-12-03",
  throughVersion: 429,
  label: "聖地巡礼の公開日（2026年12月3日）",
  why: "聖地巡礼モードは 2026-12-03 に v428 で初めて公開し、同じ日に v429 を公開した。その日までのデータは公開したときからある聖地",
});

// 整理・移行の版の印（新着に数えない）：{ version: "vNNN", ids: [場所・登場の id]（省略すると、その版で入った全部）, why }
// 2026-12-28 の時点では該当なし（上の根拠）。足すときは tests/seichiNewsV471.test.js に例を足す
export const SEICHI_NEWS_ARRANGED = Object.freeze([]);

// 4種類の日付の札（短い名前）と説明
export const SEICHI_NEWS_DATE_KINDS = Object.freeze({
  spot: Object.freeze({ label: "聖地を登録", long: "新しく登録した聖地（アプリに載せた日）" }),
  appearance: Object.freeze({ label: "登場を追加", long: "前からある聖地に新しい登場を足した日（アプリに載せた日）" }),
  post: Object.freeze({ label: "投稿の公開", long: "SNS の投稿が公開された日" }),
  video: Object.freeze({ label: "動画の公開", long: "動画が公開された日" }),
  happened: Object.freeze({ label: "出来事の日", long: "ライブ・イベントの開催日、番組の放送日、動画の公開日など（撮影した日・訪れた日そのものとは限りません）" }),
});

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const versionNumber = (value) => Number(/^v(\d+)$/.exec(String(value ?? ""))?.[1] ?? 0);

// 期間（7・30・90 のどれか。それ以外は最初の 7日）
export function seichiNewsDays(value) {
  const days = Number(value);
  return SEICHI_NEWS_DAYS.includes(days) ? days : SEICHI_NEWS_DEFAULT_DAYS;
}

// 整理・移行の印があるか（id：場所なら spotId、登場なら appearanceId）
function isArranged(item, id, arranged) {
  return arranged.some((mark) => mark && mark.version === item.addedIn && (!Array.isArray(mark.ids) || mark.ids.includes(id)));
}

// その場所・登場の addedOn を「新着」に数えてよいか（日付が無い・最初の一式・整理の版なら false）
export function isSeichiNewsAddition(item, { id = null, baseline = SEICHI_NEWS_BASELINE, arranged = SEICHI_NEWS_ARRANGED } = {}) {
  if (!item || typeof item.addedOn !== "string" || !DAY.test(item.addedOn)) return false;
  if (baseline) {
    if (item.addedOn <= baseline.through) return false;
    const version = versionNumber(item.addedIn);
    if (version > 0 && version <= baseline.throughVersion) return false;
  }
  return !isArranged(item, id ?? item.appearanceId ?? item.spotId ?? null, arranged);
}

// 場所ごとの「新着」の日付
//   spotOn：場所そのものを新しく登録した日（新着に数えるときだけ）
//   appearanceOn：前からある場所に足した登場の日のうち新しい方（場所と同じ版で入った登場は「場所の登録」に入れて、ここには数えない）
//   date：新しい方。what："spot"（聖地を登録）｜"appearance"（登場を追加）｜null（新着ではない）
//   appearance：いちばん新しく足した登場（場所の登録なら、その場所といっしょに入った登場）。出来事の日・題を見せるため
export function seichiNewsDatesOf(spot, appearances = [], options = {}) {
  const spotNew = isSeichiNewsAddition(spot, { ...options, id: spot?.spotId ?? null });
  const spotOn = spotNew ? spot.addedOn : null;
  let appearanceOn = null;
  let latestAdded = null;
  let withSpot = null;
  (Array.isArray(appearances) ? appearances : []).forEach((item) => {
    if (!isSeichiNewsAddition(item, { ...options, id: item?.appearanceId ?? null })) return;
    const sameAsSpot = spotNew && (item.addedIn ? item.addedIn === spot.addedIn : item.addedOn === spot.addedOn);
    if (sameAsSpot) {
      if (!withSpot || (item.date ?? "") > (withSpot.date ?? "")) withSpot = item;
      return;
    }
    if (!appearanceOn || item.addedOn > appearanceOn || (item.addedOn === appearanceOn && versionNumber(item.addedIn) > versionNumber(latestAdded?.addedIn))) {
      appearanceOn = item.addedOn;
      latestAdded = item;
    }
  });
  const date = [spotOn, appearanceOn].filter(Boolean).sort().pop() ?? null;
  const what = !date ? null : appearanceOn && appearanceOn > (spotOn ?? "") ? "appearance" : "spot";
  return { spotOn, appearanceOn, date, what, appearance: what === "appearance" ? latestAdded : withSpot };
}

// 索引の1件（js/seichiModel.js buildSeichiIndex の entry）から。何度も呼ばれるので entry ごとに覚えておく
const CACHE = new WeakMap();
export function seichiNewsOfEntry(entry) {
  if (!entry || typeof entry !== "object") return { spotOn: null, appearanceOn: null, date: null, what: null, appearance: null };
  let value = CACHE.get(entry);
  if (!value) {
    value = seichiNewsDatesOf(entry.spot, entry.appearances);
    CACHE.set(entry, value);
  }
  return value;
}
