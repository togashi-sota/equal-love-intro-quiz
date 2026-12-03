// 楽曲・CD 図鑑の自動更新（第1段）のテスト（2026-12-04新設）
// 本物の公式ページでは試さず、自分で作った最小の HTML の見本で確かめる
import { parseDiscographyListHtml, buildReleaseCandidates, buildOfficialNewsData, knownDiscographyIdsFrom, knownReleaseTitlesFrom, releaseTitleKey } from "../js/officialNewsCore.js";
import { buildAutoReleaseSection, getAutoReleaseWorks, AUTO_RELEASE_BADGE } from "../js/autoReleaseSection.js";
import { OFFICIAL_NEWS_STATE } from "../js/officialNewsData.js";
import * as cdBonus from "../js/data/cdBonus.js";
import * as discographyData from "../js/data/discography.js";
import * as upcomingReleaseData from "../js/data/upcomingRelease.js";
import { SONGS } from "../js/data/songs.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

// 公式の DISCOGRAPHY 一覧の形をまねた最小の見本（作品名・種類・発売日だけ）
function sampleHtml(entries) {
  return `<ul>${entries
    .map(([id, kind, date, title]) => `<li><a href="https://equal-love.jp/discography/detail/${id}/"><p class="date"><span class="cat1">${kind}</span>${date}</p><p class="tit">${title}</p></a></li>`)
    .join("")}</ul>`;
}

export async function runAutoReleaseTests() {
  const knownIds = knownDiscographyIdsFrom({ cdBonus, discography: discographyData, upcoming: upcomingReleaseData });
  const knownTitles = knownReleaseTitlesFrom({ songs: SONGS, upcomingRelease: upcomingReleaseData.UPCOMING_RELEASE });
  const registeredId = [...knownIds][0];
  const songTitle = SONGS[0].title;
  assertEqual(knownIds.size > 0 && knownTitles.has(releaseTitleKey(songTitle)), true, "CD 自動：登録済みの作品（CD・特典映像図鑑の URL）と曲名を集める");

  // 新作の検出・登録済みとの重複を外す
  const parsed = parseDiscographyListHtml(sampleHtml([
    [99901, "SINGLE", "2027.02.11", "99thシングル「まだ無い新曲」"],
    [registeredId, "SINGLE", "2020.01.01", "登録済みの作品"],
    [99902, "SINGLE", "2027.03.01", `「${songTitle}」`],
    [99903, "ALBUM", "", "4thアルバム（タイトル未定）"],
  ]));
  assertEqual(parsed.items.length, 4, "CD 自動：見本の HTML から作品名・種類・発売日を読む");
  const now = new Date("2026-12-04T00:00:00Z");
  const candidates = buildReleaseCandidates({ discographyItems: parsed.items, knownIds, knownTitles, now });
  assertEqual(candidates.map((candidate) => candidate.sourceId), [99901, 99903], "CD 自動：アプリに無い作品だけ（登録済みの URL・songs.js にある曲名の作品は外す）");
  assertEqual(candidates.map((candidate) => [candidate.review, candidate.details, candidate.releaseOn]), [["auto", "詳細未発表", "2027-02-11"], ["auto", "詳細未発表", null]], "CD 自動：確認状態は auto・詳細は「詳細未発表」・発売日は公式に書かれているときだけ");
  assertEqual(candidates.some((candidate) => "songId" in candidate || "tracks" in candidate || "image" in candidate || "audio" in candidate), false, "CD 自動：曲名・songId を推測で作らない。画像・音源は持たない");

  // 前を守る：失敗・形の変化（読めない＝null）・急減
  const previousCandidate = { ...candidates[0], firstSeenAt: "2026-12-01T00:00:00.000Z" };
  const previous = { fetchedAt: "2026-12-03T00:00:00.000Z", items: [], candidates: [previousCandidate], lastAttempt: { discographyCount: 20 } };
  const failed = buildOfficialNewsData({ fetchedRaw: [], previous, discographyItems: null, discographyError: "作品が1件も読めない（形が変わった可能性）", now });
  assertEqual([failed.data.candidates.map((candidate) => candidate.sourceId), failed.data.lastAttempt.discographyCount], [[99901], 20], "CD 自動：取得の失敗・形の変化では前の候補を守る");
  const dropped = buildOfficialNewsData({ fetchedRaw: [], previous, discographyItems: parsed.items.slice(0, 3), knownDiscographyIds: knownIds, knownDiscographyTitles: knownTitles, now });
  assertEqual([dropped.data.candidates.map((candidate) => candidate.sourceId), Boolean(dropped.report.discographyGuard), dropped.data.lastAttempt.discographyCount], [[99901], true, 20], "CD 自動：作品数の急減（20→3件）では前の候補を守り、知らせる");
  const many = Array.from({ length: 18 }, (_, index) => ({ sourceId: 99800 + index, title: `作品${index}`, kind: "SINGLE", releaseOn: null, url: `https://equal-love.jp/discography/detail/${99800 + index}/` }));
  const normal = buildOfficialNewsData({ fetchedRaw: [], previous, discographyItems: many, now });
  assertEqual([normal.data.candidates.length, normal.report.discographyGuard, normal.data.lastAttempt.discographyCount], [18, null, 18], "CD 自動：ふつうの件数なら新しい一覧で作る");

  // 手順：DISCOGRAPHY は1ページだけ・間を空ける・時間切れ付き・固定データに書かない
  const script = await fetchText("./scripts/news/refresh-news.mjs");
  assertEqual((script.match(/equal-love\.jp\/discography\//g) ?? []).length, 1, "CD 自動：DISCOGRAPHY は一覧の1ページだけ読む");
  assertEqual(script.includes("AbortSignal.timeout(TIMEOUT_MS)") && script.includes("const WAIT_MS = 3000;"), true, "CD 自動：時間切れ付き・3秒ずつ間を空ける");
  assertEqual(/writeFile\([^)]*js\/data/.test(script), false, "CD 自動：人が確かめた固定データ（js/data）は書き換えない");

  // 画面：確かめ済みと見分けがつく・古い／無いときは出さない
  const snapshot = (state) => ({ state, fetchedAt: "2026-12-04T01:00:00.000Z", candidates: candidates.map((candidate) => ({ ...candidate })), items: [] });
  const section = buildAutoReleaseSection(snapshot(OFFICIAL_NEWS_STATE.READY));
  const text = section?.textContent ?? "";
  assertEqual([section?.querySelectorAll(".auto-release-card").length, text.includes(AUTO_RELEASE_BADGE), text.includes("音源が使えることは別"), text.includes("公式サイトから自動取得：2026年12月4日"), text.includes("発売日：詳細未発表")], [2, true, true, true, true], "CD 自動：札「公式サイトで発表（詳細未発表）」・音源とは別の一言・取得日・発売日未発表");
  assertEqual([OFFICIAL_NEWS_STATE.STALE, OFFICIAL_NEWS_STATE.INVALID, OFFICIAL_NEWS_STATE.IDLE].map((state) => buildAutoReleaseSection(snapshot(state))), [null, null, null], "CD 自動：データが古い・正しくない・まだ無いときは出さない");
  assertEqual(buildAutoReleaseSection({ ...snapshot(OFFICIAL_NEWS_STATE.READY), candidates: [] }), null, "CD 自動：候補が無ければ欄ごと出さない");
  assertEqual(getAutoReleaseWorks({ ...snapshot(OFFICIAL_NEWS_STATE.READY), candidates: [{ ...candidates[0], review: "verified" }] }).length, 0, "CD 自動：確認状態が auto のものだけ出す");
  // 2026-12-04 公開中のデータの候補は、ライブ映像（DVD/BD）の Type-A〜C の3件だった。楽曲・CD の図鑑には出さない
  assertEqual(getAutoReleaseWorks({ ...snapshot(OFFICIAL_NEWS_STATE.READY), candidates: [{ ...candidates[0], workKind: "DVD/BD" }, { ...candidates[1], workKind: "SINGLE" }] }).map((work) => work.workKind), ["SINGLE"], "CD 自動：ライブ映像（DVD/BD）は CD 図鑑には出さない");
  const sw = await fetchText("./sw.js");
  assertEqual(sw.includes('"./js/autoReleaseSection.js"'), true, "CD 自動：Service Worker に入れる");
}
