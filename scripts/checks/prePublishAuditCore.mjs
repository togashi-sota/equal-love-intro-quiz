// 公開前のデータ点検の「重さの決まり」と「知らせの文」（2026-12-24 v463 audit11 新設・本人の依頼【2】）。
// 純粋な関数だけ（ファイル・通信・DOM に触れない）。scripts/checks/pre-publish-audit.mjs（ワークフローの id: audit）と
// tests/prePublishAuditV463.test.js（tests.html）の両方が使う。
//
// 【重さの決まり（いちばん大事）】
//   block（公開を止める）… アプリが壊れるか、はっきり間違った情報を出す重大な食い違いだけ。
//       例：データのファイルが読めない・ID の重なり・参照先が無い・あり得ない日付・作り直し忘れの索引・2つの画面で数が食い違う
//   warn（知らせるだけ）… 日付で変わるもの（予定のまま終わった公演など）・書き方の揺れ・人の目で確かめる候補・書き漏れ（途中の状態）
//   info（参考）……………… 直さなくてよいことが多いもの（https の無い古いサイトの http など）
//   ・日がたつだけで block になる点検は入れない（テストで「3年後の今日」でも止める理由が増えないことを確かめる）。
//   ・外のサイトへの通信は、どの点検にも入れない（リンクの生き死には見ない）。
//
// 【点検の結果の3つの分け方（v465 audit12・本人の依頼【5】）】出力の status・Summary・Issue で、はっきり分ける
//   block（重大なデータの食い違い）……… 公開を止める。Issue「公開前のデータ点検：公開を止めました」
//   warn（軽い警告）…………………………… 公開は止めない。Summary に並べるだけ（Issue は作らない）
//   incomplete（点検できていない）……… 点検の道具が落ちた・時間切れ・出力が無い・Node が無い など。
//       v463 は「止めない」だったが、v465 から **公開を止める**（点検していない版を出さない。サイトは前のまま）。
//       定期の実行（1日2回と外からの合図）で自動でやり直す。Issue「公開前のデータ点検：点検できなかったので公開を止めました」
//   ・例外として公開するのは、手動の実行（workflow_dispatch）で audit_override に印を付けた、その1回だけ（block・incomplete のどちらも）。
//   ・道具の失敗は「点検が成功した」扱いにしない：結果が無い・欠けた・形が違う出力は、ワークフローの側でも incomplete として止める。
//
// 【点検の元（source）ごとの扱い】
//   load        js/data のファイルが読めない → block。git の JSON：カレンダーの土台 → block（アプリが読む）、人の判断のファイル → warn
//               （壊れた日は毎日の候補探しが索引を作らず、公開中の索引のまま。v461 auto10 の守り）
//   data-check  tools/data-check/checks.mjs：error → block（ただし kind "incomplete"＝書き漏れ・途中の状態 → warn）、warn → warn
//   propagation tools/data-check/propagationChecks.mjs：error → block、warn → warn、info → info
//   map         tools/data-check/propagationMap.mjs（機能が入れる先のファイルを import でたどって読んでいるか）→ warn
//               （コードの作りの点検で、データの食い違いではない。テスト tests/propagationV461.test.js が落ちるので、そちらで直す）
//   audit       tools/data-check/auditChecks.mjs：error → block、warn → warn、info → info
//               （【v466 wf13】架空のデータの点検 fakeDataChecks.mjs もここ：架空の再生記念・架空の宛先・js/data の再生回数・git の中の撮影用／API のデータのファイル → block）
//   index       作り直した索引と git の中のものが違う → block
//   song-add    tools/song-add の新曲の反映の漏れ → warn（音源の前の新曲など、途中の状態がふつうにあるため）

export const AUDIT_ISSUE_TITLE = "公開前のデータ点検：公開を止めました";
// 【v465 audit12】点検できていない日も公開を止めるようにしたので、題にもそう書く
export const AUDIT_TOOL_ISSUE_TITLE = "公開前のデータ点検：点検できなかったので公開を止めました";
// v463 の題（開いたままのものは、ワークフローの知らせの手順が、回復のときと新しい題で知らせるときに閉じる）
export const AUDIT_TOOL_ISSUE_LEGACY_TITLE = "公開前のデータ点検：点検の道具が途中で終わりました";
export const AUDIT_KEY_PREFIX = "pre-publish-audit-key:";
export const GATE = Object.freeze({ BLOCK: "block", WARN: "warn", INFO: "info" });
// 点検の結果の分け方（出力の status）。ワークフローの手順は、この4つのほかの値を「点検できていない」として扱う
export const AUDIT_STATUS = Object.freeze({ OK: "ok", WARN: "warn", BLOCK: "block", INCOMPLETE: "incomplete" });
// GITHUB_OUTPUT に書く名前（この順）。ワークフローは5つがちょうど1回ずつ・決まった値のときだけ出力を使う
export const OUTPUT_KEYS = Object.freeze(["block", "found", "completed", "overridden", "status"]);
// 毎回かならず動くはずの点検の元（データのファイルが読めない日は、ほかをわざと飛ばすので除く）
export const EXPECTED_SOURCES = Object.freeze(["load", "data-check", "propagation", "map", "audit", "song-add", "index"]);
// Summary に並べる数の上限（長すぎる Summary を避ける。全部は $RUNNER_TEMP の result.json）
export const SUMMARY_LIMITS = Object.freeze({ block: 40, warn: 30, info: 15 });

const LOCAL_CHECK = "手元で `node scripts/checks/pre-publish-audit.mjs` を動かし「止める理由 0件」を確かめてから push する";

// 分野ごとの「どのファイル・なぜ直す・直し方」（Summary と Issue に出す。文は人が読む日本語）
export const AREA_GUIDE = Object.freeze({
  load: { label: "データのファイル", file: "js/data/〇〇.js・data/〇〇.json", why: "アプリは起動のときや画面を開いたときにこのファイルを読む。読めないと、その画面（ことによってはアプリ全体）が動かない", fix: "直前の変更（カンマ・括弧・引用符の付け忘れ、export の名前の変更）を見直す。`node -e \"import('./js/data/〇〇.js')\"` でエラーの行が分かる" },
  song: { label: "曲", file: "js/data/songs.js（discography.js・audioMetadata.js）", why: "曲 ID と曲の項目は、クイズ・記録・CD 図鑑・センター・質問AI が使う。食い違うと別の曲を出したり、画面が止まったりする", fix: "文に書いた直す先を直し、`node tools/data-check/run.mjs` で error 0 にする" },
  cd: { label: "CD 図鑑", file: "js/data/cdBonus.js（cdSales.js・songs.js）", why: "CD 図鑑と楽曲一覧で、発売日・収録の TYPE が違うと、どちらかがはっきり間違った情報になる", fix: "公式 DISCOGRAPHY を見て、文に書いた方を直す（`node tools/data-check/run.mjs`）" },
  center: { label: "センター", file: "js/data/songs.js（centerSources.js）", why: "歴代センター・個人ページ・質問AI でセンターの数や人が食い違う", fix: "根拠（centerSources.js）を見て songs.js の center・centerType を直す" },
  member: { label: "メンバー", file: "js/data/members.js（groupHistory.js）", why: "年齢・在籍・歌唱メンバーの表示が間違う", fix: "公式のプロフィールを見て、日付・状態を YYYY-MM-DD で直す" },
  live: { label: "ライブ履歴", file: "js/data/liveHistory.js", why: "ライブ履歴・今日は何の日・質問AI が、まだの公演を「開催済み」と言ったり、別の公演を開いたりする", fix: "公式の告知を見て、日付・状態（held・announced）・ID を直す" },
  setlist: { label: "セトリ", file: "js/data/setlists.js", why: "セトリの予習・復習・曲のライブの記録が、別の公演・別の曲になる", fix: "liveId・曲 ID・曲順を、ライブ履歴・songs.js と合わせる" },
  ref: { label: "参照", file: "js/data の各ファイル（文に書いた場所）", why: "書いてある ID の曲・メンバー・ライブが無いので、押しても開けない・名前が出ない", fix: "ID の打ち間違いを直す（songs.js・members.js・liveHistory.js にある ID を使う）" },
  seichi: { label: "聖地巡礼", file: "js/data/seichiSpots.js・seichiAppearances.js・seichiSpotPhotos.js", why: "聖地巡礼の画面・写真の権利の表示・全体検索の数が間違う", fix: "`node tools/seichi/validate.mjs` と文の直す先を見て直す" },
  calendar: { label: "カレンダー", file: "js/data/liveHistory.js・data/calendar/official-schedule-seed.json", why: "カレンダーとライブ履歴で、同じ公演の日が違う", fix: "公式 SCHEDULE を見て、ライブ履歴の日付を直す" },
  video: { label: "MV・公式動画図鑑", file: "js/data/officialVideos.js・songs.js の youtubeUrl", why: "同じ動画が2回あると1本にまとめられて片方が消え、再生回数も別の動画の数になる。参照先が無いと曲・公演から開けない。Topic の音源を MV として出すと間違った情報になる", fix: "動画 ID・songIds・show・channel を直す（本編の MV は songs.js だけに書く）" },
  milestone: { label: "MV メモリアル", file: "js/data/mvMilestones.js", why: "別の動画・無い曲のお祝いを出したり、同じお祝いを2回出したりする", fix: "公式の発表（出典）を見て、曲・動画・節目・発表の日を直す" },
  "milestone-live": { label: "MV メモリアル（ライブ映像）", file: "js/data/mvMilestones.js・officialVideos.js", why: "ライブ映像の節目から、その動画を開けない", fix: "節目の videoId を、公式動画図鑑にあるその曲のライブ映像にする" },
  otd: { label: "今日はイコラブの何の日", file: "js/onThisDayData.js が読む元のデータ（songs.js・liveHistory.js・anniversaryHistory.js など）", why: "ホームの「今日は何の日」・質問AI が出せない・押しても開けない", fix: "文に書いた曲・ライブ・作品の ID を直す" },
  media: { label: "雑誌・テレビ・ラジオ・CM", file: "js/data/magazines.js・tvVariety.js・tvAppearances.js・commercials.js", why: "同じ回を2回書くと、メンバーの出演の数が2重に数えられる", fix: "重なった行の片方を消す（出典が違う別の記事なら、そのままでよい）" },
  id: { label: "ID の重なり", file: "js/data の各ファイル（文に書いた場所）", why: "同じ ID が2つあると、画面・質問AI で片方しか出ない・別のものを開く", fix: "片方の ID を直す（記録・お気に入りに使われている ID は変えない。新しく足した方を直す）" },
  date: { label: "日付", file: "js/data の各ファイル（文に書いた場所）", why: "暦に無い日・崩れた形の日付は、今日は何の日・カレンダー・並びから黙って消えたり、順番がおかしくなったりする", fix: "YYYY-MM-DD（0 を付ける）の正しい日付にする" },
  link: { label: "リンク", file: "js/data の各ファイル（文に書いた場所）", why: "URL として読めないリンクは、押しても開けない（http・https でない形は危ない）", fix: "https:// から始まる正しい URL にする" },
  index: { label: "作り直し忘れの索引", file: "js/data/seichiSearchSummary.js・seichiSummary.js・qaSeichiTraits.js・qaSeichiFacts.js・seichiRecentAdditions.js", why: "聖地のデータを直したのに、全体検索・ホームの数・質問AI が古いまま（数が違う・無い場所を答える）", fix: "`node tools/seichi/build-search-summary.mjs`・`node tools/qa/build-seichi-traits.mjs`・`node tools/seichi/build-recent-additions.mjs` を動かし、できたファイルをコミットする" },
  map: { label: "反映先の対応表", file: "tools/data-check/propagationMap.mjs", why: "ある機能が、入れる先のデータを読まなくなった（反映されない）かもしれない", fix: "`node tools/data-check/propagation.mjs --map` で確かめ、コードか対応表を直す" },
  "tv-music-missing": { label: "音楽番組の追加漏れ", file: "js/data/tvAppearances.js", why: "放送日を過ぎた音楽番組の回が記録に無い（人が確かめる候補）", fix: "公式の告知で放送と披露曲を確かめ、build_tv.py の入力に足して作り直す" },
  "news-not-counted": { label: "登録済みと数えない NEWS", file: "scripts/candidates/find-candidates.mjs", why: "図鑑に入れたお知らせが、確認待ちに残ることがある（参考）", fix: "v461 auto10 の提案 B1" },
  "decision-not-found": { label: "人の判断の書き違い", file: "data/review/decisions.json", why: "registered と書いたのに図鑑に見当たらない", fix: "出典の URL を図鑑に書いたか・印の写し違いを確かめる" },
  "show-not-linked": { label: "公式動画の公演とライブ履歴", file: "js/data/officialVideos.js", why: "ライブ履歴から、その公演の映像へ進めない", fix: "同じ公演なら liveId を書く" },
  "held-no-record": { label: "記録の無い公演", file: "js/data/setlists.js・officialVideos.js", why: "参考の数", fix: "急がない" },
  "song-add": { label: "新曲の反映", file: "tools/song-add/README.md のチェックリスト", why: "新曲が一部の画面・モードに出ない（音源の前などの途中の状態のこともある）", fix: "`node tools/song-add/check-new-song.mjs <曲id>` で漏れを確かめる" },
  // 【v466 wf13】架空のデータ（撮影・試験用の再生回数・再生記念）が本番に混ざらない
  fake: { label: "架空のデータ", file: "js/data/mvMilestones.js・js/data の各ファイル・data/（文に書いた場所）", why: "撮影・試験用の架空の再生記念・再生回数・宛先（example.com など）が本番のアプリに出ると、無いお祝い・作った数を本物のように見せてしまう。YouTube API のデータを git に入れると30日を超えて残る", fix: "架空の行・ファイルを消す（撮影の架空のデータはブラウザの中だけで返す決まり。js/data・data/ に書かない）。API のデータのファイルは git rm --cached で git から外す" },
  tool: { label: "点検の道具", file: "scripts/checks/pre-publish-audit.mjs・tools/data-check", why: "点検が最後まで動かなかった（点検できていないので、公開を止める。データの食い違いとは限らない）", fix: "実行の記録のログを見る。手元で `node scripts/checks/pre-publish-audit.mjs` を動かして同じエラーが出るか確かめる" },
});

const guideOf = (area) => AREA_GUIDE[area] ?? { label: area, file: "（文に書いた場所）", why: "データの食い違い", fix: "文に書いた直す先を直す" };

// 1件の重さを決める（source：点検の元・finding：{ level, area, id, message, kind?, file? }）
export function gateOf(source, finding) {
  const level = finding?.level;
  switch (source) {
    case "load":
    case "audit":
    case "propagation":
      return level === "error" ? GATE.BLOCK : level === "info" ? GATE.INFO : GATE.WARN;
    case "data-check":
      if (level === "error") return finding.kind === "incomplete" ? GATE.WARN : GATE.BLOCK;
      return level === "info" ? GATE.INFO : GATE.WARN;
    case "index":
      return level === "error" ? GATE.BLOCK : GATE.WARN;
    case "map":
    case "song-add":
      return level === "info" ? GATE.INFO : GATE.WARN;
    default:
      // 知らない元は止めない（道具の追加の書き忘れで、公開が止まり続けないように）
      return level === "info" ? GATE.INFO : GATE.WARN;
  }
}

// 点検の結果（元ごと）を、重さつきの1列にする
// groups：[{ source, label, findings: [...] }]
export function classifyFindings(groups) {
  const items = [];
  (groups ?? []).forEach((group) => {
    (group.findings ?? []).forEach((finding) => {
      const guide = guideOf(finding.area);
      items.push({
        gate: gateOf(group.source, finding),
        source: group.source,
        area: finding.area,
        id: String(finding.id ?? ""),
        message: String(finding.message ?? ""),
        file: finding.file ?? guide.file,
        ...(finding.kind ? { kind: finding.kind } : {}),
      });
    });
  });
  return items;
}

// 手動の実行（workflow_dispatch）で audit_override に印があるか（push・定期実行・外からの合図では、値があっても効かない）。
// ワークフローの手順（bash）も同じ決まり：[ "$EVENT_NAME" = "workflow_dispatch" ] && [ "$AUDIT_OVERRIDE_REQUEST" = "true" ]
export function isOverrideRequest(event, override) {
  return event === "workflow_dispatch" && String(override ?? "") === "true";
}

// 止めるかを決める。
//   status：block（重大なデータの食い違いがある）／incomplete（食い違いは見つかっていないが、点検できていない部分がある）／warn（軽い警告だけ）／ok
//   block（公開を止めるか）：食い違いがある か 点検できていない部分がある とき true。audit_override の印（手動の実行）のときだけ false（overridden=true）
//   食い違いがあり、点検できていない部分もある日は status=block・completed=false（どちらも Summary と Issue に出す）
export function decideAudit({ items = [], toolErrors = [], event = "", override = "" } = {}) {
  const blocks = items.filter((item) => item.gate === GATE.BLOCK);
  const warns = items.filter((item) => item.gate === GATE.WARN).length;
  const found = blocks.length > 0;
  const completed = toolErrors.length === 0;
  const status = found ? AUDIT_STATUS.BLOCK : !completed ? AUDIT_STATUS.INCOMPLETE : warns > 0 ? AUDIT_STATUS.WARN : AUDIT_STATUS.OK;
  const stops = found || !completed;
  const overridden = stops && isOverrideRequest(event, override);
  return {
    block: stops && !overridden,
    found,
    overridden,
    completed,
    status,
    counts: {
      block: blocks.length,
      warn: warns,
      info: items.filter((item) => item.gate === GATE.INFO).length,
    },
  };
}

// 点検のスクリプトそのものが落ちた・時間切れ・出力が無いときの形（点検できていない → 公開を止める。印のときだけ止めない）。
// ワークフローの手順は、node が動かないときに備えて同じ決まりを bash でも書いている（tests で同じかを確かめる）
export function decisionForToolFailure({ event = "", override = "" } = {}) {
  const overridden = isOverrideRequest(event, override);
  return { block: !overridden, found: false, overridden, completed: false, status: AUDIT_STATUS.INCOMPLETE, counts: { block: 0, warn: 0, info: 0 } };
}

// 毎回動くはずの点検のうち、結果も「道具の失敗」の記録も無いもの（＝黙って飛ばされた）を探す。
// 見つかったら道具の失敗として数える（点検していない部分があるのに「最後まで動いた」と書かないため）。
// データのファイルが読めない・アプリが読む名前が無い日（load の error）は、ほかの点検をわざと飛ばすので数えない（その日は block）
export function findMissingChecks({ groups = [], toolErrors = [] } = {}) {
  const loadBlocked = groups.some((group) => group.source === "load" && (group.findings ?? []).some((finding) => finding.level === "error"));
  if (loadBlocked) return [];
  const seen = new Set([...groups.map((group) => group.source), ...toolErrors.map((entry) => entry.source)]);
  return EXPECTED_SOURCES.filter((source) => !seen.has(source));
}

// GITHUB_OUTPUT に書く行（OUTPUT_KEYS の順）。ytp11 の手順は block と status を読む
//   （status=block＝重大な食い違いで止めた → YouTube のデータの期限の強制もしない／incomplete＝点検できていない → 期限の強制だけは許す）
export function renderOutputs(decision) {
  return [
    `block=${decision.block ? "true" : "false"}`,
    `found=${decision.found ? "true" : "false"}`,
    `completed=${decision.completed ? "true" : "false"}`,
    `overridden=${decision.overridden ? "true" : "false"}`,
    `status=${decision.status}`,
  ].join("\n") + "\n";
}

// 文字から短い印を作る（Issue に同じ知らせを重ねないための印。暗号の強さは要らない。cyrb53）
export function shortHash(text) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  const value = String(text ?? "");
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
}

// 止める理由の印（同じ理由・同じ扱いなら同じ印。日時・件数の数え方の順に左右されない）
export function auditKey(items, decision) {
  const lines = items.filter((item) => item.gate === GATE.BLOCK).map((item) => `${item.source}|${item.area}|${item.file}|${item.id}|${item.message}`).sort();
  return `${AUDIT_KEY_PREFIX}${shortHash(`${lines.join("\n")}\noverridden=${Boolean(decision?.overridden)}`)}`;
}

// 道具の失敗の印（同じ壊れ・同じ扱いなら同じ印。印で止めなかった回は別の印＝「止めずに公開した」と1回書く）
export function toolKey(toolErrors, { overridden = false } = {}) {
  const lines = (toolErrors ?? []).map((entry) => `${entry.source}|${entry.message}`).sort();
  return `${AUDIT_KEY_PREFIX}tool-${shortHash(`${lines.join("\n")}${overridden ? "\noverridden=true" : ""}`)}`;
}

const escapeCell = (text) => String(text ?? "").replace(/\r?\n/g, " ").replace(/\|/g, "／");
const clip = (text, length = 220) => {
  const value = escapeCell(text);
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
};
const where = (item) => `${item.file}${item.id ? ` の ${item.id}` : ""}`;

// 止める理由1件を「何が・どこ・なぜ・直し方」で書く
function blockLines(item, index) {
  const guide = guideOf(item.area);
  return [
    `${index + 1}. **何が**：${clip(item.message, 300)}（${guide.label}）`,
    `   - **どこ**：${clip(where(item), 200)}`,
    `   - **なぜ直す**：${guide.why}`,
    `   - **直し方**：${guide.fix}`,
  ];
}

// 3つの分け方の説明（Summary の頭に毎回出す）
export const AUDIT_LEGEND = "分け方：**重大なデータの食い違い（block）**＝公開を止める／**軽い警告（warn）**＝知らせるだけ（公開は止めない）／**点検できていない（道具の失敗・時間切れ）**＝公開を止める（サイトは前のまま。次の実行でやり直す）。例外の公開は、手動の実行の audit_override の印の1回だけ";

// 結果の1行（status と印から）
function headlineOf(decision, blockCount) {
  const partial = decision.status === AUDIT_STATUS.BLOCK && !decision.completed ? "（点検できていない部分もある）" : "";
  if (decision.overridden) {
    const what = decision.status === AUDIT_STATUS.BLOCK ? `重大なデータの食い違い ${blockCount}件${partial}` : "点検できていない部分（道具の失敗）";
    return `- 結果：${what}があるが、**手動の実行の印（audit_override）で、この1回は止めずに公開する**`;
  }
  if (decision.status === AUDIT_STATUS.BLOCK) return `- 結果：**重大なデータの食い違い ${blockCount}件 → 公開を止める**${partial}（サイトは前のまま）`;
  if (decision.status === AUDIT_STATUS.INCOMPLETE) return "- 結果：**点検できていない（道具の失敗）→ 公開を止める**（データの食い違いが見つかったわけではない。点検していない版を出さないため。サイトは前のまま・次の実行でやり直す）";
  if (decision.status === AUDIT_STATUS.WARN) return "- 結果：公開を止める食い違いは無い（軽い警告だけ。公開は止めない）";
  return "- 結果：公開を止める食い違いは無い（問題なし）";
}

// GitHub の Summary（日本語）。result：{ items, decision, groups, toolErrors, seconds, today, loadedFiles }
export function renderSummary(result) {
  const { items = [], decision, groups = [], toolErrors = [], seconds = null, today = "", loadedFiles = null } = result;
  const blocks = items.filter((item) => item.gate === GATE.BLOCK);
  const warns = items.filter((item) => item.gate === GATE.WARN);
  const infos = items.filter((item) => item.gate === GATE.INFO);
  const lines = ["### 公開前のデータ点検", ""];
  lines.push(headlineOf(decision, blocks.length));
  lines.push(`- ${AUDIT_LEGEND}`);
  lines.push(`- 件数：重大な食い違い（止める）${decision.counts.block}件・軽い警告（知らせるだけ）${decision.counts.warn}件・参考 ${decision.counts.info}件・点検できていない部分 ${toolErrors.length}件${seconds != null ? `（${seconds.toFixed(1)} 秒）` : ""}`);
  lines.push(`- 見たもの：git の中のデータ（js/data${loadedFiles ? ` ${loadedFiles}ファイル` : ""}・data/ の JSON）だけ。外のサイトへは行かない・何も書き換えない。今日＝${today}（日本時間）`);
  if (groups.length > 0) lines.push(`- 点検：${groups.map((group) => `${group.label} ${group.findings.length}件`).join("／")}`);
  if (toolErrors.length > 0) {
    lines.push("", `#### 点検できていない部分（道具の失敗・${toolErrors.length}件。データの食い違いではない）`);
    toolErrors.forEach((entry) => lines.push(`- ${entry.label}：${clip(entry.message, 300)}`));
    lines.push(
      "",
      decision.overridden
        ? "この部分は点検していないが、audit_override の印で、この1回は止めずに公開する。"
        : `この部分は点検していないので、この回は公開しない（サイトは前のまま）。定期の実行で自動でやり直す。続くときは：${AREA_GUIDE.tool.fix}。`
    );
  }
  if (blocks.length > 0) {
    lines.push("", `#### 重大なデータの食い違い（公開を止める理由・${blocks.length}件）`);
    blocks.slice(0, SUMMARY_LIMITS.block).forEach((item, index) => lines.push(...blockLines(item, index)));
    if (blocks.length > SUMMARY_LIMITS.block) lines.push(`- ほか ${blocks.length - SUMMARY_LIMITS.block}件（全部は実行の一時フォルダの result.json・手元で同じコマンド）`);
    lines.push("", `直したら：${LOCAL_CHECK}。直すまで、定期の更新も公開されない（サイトは前のまま）。`);
  }
  if (warns.length > 0) {
    lines.push("", `#### 軽い警告：知らせるだけ（公開は止めない・${warns.length}件）`);
    warns.slice(0, SUMMARY_LIMITS.warn).forEach((item) => lines.push(`- [${guideOf(item.area).label}] ${clip(where(item), 120)}：${clip(item.message)}`));
    if (warns.length > SUMMARY_LIMITS.warn) lines.push(`- ほか ${warns.length - SUMMARY_LIMITS.warn}件`);
  }
  if (infos.length > 0) {
    lines.push("", `<details><summary>参考（${infos.length}件）</summary>`, "");
    infos.slice(0, SUMMARY_LIMITS.info).forEach((item) => lines.push(`- [${guideOf(item.area).label}] ${clip(where(item), 120)}：${clip(item.message)}`));
    if (infos.length > SUMMARY_LIMITS.info) lines.push(`- ほか ${infos.length - SUMMARY_LIMITS.info}件`);
    lines.push("", "</details>");
  }
  return `${lines.join("\n")}\n`;
}

// Issue「公開前のデータ点検：公開を止めました」の本文（止める理由があるときだけ作る）
export function renderIssueBody(result, { runUrl = "" } = {}) {
  const { items = [], decision } = result;
  const blocks = items.filter((item) => item.gate === GATE.BLOCK);
  const lines = [
    "## 公開前のデータ点検：公開を止めました",
    "",
    decision.overridden
      ? "公開を止める重大な食い違いが見つかりましたが、手動の実行の印（audit_override）で、この1回は止めずに公開しました。食い違いは残っています。"
      : "公開の前に git の中のデータを点検し、アプリが壊れるか、はっきり間違った情報を出す食い違いが見つかったので、**公開しませんでした（サイトは前のまま）**。直すまで、定期の更新も公開されません。",
    "",
    `この知らせは「重大なデータの食い違い（block）」です（軽い警告は Summary だけ。点検の道具の失敗は別の Issue「${AUDIT_TOOL_ISSUE_TITLE}」）。`,
    ...(decision.completed ? [] : ["この回は点検できていない部分もあります（道具の失敗。別の Issue に書きます）。"]),
    "",
    ...(decision.overridden ? [] : ["止めている間は、毎日の更新（YouTube のデータ・最新情報・カレンダー）も公開されません。YouTube のデータには期限があるので、何日も止めたままにしないでください。", ""]),
    `### 止めた理由（${blocks.length}件）`,
  ];
  blocks.slice(0, SUMMARY_LIMITS.block).forEach((item, index) => lines.push(...blockLines(item, index)));
  if (blocks.length > SUMMARY_LIMITS.block) lines.push(`- ほか ${blocks.length - SUMMARY_LIMITS.block}件（手元で同じコマンドを動かすと全部出る）`);
  lines.push(
    "",
    "### すること",
    "1. 上の「どこ」のファイルを、「直し方」のとおりに直す（点検はデータを書き換えない・消さない。直すのは人）。",
    `2. ${LOCAL_CHECK}。`,
    "3. 本当の例外（公式で確かめた特別な事情）なら、tools/data-check/checks.mjs の KNOWN_EXCEPTIONS に理由と出典を書いて足す（数字を合わせるために足さない）。",
    "4. 点検のまちがいで急いで公開したいときは、Actions の「Deploy to GitHub Pages」を手動で動かし、「公開前のデータ点検で止めずに公開する」に印を付ける（その1回だけ効く）。",
    "",
    "止める理由が無くなった実行で、この Issue は「回復しました」と書いて自動で閉じます。",
  );
  if (runUrl) lines.push("", `実行の記録：${runUrl}`);
  lines.push("", `<!-- ${auditKey(items, decision)} -->`);
  return `${lines.join("\n")}\n`;
}

// Issue「公開前のデータ点検：点検できなかったので公開を止めました」の本文（点検できていない部分があるときだけ作る）。
// ワークフローの知らせの手順には、スクリプトそのものが落ちて、この本文が無いとき用の短い本文（印 tool-crash）もある
export function renderToolIssueBody(toolErrors, { runUrl = "", overridden = false } = {}) {
  const lines = [
    `## ${AUDIT_TOOL_ISSUE_TITLE}`,
    "",
    "公開前のデータ点検の道具が最後まで動かず、**点検できていない部分**があります。",
    overridden
      ? "手動の実行の印（audit_override）で、この1回は点検できていないまま公開しました（点検していない版が公開されています）。"
      : "点検していない版を出さないため、**この回は公開しませんでした（サイトは前のまま）**。",
    "",
    "- これは「重大なデータの食い違い」ではなく、点検の道具の失敗です（食い違いが見つかったときは別の Issue「公開前のデータ点検：公開を止めました」）。",
    "- 一時的なこと（実行の混み・時間切れ）が多いので、定期の実行（1日2回と外からの合図）で自動でやり直します。点検が最後まで動けば公開され、この Issue は「回復しました」と書いて自動で閉じます。",
    "",
  ];
  if ((toolErrors ?? []).length > 0) {
    lines.push("### 点検できていない部分");
    toolErrors.forEach((entry) => lines.push(`- ${entry.label}：${clip(entry.message, 300)}`));
  } else {
    lines.push("点検のスクリプトそのものが途中で終わりました（実行の記録のログを見てください）。");
  }
  lines.push(
    "",
    "### すること",
    `- 次の実行でも同じ知らせが続くとき：${AREA_GUIDE.tool.fix}。道具を直してもらう（tools/data-check・scripts/checks）。`,
    "- 急いで公開するとき（本人の判断）：Actions の「Deploy to GitHub Pages」を手動で動かし、「公開前のデータ点検で止めずに公開する」（audit_override）に印を付ける。その1回だけ、点検していない版が公開されます。",
    "- 公開しない日が続くと、毎日の更新（YouTube のデータ・最新情報・カレンダー）も公開されません。公開中の YouTube のデータが取得から27日以上になったときだけは、YouTube の決まり（取得から30日を超えて残さない）を守るため、点検できていなくても YouTube のデータを外した版を公開します（YouTube の Issue でも知らせます）。"
  );
  if (runUrl) lines.push("", `実行の記録：${runUrl}`);
  lines.push("", `<!-- ${toolKey(toolErrors, { overridden })} -->`);
  return `${lines.join("\n")}\n`;
}
