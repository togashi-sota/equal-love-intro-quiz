// 【2026-12-23 v461 seichi10】聖地巡礼の自動更新と追加調査（本人の依頼【7】）のテスト
// 記録：C:\EqualLove-ai-lab\v461\seichi10\NOTES.md
// ・場所・登場の addedOn（アプリのデータに入った日）・addedIn（初めて公開された版）：git の本線の履歴から入れた。今回足したものだけが今日の日付
// ・最近追加した順（一覧の並びの選択肢）・最近の追加の控え（js/data/seichiRecentAdditions.js。データから作る）
// ・足した場所：東京ドーム公演の開催記念コラボの残りの施設（8か所）・東京ドームシティのコラボ・アクアシティお台場の上映会（予定）・
//   公式 YouTube と MV のロケ地（ファンの調査による推定 3か所）
// ・期間限定のコラボ・これからの会場・メンバーが行った場所を混ぜない
// ・確認待ちの候補の道具（scripts/candidates/seichiAutoCandidates.mjs）の改善：予定を過ぎた登場・見直しの控え・データの点検・読めない入力
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SEICHI_RECENT_ADDITIONS } from "../js/data/seichiRecentAdditions.js";
import { SEICHI_SEARCH_SPOTS } from "../js/data/seichiSearchSummary.js";
import { QA_SEICHI_TRAITS_TEXT } from "../js/data/qaSeichiTraits.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { validateSeichiData, formatSeichiDate, SEICHI_SECTIONS, appearanceInSection } from "../js/seichiSchema.js";
import { buildSeichiIndex, filterSeichiEntries, sanitizeSeichiFilters, latestAddedOnOf, latestAddedInOf, DEFAULT_SEICHI_FILTERS } from "../js/seichiModel.js";
import { describeScheduledTitle } from "../js/releaseStatus.js";
import {
  buildSeichiAutoCandidates,
  describeSeichiAutoCandidates,
  findPastScheduleCandidates,
  findWatchCandidates,
  findDataCandidates,
  findRecheckCandidates,
  linkSignalOf,
  recentAdditionsInfo,
  SEICHI_AUTO_CANDIDATES_SCHEMA,
  SEICHI_AUTO_KIND_LABELS,
} from "../scripts/candidates/seichiAutoCandidates.mjs";
import { assertEqual } from "./test-utils.js";

const spot = (id) => SEICHI_SPOTS.find((item) => item.spotId === id);
const app = (id) => SEICHI_APPEARANCES.find((item) => item.appearanceId === id);
const TODAY = "2026-12-23";

const COLLAB_IDS = [
  "mitsui-outlet-park-iruma", "mitsui-outlet-park-tama-minami-osawa", "mitsui-outlet-park-okazaki", "mitsui-outlet-park-shiga-ryuo",
  "mitsui-outlet-park-kurashiki", "stellar-town-omiya", "lovela-bandai", "tressa-yokohama",
];
// 【v463 seichi11】v461 で足した 13 か所のうち、みなとみらいグランドセントラルタワーは根拠を確かめ直して一覧から外した
//   （アプリのデータから外し、元の記録は tools/seichi/held-spots.json・名前は js/data/seichiHeldSpots.js。tests/seichiV463.test.js）。ここでは残りの 12 か所を確かめる
const HELD_IN_V463 = "minatomirai-grand-central-tower";
// 【v465 info12】v465 で足した場所（東京ドーム公演の開催記念コラボの最後の施設）
const V465_NEW_ID = "colorful-town-gifu";
// 【v470 係D】v470（2026-12-27）で足した場所 8 か所＋登場を足した今ある場所 16 か所＝最近追加した順の先頭 24 か所。
//   v461 の場所のうち、お台場のユナイテッド・シネマには v470 の登場（舞台挨拶）が付いた
const V470_FRONT = 24;
const V470_MOVED_V461_ID = "united-cinema-aquacity-odaiba";
// 【v471 data 係】v471（2026-12-28）で場所 1 か所と、今ある場所 3 か所（芝公園・東京ドームシティ・ボートレース浜名湖）への登場を足した。
//   先頭の 4 か所は 12/28。v461 の東京ドームシティ（12/23）は v471 の点灯式の登場で先頭の組へ移った
const V471_FRONT = 4;
const V471_MOVED_V461_ID = "tokyo-dome-city-collab";
// 【v473 data 係】v473（2027-01-01）で場所 1 か所（新国立劇場）を足した。最近追加した順の先頭はこの 1 か所で、ほかの組は 1 つ後ろへずれる
const V473_FRONT = 1;
const V473_NEW_ID = "new-national-theatre-tokyo";
const NEW_IDS = [...COLLAB_IDS, "tokyo-dome-city-collab", "united-cinema-aquacity-odaiba", "purikura-land-noa-harajuku", "tokyo-station-granroof"];
// 都道府県ごとのおおよその範囲（座標の打ち間違いを見つける）
const PREF_BOX = {
  埼玉県: [35.7, 36.3, 138.7, 139.95], 東京都: [35.5, 35.9, 139.0, 139.95], 愛知県: [34.5, 35.5, 136.6, 137.9], 滋賀県: [34.8, 35.7, 135.7, 136.5],
  岡山県: [34.3, 35.4, 133.2, 134.5], 新潟県: [36.7, 38.6, 137.6, 140.0], 神奈川県: [35.1, 35.7, 138.9, 139.8],
};

function runAddedDateTests() {
  console.log("--- v461 seichi10 追加の日（addedOn・addedIn）と最近追加した順 ---");
  assertEqual(validateSeichiData(SEICHI_SPOTS, SEICHI_APPEARANCES).errors, [], "聖地のデータ：検証のエラー 0（addedOn・addedIn の形を含む）");
  // 全部の場所・登場に日付と版がある（古いものは git の本線の履歴。日付の無いものを作らないために、足すときは apply-edits が止める）
  assertEqual(SEICHI_SPOTS.filter((item) => !item.addedOn || !item.addedIn).map((item) => item.spotId), [], "全部の場所に addedOn・addedIn がある");
  assertEqual(SEICHI_APPEARANCES.filter((item) => !item.addedOn || !item.addedIn).map((item) => item.appearanceId), [], "全部の登場に addedOn・addedIn がある");
  // 聖地巡礼が入った日（2026-12-03・v428）より前の日付は無い・今日より後の日付も無い（捏造の見張り）
  const dates = [...SEICHI_SPOTS, ...SEICHI_APPEARANCES].map((item) => item.addedOn);
  // 【v465 info12】v465 で 2026-12-25 の場所（カラフルタウン岐阜）を足したので、上の端はこのテストの固定日（12-23）ではなく本当の今日（日本時間）で見る
  const realToday = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  assertEqual([dates.every((date) => date >= "2026-12-03"), dates.every((date) => date <= realToday)], [true, true], "addedOn は 2026-12-03〜今日の間");
  // 今日の日付は今回（v461）と前の回（v460：同じ日に統合）のものだけ。古い場所に今日の日付を入れていない
  const todays = SEICHI_SPOTS.filter((item) => item.addedOn === TODAY);
  assertEqual(todays.every((item) => ["v460", "v461"].includes(item.addedIn)), true, "今日の日付の場所は v460・v461 で足したものだけ");
  assertEqual(SEICHI_SPOTS.filter((item) => item.addedIn === "v461").map((item) => item.spotId).sort(), [...NEW_IDS].sort(), "v461 の場所は今回足した 13 か所だけ（v463 で1か所を外して 12）");
  assertEqual([spot("mt-moiwa")?.addedOn, spot("mt-moiwa")?.addedIn], ["2026-12-03", "v428"], "最初からある場所（藻岩山）は 2026-12-03・v428（git の最初の版）");
  assertEqual([spot("lalaport-fukuoka")?.addedOn, spot("lalaport-fukuoka")?.addedIn], ["2026-12-23", "v460"], "v460 で足した場所（ららぽーと福岡）は 2026-12-23・v460");
  assertEqual([spot("kawagoe-hikawa-shrine")?.addedIn, app("nhk-hall--kouhaku-77-2026")?.addedIn], ["v450", "v460"], "v451 seichi2 の川越氷川神社は v450 で公開・紅白の登場は v460");
  // 検証：片方だけ・形の違いはエラー
  const base = { ...spot("mt-moiwa") };
  const errorsOf = (patch) => validateSeichiData([{ ...base, ...patch }], []).errors.filter((text) => /added/.test(text)).length;
  assertEqual([errorsOf({}), errorsOf({ addedIn: undefined }), errorsOf({ addedOn: "2026/12/23" }), errorsOf({ addedIn: "460" }), errorsOf({ addedOn: undefined, addedIn: undefined })], [0, 1, 1, 1, 0], "検証：addedOn・addedIn は組で・日付と版の形");

  // 最近追加した順
  const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, lives: LIVE_EVENTS });
  const added = filterSeichiEntries(index, { ...DEFAULT_SEICHI_FILTERS, sort: "added" });
  assertEqual(added.length, filterSeichiEntries(index, DEFAULT_SEICHI_FILTERS).length, "最近追加した順：数は北からと同じ（並びだけが変わる）");
  // 【v465 info12】いちばん先頭は v465（2026-12-25）で足したカラフルタウン岐阜。その次から v461 の日（12-23）の場所
  // 【v470 係D】v470（2026-12-27）で場所 8 か所と、今ある場所 16 か所への登場を足したので、先頭の 24 か所は 12/27。
  //   v465 のカラフルタウン岐阜（12/25）はその次（25 番目）。12/23 の場所は 31→30（お台場のユナイテッド・シネマに v470 の登場が付いて先頭へ）。数だけを直した
  // 【v471 data 係】いちばん先頭は v471 の 4 か所（12/28）。v470 の 24 か所・v465・12/23 の組は、その後ろへ 4 つずれる。12/23 の組は 30→29（東京ドームシティが先頭へ）
  // 【v473 data 係】いちばん先頭は v473 の 1 か所（2027-01-01）。v471 からあとの組は 1 つ後ろへずれる（OFFSET）
  assertEqual([added[0]?.id, added[0]?.latestAddedOn], [V473_NEW_ID, "2027-01-01"], "最近追加した順：先頭は v473 の新国立劇場（2027-01-01）");
  const OFFSET = V473_FRONT;
  assertEqual(added.slice(OFFSET, OFFSET + V471_FRONT).every((entry) => entry.latestAddedOn === "2026-12-28"), true, "最近追加した順：その次は v471 の 4 か所（12/28）");
  assertEqual([added.slice(OFFSET + V471_FRONT, OFFSET + V471_FRONT + V470_FRONT).every((entry) => entry.latestAddedOn === "2026-12-27"), added[OFFSET + V471_FRONT + V470_FRONT]?.id, added[OFFSET + V471_FRONT + V470_FRONT]?.latestAddedOn], [true, V465_NEW_ID, "2026-12-25"], "最近追加した順：その次は v470 の 24 か所（12/27）、その次が v465 で足した場所（12/25）");
  assertEqual(added.slice(OFFSET + V471_FRONT + V470_FRONT + 1, OFFSET + V471_FRONT + V470_FRONT + 30).every((entry) => entry.latestAddedOn === TODAY), true, "最近追加した順：その次に今日（12/23）足した場所・登場のある場所（v463 で1か所を外して 31、v470・v471 で1か所ずつ先頭へ移って 29）");
  assertEqual(added.every((entry, i) => i === 0 || String(added[i - 1].latestAddedOn) >= String(entry.latestAddedOn)), true, "最近追加した順：日付の新しい順");
  // 同じ日（12/23）は新しい版（v461）が先：先頭の 13 か所は今回足した場所
  // 【v470 係D】お台場のユナイテッド・シネマ（v461 の場所）は v470 の登場で先頭の組へ移ったので、12/23 の組の先頭は残りの 11 か所
  const V461_STILL_AT_TODAY = NEW_IDS.filter((id) => id !== V470_MOVED_V461_ID && id !== V471_MOVED_V461_ID);
  assertEqual(added.slice(OFFSET + V471_FRONT + V470_FRONT + 1, OFFSET + V471_FRONT + V470_FRONT + 1 + V461_STILL_AT_TODAY.length).map((entry) => entry.id).sort(), [...V461_STILL_AT_TODAY].sort(), "最近追加した順：同じ日は新しい版（v461）の場所が先（v470 の組と v465 の1か所の次）");
  assertEqual(added.slice(OFFSET + V471_FRONT, OFFSET + V471_FRONT + V470_FRONT).some((entry) => entry.id === V470_MOVED_V461_ID), true, "最近追加した順：v470 の登場が付いた v461 の場所は v470 の組に入る");
  assertEqual(added.slice(OFFSET, OFFSET + V471_FRONT).some((entry) => entry.id === V471_MOVED_V461_ID), true, "最近追加した順：v471 の登場が付いた v461 の場所は先頭の組に入る");
  // 既存の場所に新しい登場を足したときも先頭に来る（紅白の NHKホールは場所は古いが登場は v460）
  assertEqual(index.byId.get("nhk-hall")?.latestAddedOn, TODAY, "NHKホール：場所は前からあるが、紅白の登場を足した日で並ぶ");
  assertEqual([latestAddedOnOf({ addedOn: "2026-12-05" }, [{ addedOn: "2026-12-15" }, {}]), latestAddedOnOf({}, [])], ["2026-12-15", null], "latestAddedOnOf：新しい方・無ければ null（日付を作らない）");
  assertEqual([latestAddedInOf({ addedIn: "v449" }, [{ addedIn: "v461" }]), latestAddedInOf({}, [])], [461, 0], "latestAddedInOf：新しい版の番号・無ければ 0");
  assertEqual([sanitizeSeichiFilters({ sort: "added" }).sort, sanitizeSeichiFilters({ sort: "near" }).sort], ["added", "north"], "保存された並び：最近追加した順は戻す・近い順は戻さない（今まで通り）");

  // 最近の追加の控え：データと同じ（作り直し忘れの見張り）・新しい版が先頭・placeTypes
  // 【v465 info12】v465 の追加（カラフルタウン岐阜）が先頭に入り、4 回分から v449 が外れた
  // 【v470 係D】v470 の追加が先頭に入り、4 回分から v450 が外れた。v465 の中身の確かめは 2 番目の組で続ける
  // 【v471 data 係】v471 の追加が先頭に入り、4 回分から v460 が外れた。v465 の中身の確かめは 3 番目の組で続ける
  // 【v473 data 係】v473 の追加が先頭に入り、4 回分から v461 が外れた。v465 の中身の確かめは 4 番目の組で続ける
  assertEqual(SEICHI_RECENT_ADDITIONS.map((group) => group.version), ["v473", "v471", "v470", "v465"], "控え：新しい版から 4 回分");
  assertEqual([SEICHI_RECENT_ADDITIONS[0].spotIds, SEICHI_RECENT_ADDITIONS[0].placeTypes[V473_NEW_ID]], [[V473_NEW_ID], "other"], "控え：v473 は新国立劇場 1 か所（テレビの会場は other。コラボ・予定ではない）");
  assertEqual([SEICHI_RECENT_ADDITIONS[3].spotIds, SEICHI_RECENT_ADDITIONS[3].placeTypes[V465_NEW_ID]], [[V465_NEW_ID], "collab"], "控え：v465 はカラフルタウン岐阜 1 か所（コラボ）");
  SEICHI_RECENT_ADDITIONS.forEach((group) => {
    const spots = SEICHI_SPOTS.filter((item) => item.addedIn === group.version).map((item) => item.spotId);
    assertEqual(group.spotIds, spots, `控え ${group.version}：新しい場所がデータと同じ`);
    const onExisting = SEICHI_APPEARANCES.filter((item) => item.addedIn === group.version && !spots.includes(item.spotId)).map((item) => [item.appearanceId, item.spotId, item.title]);
    assertEqual(group.appearances.map((item) => [item.id, item.spotId, item.title]), onExisting, `控え ${group.version}：すでにある場所に足した登場がデータと同じ`);
  });
  // 【v473 data 係】v461 も 4 回分から外れたので、v461 の控えの決まりは同じ決まりをデータで確かめる（v460 の紅白と同じやり方）
  //   コラボの施設は collab の登場を持つ（メンバーが訪れた場所と混ぜない）・お台場の上映会は足した日より後の催し（upcoming）・原宿は YouTube のロケ（other）
  assertEqual([...COLLAB_IDS, "tokyo-dome-city-collab"].every((id) => SEICHI_APPEARANCES.some((row) => row.spotId === id && row.kind === "collab" && row.addedIn === "v461")), true, "控え（v461 の決まり）：コラボの施設は v461 のコラボの登場を持つ");
  const odaibaV461 = app("united-cinema-aquacity-odaiba--gacha-anime-2027");
  assertEqual([odaibaV461?.addedIn, odaibaV461?.kind, odaibaV461?.date > odaibaV461?.addedOn, SEICHI_APPEARANCES.filter((row) => row.spotId === "purikura-land-noa-harajuku").map((row) => row.kind)], ["v461", "event", true, ["youtube"]], "控え（v461 の決まり）：これからの上映会は upcoming・YouTube のロケは other に当たる");
  // 【v471 data 係】v460 は 4 回分から外れたので、控えの決まりを v460 の紅白の登場で直接確かめる（足した日 12/23 より後の 12/31 は upcoming）
  //   （placeTypeOf は Node の道具 tools/seichi/build-recent-additions.mjs の中なので、同じ決まり「開催の日が足した日より後」をデータで確かめる）
  const kouhaku = app("nhk-hall--kouhaku-77-2026");
  assertEqual([kouhaku?.addedIn, kouhaku?.date > kouhaku?.addedOn], ["v460", true], "控え：v460 の紅白（12/31・足した日より後）は upcoming の決まりに当たる");
}

function runDataTests() {
  console.log("--- v461 seichi10 足した場所・直した登場 ---");
  NEW_IDS.forEach((id) => assertEqual(Boolean(spot(id)), true, `場所 ${id} がある`));
  // 座標が都道府県の範囲に入る
  NEW_IDS.forEach((id) => {
    const item = spot(id);
    const box = PREF_BOX[item.prefecture];
    assertEqual(Boolean(box) && item.lat >= box[0] && item.lat <= box[1] && item.lng >= box[2] && item.lng <= box[3], true, `${id}：座標が${item.prefecture}の範囲の中`);
  });
  // コラボ：確認済み・featured（展示があることを確かめた）・期間（endDate）つき・メンバーの来場とは書かない
  [...COLLAB_IDS, "tokyo-dome-city-collab"].forEach((id) => {
    const item = spot(id);
    // 【v471 data 係】東京ドームシティには点灯式（event・大谷映美里と山本杏奈が登壇）が付いたので、コラボの登場（kind collab）だけで確かめる
    const collab = SEICHI_APPEARANCES.filter((row) => row.spotId === id && row.kind === "collab");
    assertEqual(
      [item.status, item.category, item.confirmScope, collab.length, collab[0]?.kind, Boolean(collab[0]?.endDate), collab[0]?.memberIds.length],
      ["confirmed", "collab-shop", "featured", 1, "collab", true, 0],
      `${id}：確認済みのコラボの場所（期間つき・メンバーの指定なし）`,
    );
    assertEqual([/来場は書かれていない/.test(item.evidence), item.cautions.some((text) => /来場はありません|期間中のメンバーの来場は公式に書かれていません/.test(text))], [true, true], `${id}：メンバーの来場は無いと書く（東京ドームシティはコラボの期間の話として）`);
    assertEqual(item.sources.some((source) => source.kind === "official" && /equal-love\.jp\/news\/detail\/(12569|12580)/.test(source.url)), true, `${id}：＝LOVE 公式のお知らせが情報源`);
    assertEqual(collab[0].sources.some((source) => source.kind === "facility"), true, `${id}：施設の公式ページ（施設名つきの内容）が情報源`);
  });
  // コラボは「コラボ・展示」の区分だけ（「本人SNS・訪問地」「ライブ・イベント」に入れない）
  const sectionsOf = (item) => SEICHI_SECTIONS.filter((section) => appearanceInSection(section, item)).map((section) => section.id);
  assertEqual([...COLLAB_IDS, "tokyo-dome-city-collab"].every((id) => JSON.stringify(sectionsOf(SEICHI_APPEARANCES.find((row) => row.spotId === id))) === '["collab"]'), true, "コラボの登場は「コラボ・展示」の区分だけ");
  // 期間中は「日程を過ぎました」と言わない・始まる前は予定・終わったあとも開催済みとは言わない（js/releaseStatus.js）
  const collab = app("mitsui-outlet-park-iruma--tokyo-dome-collab-2027");
  assertEqual(/予定/.test(formatSeichiDate(collab.date, { today: TODAY })), true, "コラボ：始まる前の日付に（予定）");
  const during = describeScheduledTitle("コラボ（開催予定）", { date: collab.date, endDate: collab.endDate }, "2027-01-15");
  const after = describeScheduledTitle("コラボ（開催予定）", { date: collab.date, endDate: collab.endDate }, "2027-01-21");
  assertEqual([during.badge?.className === "is-overdue", after.badge?.className, /開催済み/.test(JSON.stringify(after))], [false, "is-overdue", false], "コラボ：期間中（1/15）は日程を過ぎたと言わない・終わったあと（1/21）も開催済みとは言わない");
  // これからの会場：日付が先・予定・メンバーが行った場所（visited）とは書かない
  const odaiba = app("united-cinema-aquacity-odaiba--gacha-anime-2027");
  assertEqual([odaiba.date > TODAY, odaiba.kind, odaiba.memberIds, spot("united-cinema-aquacity-odaiba").confirmScope], [true, "event", ["noguchi-iori"], "held-at"], "アクアシティお台場：これからの上映会（野口衣織）・会場の確かさ");
  assertEqual(/予定/.test(formatSeichiDate(odaiba.date, { today: TODAY })), true, "アクアシティお台場：今日の時点で（予定）");
  assertEqual(NEW_IDS.every((id) => spot(id).confirmScope !== "visited"), true, "今回の場所に「メンバーが訪れた（visited）」は無い");
  // 推定の3か所：ファンのブログが根拠・注意書きに推定・登場は公式チャンネルの動画（【v463】グランドセントラルタワーは外したので2か所）
  [["purikura-land-noa-harajuku", "purikura-land-noa-harajuku--harajuku-loke-4-2020", "tKylvEzJIG0"], ["tokyo-station-granroof", "tokyo-station-granroof--shokori-sanpo-2026", "CEES6m9G268"]].forEach(([spotId, appearanceId, videoId]) => {
    const item = spot(spotId);
    const appearance = app(appearanceId);
    assertEqual(
      [item.status, item.confirmScope, item.sources[0].kind, item.cautions.some((text) => /推定/.test(text)), appearance.status, appearance.evidenceKind, appearance.url],
      ["fan-probable", "fan-estimate", "fan-blog", true, "fan-probable", "fan-research", `https://www.youtube.com/watch?v=${videoId}`],
      `${spotId}：ファンの調査による推定（注意書き・動画の URL）`,
    );
  });
  assertEqual([spot(HELD_IN_V463), SEICHI_MV_LEDGER.find((row) => row.songId === "koi-hajimemashita")?.locationResearch], [undefined, "not-found"], "恋、はじめました。：【v463】撮影地の候補は一覧から外した（データに無い・台帳は not-found）");
  // 直した登場：年だけだった3件に公開日と URL
  [["kamakura-komachi-dori--fr2-0113", "2023-05-06"], ["yakiniku-tetsu-ikebukuro--fr2-0132", "2023-08-16"], ["tokyo-torch-park--fr2-0117", "2026-05-01"]].forEach(([id, date]) => {
    const item = app(id);
    assertEqual([item.date, item.datePrecision, /^https:\/\/www\.youtube\.com\/watch\?v=/.test(item.url ?? ""), item.addedIn], [date, undefined, true, "v440"], `${id}：公開日（日まで）と動画の URL。追加の版は元のまま（v440）`);
  });
  // リンクの見直し：開けなくなった公式の URL を替えた・閉店の印は付けていない
  assertEqual(
    [spot("asakusa-tsurujiro").sources.some((s) => /tsurujirou-asakusa\.com/.test(s.url)), spot("asakusa-kinefuku").sources.some((s) => /kinefuku-asakusa\.com/.test(s.url)), spot("shunkoen-kamata").sources.some((s) => /owst\.jp/.test(s.url))],
    [false, false, false],
    "リンクの見直し：開けない3つの URL を替えた",
  );
  assertEqual(["asakusa-tsurujiro", "asakusa-kinefuku", "shunkoen-kamata", "karaoke-tetsujin-shinjuku-ooguard", "alpen-outdoors-flagship-kashiwa", "misari-boat-racing-park"].every((id) => spot(id).closed === null && !spot(id).facilityState && spot(id).lastChecked === TODAY), true, "リンクの見直し：6か所は閉店・移転の印なし・確かめた日を今日に");
  // 私的な場所を足していない（宿泊・自宅・行きつけの言葉が無い）
  assertEqual(NEW_IDS.filter((id) => /ホテル|旅館|宿泊|民宿|自宅|実家|行きつけ/.test(`${spot(id).name} ${spot(id).evidence}`)), [], "今回の場所に私的な場所の言葉が無い");
  // 検索・質問AI の表に入る
  const searchIds = new Set(SEICHI_SEARCH_SPOTS.map((row) => row[0]));
  assertEqual([NEW_IDS.every((id) => searchIds.has(id)), NEW_IDS.every((id) => QA_SEICHI_TRAITS_TEXT.includes(`${id}:`))], [true, true], "全体検索の索引・質問AI の特徴表に今回の 12 か所（v463 で外した1か所は入れない）");
  assertEqual([searchIds.has(HELD_IN_V463), QA_SEICHI_TRAITS_TEXT.includes(`${HELD_IN_V463}:`)], [false, false], "外した場所は全体検索・質問AI の表に無い");
}

function runToolTests() {
  console.log("--- v461 seichi10 確認待ちの候補の道具（候補だけ・データは変えない） ---");
  assertEqual(SEICHI_AUTO_CANDIDATES_SCHEMA, 2, "候補の形の版は 2（v461）");
  // 予定を過ぎた登場：括弧の中の「予定」だけ・予定を書く種類だけ・2日公演の終わりの日で
  const sample = [
    { appearanceId: "a--1", spotId: "a", kind: "live", title: "＝LOVE in TOKYO DOME「全ては＝LOVE」（開催予定）", date: "2027-01-19", liveId: "dome" },
    { appearanceId: "a--2", spotId: "a", kind: "youtube", title: "爆買い予定のみりにゃ", date: "2026-07-12" },
    { appearanceId: "a--3", spotId: "a", kind: "collab", title: "コラボ（開催予定）", date: "2027-01-08", endDate: "2027-01-20" },
    { appearanceId: "a--4", spotId: "a", kind: "tv", title: "番組（出演予定）", date: "2026", datePrecision: "year" },
  ];
  const past = (today) => findPastScheduleCandidates({ appearances: sample, spots: [{ spotId: "a", name: "A" }], liveEvents: [{ id: "dome", endDate: "2027-01-20" }], today }).map((row) => row.appearanceId);
  assertEqual([past("2027-01-20"), past("2027-01-21")], [[], ["a--1", "a--3"]], "予定を過ぎた登場：2日公演の2日目・コラボの終わりの日までは出さない・動画の題の「予定」・年だけの日付は見ない");
  // 実データ：今日はゼロ件（紅白・東京ドームはこれから）・1/21 には2件
  const realPast = (today) => findPastScheduleCandidates({ appearances: SEICHI_APPEARANCES, spots: SEICHI_SPOTS, liveEvents: LIVE_EVENTS, today }).map((row) => row.appearanceId).sort();
  // 【v473 data 係】紅白は放送が済んだので、題の「出場予定」を外した（見直しが済んだ）。1/21 に残るのは東京ドームだけ
  assertEqual([realPast(TODAY), realPast("2027-01-21")], [[], ["tokyo-dome--tokyo-dome-2027"]], "予定を過ぎた登場（実データ）：今日 0件・1/21 に東京ドーム（紅白は v473 で見直し済み）");
  // 見直しの控え：from の日から・id は seichi-watch-
  const watch = { items: [{ id: "seichi-watch-x", title: "X", from: "2026-12-25", url: "https://example.jp/" }, { id: "bad", from: "2026-01-01" }] };
  assertEqual([findWatchCandidates({ watch, today: "2026-12-24" }).length, findWatchCandidates({ watch, today: "2026-12-25" }).map((row) => row.id)], [0, ["seichi-watch-x"]], "見直しの控え：日付を過ぎたものだけ・決まった id だけ");
  // データの点検：追加日の無い場所があれば1件
  assertEqual([findDataCandidates({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES }).length, findDataCandidates({ spots: [{ spotId: "x" }], appearances: [] }).length], [0, 1], "データの点検：今のデータは 0件・書き忘れがあれば1件");
  // 閉館の印のある場所は 90 日を過ぎてから（毎日 14 件並ばない）
  const closedSpot = { spotId: "c", name: "C", closed: "closed", lastChecked: "2026-12-03", sources: [] };
  assertEqual([findRecheckCandidates({ spots: [closedSpot], today: TODAY }).length, findRecheckCandidates({ spots: [closedSpot], today: "2027-03-10" }).length], [0, 1], "見直し：閉館の印は確かめてから 90 日を過ぎたら");
  assertEqual([linkSignalOf(404), linkSignalOf(410), linkSignalOf("ENOTFOUND"), linkSignalOf(403), linkSignalOf("通信エラー")], ["strong", "strong", "strong", "weak", "weak"], "リンクの見直し：ページが無い・ドメインが無いは強い印、拒否・通信エラーは弱い印");
  // 【v465 info12】いちばん新しい版は v465（カラフルタウン岐阜の場所 1・登場 1）。v461 の数（場所 12・登場 12）は下で版を決めて確かめる
  // 【v470 係D】いちばん新しい版は v470（場所 8・登場 26）。v465・v461 の数は、その版より新しいものを除いて確かめる（数と版だけを直した）
  // 【v471 data 係】いちばん新しい版は v471（場所 1・登場 5）。v470 の数はその版を除いて確かめる
  // 【v473 data 係】いちばん新しい版は v473（場所 1・登場 2）。v471 の数はその版を除いて確かめる
  assertEqual(recentAdditionsInfo({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES }), { version: "v473", addedOn: "2027-01-01", spots: 1, appearances: 2 }, "最近の追加の数：いちばん新しい v473 の場所 1・登場 2");
  const upToV471 = (item) => item.addedIn !== "v473";
  assertEqual(recentAdditionsInfo({ spots: SEICHI_SPOTS.filter(upToV471), appearances: SEICHI_APPEARANCES.filter(upToV471) }), { version: "v471", addedOn: "2026-12-28", spots: 1, appearances: 5 }, "最近の追加の数：v471 の場所 1・登場 5");
  const upToV470 = (item) => !["v471", "v473"].includes(item.addedIn);
  assertEqual(recentAdditionsInfo({ spots: SEICHI_SPOTS.filter(upToV470), appearances: SEICHI_APPEARANCES.filter(upToV470) }), { version: "v470", addedOn: "2026-12-27", spots: 8, appearances: 26 }, "最近の追加の数：v470 の場所 8・登場 26");
  const upToV465 = (item) => !["v470", "v471", "v473"].includes(item.addedIn);
  assertEqual(recentAdditionsInfo({ spots: SEICHI_SPOTS.filter(upToV465), appearances: SEICHI_APPEARANCES.filter(upToV465) }), { version: "v465", addedOn: "2026-12-25", spots: 1, appearances: 1 }, "最近の追加の数：v465 の場所 1・登場 1");
  const onlyV461 = (item) => !["v465", "v470", "v471", "v473"].includes(item.addedIn);
  assertEqual(recentAdditionsInfo({ spots: SEICHI_SPOTS.filter(onlyV461), appearances: SEICHI_APPEARANCES.filter(onlyV461) }), { version: "v461", addedOn: TODAY, spots: 12, appearances: 12 }, "最近の追加の数：v461 の場所 12・登場 12（v463 で1か所を外した）");
  // まとめ：読めなかった入力を「0件」と取り違えない・種類ごとの件数の上限
  const result = buildSeichiAutoCandidates({ newsData: null, calendarData: null, youtubeData: null, fixed: { spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, liveEvents: LIVE_EVENTS }, watch, today: "2026-12-25", missingInputs: ["SCHEDULE（ファイルが無い）"] });
  const text = describeSeichiAutoCandidates(result, { maxPerKind: 1 });
  assertEqual([result.schema, result.inputs.missing, result.candidates.every((row) => row.review === "pending"), /読めなかった入力.*SCHEDULE/.test(text), /最近の追加（データ）：v473/.test(text)], [2, ["SCHEDULE（ファイルが無い）"], true, true, true], "まとめ：形の版 2・読めない入力の行・最近の追加の行・候補はみな未確認");
  assertEqual(Object.values(SEICHI_AUTO_KIND_LABELS).every((label) => text.includes(label)), true, "まとめ：新しい種類（予定を過ぎた・控え・点検）の見出しもある");
}

export async function runSeichiV461Tests() {
  runAddedDateTests();
  runDataTests();
  runToolTests();
}
