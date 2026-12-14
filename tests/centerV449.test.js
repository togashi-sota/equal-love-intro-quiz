// 【2026-12-14 v449 center2 新設】センター情報の［推定］・札とセンター名の漏れ・個人ページのセンター曲を1か所に・本人の数え方との違い・「参加ユニット曲数」のテスト。
// 本人の指示（C:\EqualLove-ai-lab\v449\REQUEST_2026-12-14_final.md の 2）：
//   ・推定のセンターには小さく［推定］（収録曲一覧・歴代センター・個人ページ・質問AI・CD 図鑑。共通の関数 centerEstimateMark / createCenterEstimateBadge から）
//   ・単独センターの曲に［単独センター］と「センター：〇〇」、W・複数センターは全員の名前（全メンバー分を機械的に）
//   ・個人ページのセンター曲は重複させず1か所に
// 推定の曲の一覧（2026-12-14）：スタート！・ようこそ！イコラブ沼・「部活中に目が合うなって思ってたんだ」・今、この船に乗れ！・アイカツハッピーエンド（どれも髙松瞳。ファン資料のみ／相手が未確認）
import { SONGS } from "../js/data/songs.js";
import { MEMBERS, MEMBER_STATUS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { MEMBER_ACTIVITIES } from "../js/data/memberActivities.js";
import { DISCOGRAPHY } from "../js/data/discography.js";
import {
  summarizeMemberCenters,
  centerShape,
  centerEstimateMark,
  centerSongTags,
  centerNamesLine,
  createCenterEstimateBadge,
  memberCenterCountingNote,
  CENTER_SHAPE_LABELS,
} from "../js/centerChart.js";
import { CENTER_SELF_COUNT_NOTES } from "../js/data/centerSources.js";
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { attachAnswerDisplay } from "../js/qaAnswerDisplay.js";
import { initMembersScreen, openMemberDetail, MEMBER_CENTER_VISIBLE } from "../js/membersScreen.js";
import { initCentersScreen, openCentersScreen } from "../js/centersScreen.js";
import { initDiscographyScreen, openWorkDetail } from "../js/discographyScreen.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-14";
const ESTIMATED_IDS = ["start", "youkoso-ikorabu-numa", "bukatsuchu-ni-megaau-natte-omotteta-nda", "ima-kono-fune-ni-nore", "aikatsu-happy-end"];
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const ask = (question) => attachAnswerDisplay(answerQuestion(question, { today: TODAY, conversation: createQaConversation() }));
const centerSongs = () => SONGS.filter((song) => centerShape(song));

export async function runCenterV449Tests() {
  // 1) 共通の関数：［推定］は名前の入ったセンターで、確かめられていない曲だけ（「全員」はアプリのルールなので付けない）
  {
    const estimated = SONGS.filter((song) => centerEstimateMark(song)).map((song) => song.id).sort();
    assertEqual(estimated, ESTIMATED_IDS.slice().sort(), "v449 center2：［推定］が付くのは確かめられていない5曲だけ");
    assertEqual(["doko-ga-suki-ka-itte", "yume-no-tsuzuki", "866", "love"].map((id) => centerEstimateMark(SONG_BY_ID.get(id))), [null, null, null, null], "v449 center2：「全員」の曲・確認済みの曲には［推定］を付けない");
    assertEqual(centerSongTags(SONG_BY_ID.get("ima-kono-fune-ni-nore")), ["Wセンター", "推定"], "v449 center2：今、この船に乗れ！の札は［Wセンター］［推定］");
    assertEqual(centerSongTags(SONG_BY_ID.get("cinema")), ["単独センター"], "v449 center2：確認済みの単独センターは［単独センター］だけ");
    assertEqual(centerNamesLine(SONG_BY_ID.get("cinema")), "センター：音嶋莉沙", "v449 center2：単独センターでも「センター：〇〇」");
    assertEqual(createCenterEstimateBadge(SONG_BY_ID.get("start"))?.textContent, "［推定］", "v449 center2：DOM の札は［推定］");
    assertEqual(createCenterEstimateBadge(SONG_BY_ID.get("love")), null, "v449 center2：確認済みの曲は札を作らない");
  }

  // 2) 質問AI：全メンバー × センターの質問で、一覧の各曲に形の札・全員の名前・推定の札（本人の実機では、絞った一覧で札とセンター名が無かった）
  {
    const problems = [];
    let rowsChecked = 0;
    MEMBERS.forEach((member) => {
      [`${member.name}のセンター曲は？`, `${member.name}の単独センターの曲は？`, `${member.name}のWセンターの曲は？`, `${member.name}の表題曲のセンター曲は？`].forEach((question) => {
        const answer = ask(question);
        if (answer.status !== "answer") return;
        const rows = answer.display?.rows ?? [];
        if (!rows.length && (answer.resultSet?.items?.length ?? 0) >= 1) problems.push(`${question}：一覧の画面が無い`);
        rows.forEach((row) => {
          const song = SONG_BY_ID.get(row.songId);
          if (!song || !centerShape(song)) return;
          rowsChecked += 1;
          const names = song.center.filter((name) => name !== "全員");
          if (!(row.tags ?? []).includes(CENTER_SHAPE_LABELS[centerShape(song)])) problems.push(`${question}：${song.title} の形の札が無い`);
          if (!names.every((name) => String(row.sub ?? "").includes(name))) problems.push(`${question}：${song.title} のセンター名が無い`);
          if (Boolean(centerEstimateMark(song)) !== (row.tags ?? []).includes("推定")) problems.push(`${question}：${song.title} の［推定］が合わない`);
        });
      });
    });
    assertEqual(problems.slice(0, 5), [], "v449 center2：質問AI（12人×4つの質問）の一覧で、札・センター名・［推定］の漏れが無い");
    assertEqual(rowsChecked > 150, true, `v449 center2：質問AIで確かめた曲の行が十分にある（${rowsChecked}行）`);
    const firsts = ask("全員の初センターは？").display?.rows ?? [];
    assertEqual(firsts.every((row) => (row.tags ?? []).length && /^センター：/.test(row.sub ?? "")), true, "v449 center2：全員の初センターでも、単独センターの人に［単独センター］と「センター：〇〇」");
    const start = ask("スタート！のセンターは？");
    assertEqual(start.text.includes("［推定］"), true, "v449 center2：1曲のセンターを聞いても、推定なら答えの文に［推定］");
    assertEqual(ask("cinemaのセンターは？").text.includes("推定"), false, "v449 center2：確認済みの曲の答えに［推定］を付けない");
    const hitomiTitle = ask("髙松瞳の表題曲のセンター曲は？");
    assertEqual(hitomiTitle.resultSet?.items?.some((item) => (item.songId ?? item.id) === "sakura-no-saku-oto-ga-shita"), false, "v449 center2：「シングルの表題曲」にアルバムのリード曲（桜の咲く音がした）を入れない");
    assertEqual(hitomiTitle.resultSet?.items?.length, summarizeMemberCenters("髙松瞳", SONGS).titleCount, "v449 center2：表題曲のセンター曲の数が、個人ページ・センターの答えと同じ");
  }

  // 3) 本人の数え方との違い（諸橋沙夏：ソロ曲もセンター曲と書いている）。出典つき・単独センターの数は変えない
  {
    const note = memberCenterCountingNote("諸橋沙夏");
    assertEqual(Boolean(note?.text.includes("My Voice Is For You") && note.text.includes("別に数えて")), true, "v449 center2：諸橋沙夏の補足（本人はソロ曲も数える・アプリは別）");
    assertEqual(note?.url, "https://ameblo.jp/equal-love/entry-12615785136.html", "v449 center2：補足の出典は本人の公式ブログ");
    assertEqual(memberCenterCountingNote("野口衣織"), null, "v449 center2：確かめていない人には補足を出さない");
    assertEqual(Object.keys(CENTER_SELF_COUNT_NOTES), ["諸橋沙夏"], "v449 center2：本人の数え方のデータは諸橋沙夏だけ（ほかは未調査）");
    assertEqual(summarizeMemberCenters("諸橋沙夏", SONGS).singleCount, 1, "v449 center2：諸橋沙夏の単独センターは1曲のまま（ソロ曲は数えない）");
    const first = ask("諸橋沙夏の初単独センターは？");
    assertEqual([first.text.includes("モラトリアム"), (first.details ?? []).some((line) => line.includes("My Voice Is For You"))], [true, true], "v449 center2：初単独センターはモラトリアム、［詳しく］に本人の数え方との違い");
  }

  // 4) 個人ページ：センター曲は1か所（チップを出さない）、全員分の札・名前・［推定］、最初の数曲は見えていて残りは開く、曲名を押すと歴代センターへ
  {
    // 「参加ユニット数」と聞いても、個人ページの「参加ユニット曲数」と同じ数で答える（前は「参加ゆっと数は登録されていません」）
    const units = ask("野口衣織の参加ユニット数は？");
    assertEqual([units.intent, units.resultSet?.items?.length, (units.details ?? []).some((line) => line.includes("参加ユニット曲の数"))], ["unitSongs", 7, true], "v449 center2：「参加ユニット数」は参加ユニット曲の数で答え、数え方を書く（v450：ソロ曲「拝啓 貴方様」を除いて7曲）");
    const name = document.createElement("h2");
    const content = document.createElement("div");
    initMembersScreen({ memberDetailName: name, memberDetailContent: content, onSelectMember: () => {} });
    const problems = [];
    MEMBERS.filter((member) => member.status !== MEMBER_STATUS.GRADUATED).forEach((member) => {
      openMemberDetail(SONGS, MEMBERS, MEMBER_PROFILES, MEMBER_ACTIVITIES, member.id);
      const summary = summarizeMemberCenters(member.name, SONGS);
      const box = content.querySelector(".member-center-songs");
      const items = [...(box?.querySelectorAll(".member-center-item") ?? [])];
      if (items.length !== summary.total) problems.push(`${member.name}：曲の数 ${items.length}／${summary.total}`);
      const heading = [...content.querySelectorAll(".section-heading")].find((element) => element.textContent === "センター曲");
      if (heading?.nextElementSibling?.querySelector(".chip-row")) problems.push(`${member.name}：曲名のチップが残っている`);
      if (content.querySelectorAll(".member-center-history:not(.member-center-more)").length) problems.push(`${member.name}：古い［センター曲の詳しく］が残っている`);
      const visible = items.filter((item) => !item.closest("details"));
      const expectedVisible = summary.total <= MEMBER_CENTER_VISIBLE + 1 ? summary.total : MEMBER_CENTER_VISIBLE;
      if (visible.length !== expectedVisible) problems.push(`${member.name}：見えている曲 ${visible.length}`);
      items.forEach((item) => {
        const song = SONG_BY_ID.get(item.dataset.songId);
        const tags = [...item.querySelectorAll(".member-center-tag")].map((tag) => tag.textContent);
        if (!tags.includes(CENTER_SHAPE_LABELS[centerShape(song)])) problems.push(`${member.name}：${song.title} の形の札が無い`);
        if (!song.center.filter((n) => n !== "全員").every((n) => item.querySelector(".member-center-with")?.textContent.includes(n))) problems.push(`${member.name}：${song.title} のセンター名が無い`);
        if (Boolean(centerEstimateMark(song)) !== Boolean(item.querySelector(".member-center-tag.is-estimate"))) problems.push(`${member.name}：${song.title} の［推定］が合わない`);
      });
      const facts = [...content.querySelectorAll(".fact-row")].map((row) => row.textContent);
      if (!facts.some((text) => text.startsWith("参加ユニット曲数"))) problems.push(`${member.name}：「参加ユニット曲数」が無い`);
      if (facts.some((text) => /^ユニット曲数|^参加ユニット数/.test(text))) problems.push(`${member.name}：古い名前が残っている`);
    });
    assertEqual(problems.slice(0, 6), [], "v449 center2：個人ページ（現役10人）のセンター曲：1か所・曲の数・札・センター名・［推定］・「参加ユニット曲数」");

    openMemberDetail(SONGS, MEMBERS, MEMBER_PROFILES, MEMBER_ACTIVITIES, "morohashi-sana");
    const self = content.querySelector(".member-center-self-count");
    assertEqual([Boolean(self?.textContent.includes("My Voice Is For You")), self?.querySelector("a")?.href], [true, "https://ameblo.jp/equal-love/entry-12615785136.html"], "v449 center2：諸橋沙夏の個人ページに、本人の数え方との違い（出典のリンクつき）");
    openMemberDetail(SONGS, MEMBERS, MEMBER_PROFILES, MEMBER_ACTIVITIES, "takamatsu-hitomi");
    assertEqual(content.querySelector(".member-center-songs .member-center-note")?.textContent.includes("［推定］は"), true, "v449 center2：推定の曲がある人には［推定］の意味を書く");
    assertEqual(content.querySelector(".member-center-more > summary")?.textContent, `ほか${summarizeMemberCenters("髙松瞳", SONGS).total - MEMBER_CENTER_VISIBLE}曲を見る（発売順・全${summarizeMemberCenters("髙松瞳", SONGS).total}曲）`, "v449 center2：残りは［ほか n曲を見る］で開く");
    const navigated = [];
    const onNavigate = (event) => navigated.push(event.detail);
    window.addEventListener("app-navigate", onNavigate);
    content.querySelector(".member-center-songs button.member-center-title")?.click();
    window.removeEventListener("app-navigate", onNavigate);
    assertEqual(navigated, [{ screen: "centers", songId: "love" }], "v449 center2：個人ページの曲名を押すと、歴代センターのその曲へ");
    openMemberDetail(SONGS, MEMBERS, MEMBER_PROFILES, MEMBER_ACTIVITIES, "otani-emiri");
    assertEqual(content.querySelector(".member-center-self-count"), null, "v449 center2：確かめていない人には本人の数え方の補足を出さない");
  }

  // 5) 歴代センター（一覧カード・センター表・1枚表）・収録曲一覧・CD 図鑑：推定の曲だけ［推定］、確認済みには付けない
  {
    const host = document.createElement("div");
    host.hidden = true;
    document.body.appendChild(host);
    let savedMode = null;
    try { savedMode = localStorage.getItem("equalLoveIntroQuiz.centersViewMode"); } catch { savedMode = null; }
    initCentersScreen({ container: host }, { onOpenSong: () => {}, onOpenMember: () => {} });
    openCentersScreen();
    host.querySelector('.centers-view-tab[data-view="cards"]')?.click();
    const cardMarks = [...host.querySelectorAll(".center-row")].filter((card) => card.querySelector(".center-estimate-mark")).map((card) => card.dataset.songId).sort();
    assertEqual(cardMarks, ESTIMATED_IDS.slice().sort(), "v449 center2：歴代センターの一覧カードで、推定の5曲だけ［推定］");
    host.querySelector('.centers-view-tab[data-view="table"]')?.click();
    const tableMarks = [...new Set([...host.querySelectorAll(".ct-center .center-estimate-mark")].map((mark) => mark.closest("td")?.previousElementSibling?.dataset.songId))].sort();
    assertEqual(tableMarks, ESTIMATED_IDS.slice().sort(), "v449 center2：センター表で、推定の5曲だけ［推定］");
    const sheetMarks = [...host.querySelectorAll(".cs-center.is-estimated")].length;
    assertEqual(sheetMarks >= 1 && sheetMarks <= ESTIMATED_IDS.length, true, `v449 center2：1枚表の推定のマスに小さく「推定」（${sheetMarks}マス）`);
    assertEqual(host.querySelector(".cs-legend-note.is-estimate-note") !== null, true, "v449 center2：1枚表の凡例に「推定」の意味");
    host.remove();
    try { if (savedMode === null) localStorage.removeItem("equalLoveIntroQuiz.centersViewMode"); else localStorage.setItem("equalLoveIntroQuiz.centersViewMode", savedMode); } catch { /* 保存できない環境 */ }

    // 収録曲一覧（js/songlist.js）は読み込むと画面の要素を探す（テストのページには無い）ので、ここでは読み込まない。
    // 収録曲一覧の［推定］は createCenterEstimateBadge（上の1で確かめた共通の関数）を呼ぶだけ。画面は SE・iPhone13・Android のスクショで確かめた

    const tabButtons = {};
    const tabPanels = {};
    ["about", "history", "works", "live"].forEach((tab) => { tabButtons[tab] = document.createElement("button"); tabPanels[tab] = document.createElement("div"); });
    const detailTitle = document.createElement("h2");
    const detailContent = document.createElement("div");
    initDiscographyScreen({ tabButtons, tabPanels, aboutContent: document.createElement("div"), timeline: document.createElement("div"), workList: document.createElement("div"), liveList: document.createElement("div"), workDetailTitle: detailTitle, workDetailContent: detailContent, onSelectWork: () => {}, onOpenSong: () => {} });
    const cdMarks = [];
    const cdProblems = [];
    DISCOGRAPHY.forEach((entry) => {
      openWorkDetail(SONGS, DISCOGRAPHY, entry.workId);
      detailContent.querySelectorAll(".track-center").forEach((line) => {
        const title = line.parentElement?.querySelector(".track-name")?.textContent;
        const song = SONGS.find((candidate) => candidate.workId === entry.workId && candidate.title === title) ?? SONGS.find((candidate) => candidate.title === title);
        if (!song) return;
        if (line.querySelector(".center-estimate-mark")) cdMarks.push(song.id);
        const names = (song.center ?? []).filter((n) => n !== "全員");
        if (!names.every((n) => line.textContent.includes(n))) cdProblems.push(`${entry.workId}：${song.title}`);
      });
    });
    assertEqual([...new Set(cdMarks)].sort(), ESTIMATED_IDS.slice().sort(), "v449 center2：CD 図鑑の収録曲で、推定の5曲だけ［推定］");
    assertEqual(cdProblems.slice(0, 5), [], "v449 center2：CD 図鑑の収録曲のセンターに全員の名前");
  }
}
