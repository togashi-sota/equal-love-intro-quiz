// ＝LOVE の情報（js/data）の「ファイルどうし・画面どうしの食い違い」と「追加のときの書き漏れ」を見つける点検（2026-12-15 v452 data 新設）。
//
// 使い方：
//   ・コマンド：node tools/data-check/run.mjs（説明は tools/data-check/README.md）
//   ・テスト　：tests/dataCheckV452.test.js が runDataChecks() を呼び、error が 0 件であることを確かめる
//
// 【決まり】
// ・データは読むだけ。書き換えない。DOM・端末の保存場所・通信に触れない（node と tests.html の両方から import できるように）。
// ・結果は1件ずつ { level, area, id, message }。
//     level "error" … 直さないといけない食い違い・書き漏れ（テストが落ちる）
//     level "warn"  … 人の目で確かめる所（資料の表記の違い・未確認の項目など。テストは落ちない）
//   【v463 audit11】error のうち「書き漏れ・途中の状態」（食い違いではないもの）には kind: "incomplete" を付ける。
//     例：音源の前の新曲・センターがまだ発表されていない曲・CD 図鑑の曲目を写す前。テストでは今までどおり error（直すもの）。
//     公開前の点検（scripts/checks/pre-publish-audit.mjs）は、kind の無い error だけで公開を止め、incomplete は知らせるだけにする
//     （アプリは壊れず、はっきり間違った情報も出ないため。足りない所は「出ない」だけ）。
// ・「分かっている例外」は理由つきで KNOWN_EXCEPTIONS に書く。新しい情報を作って数字を無理に合わせない。
import { SONGS, CATEGORY } from "../../js/data/songs.js";
import { MEMBERS } from "../../js/data/members.js";
import { MEMBER_PROFILES } from "../../js/data/memberProfiles.js";
import { DISCOGRAPHY } from "../../js/data/discography.js";
import { CD_BONUS_WORKS } from "../../js/data/cdBonus.js";
import { CD_SALES_SINGLES, CD_SALES_ALBUMS } from "../../js/data/cdSales.js";
import { CENTER_SOURCES } from "../../js/data/centerSources.js";
import { AUDIO_METADATA } from "../../js/data/audioMetadata.js";
import { SEICHI_MV_LEDGER } from "../../js/data/seichiMvLedger.js";
import { LIVE_EVENTS } from "../../js/data/liveHistory.js";
import { SETLIST_PERFORMANCES, MEMBER_SOLO_SETLISTS, LIVE_VIDEO_PRODUCTS } from "../../js/data/setlists.js";
import { TV_APPEARANCE_RECORDS } from "../../js/data/tvAppearances.js";
import { TV_VARIETY_RECORDS } from "../../js/data/tvVariety.js";
import { MEMBER_ACTIVITIES } from "../../js/data/memberActivities.js";
import { COMMERCIALS } from "../../js/data/commercials.js";
import { MEMBER_HIATUS, SONG_PARTICIPATION_EXCEPTIONS } from "../../js/data/groupHistory.js";
import { GROUP_INFO } from "../../js/data/groupInfo.js";
import { CALL_NAME_ENTRIES } from "../../js/data/callNameDictionary.js";
import { SEICHI_SPOTS } from "../../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../../js/data/seichiAppearances.js";
import { SEICHI_SPOT_PHOTOS } from "../../js/data/seichiSpotPhotos.js";
import { SEICHI_SEARCH_SPOTS } from "../../js/data/seichiSearchSummary.js";
import { SEICHI_SHOWN_SPOT_COUNT } from "../../js/data/seichiSummary.js";
import { QA_SEICHI_FACTS } from "../../js/data/qaSeichiFacts.js";
import { summarizeMemberCenters, buildCenterRows, classifyCenter } from "../../js/centerChart.js";
import { getMemberCenterSongs, getMemberFirstCenterSong } from "../../js/memberUtils.js";
import { classifySetlistItem, SETLIST_ITEM_KIND } from "../../js/setlistPracticePlan.js";
import { validateSeichiData } from "../../js/seichiSchema.js";

// ---- 分かっている例外（理由つき。直したら消す） ----
export const KNOWN_EXCEPTIONS = Object.freeze({
  // 卒業の日より後に発売された曲に、卒業したメンバーが歌唱・センターで入っている例外
  // 君だけの花道：齊藤なぎさの卒業ソング。卒業（2023-01-13）の後の 2023-03-22 に配信。在籍中の卒業コンサートで初披露
  //（PR TIMES https://prtimes.jp/main/html/rd/p/000003653.000013546.html 。v450 data の V1）
  releasedAfterGraduation: ["kimi-dake-no-hanamichi"],
});

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
// 【v463 audit11】error の kind：書き漏れ・途中の状態（公開前の点検は止めずに知らせる）
export const INCOMPLETE = "incomplete";

// 曲名の「表記の差」を消して比べるための正規化（資料ごとの全角・半角・空白・記号の違いを無視する）。
// 画面の検索の正規化（js/songSearch.js）より強い。点検のためだけに使う。
export function looseTitleKey(text) {
  return String(text ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s　]/g, "")
    .replace(/[!！?？・,，.。、"“”＂'‘’「」『』()（）\-‐―－~〜～♡♥☆★#＃&＆:：/／]/g, "");
}

function songTitleKeys(song) {
  const keys = new Set([looseTitleKey(song.title)]);
  (song.searchAliases ?? []).forEach((alias) => keys.add(looseTitleKey(typeof alias === "string" ? alias : alias.text)));
  return keys;
}

// 日付が範囲の中か（端も含む）
function within(date, from, to) {
  return Boolean(date) && (!from || date >= from) && (!to || date <= to);
}

// ---- 本体 ----
// options.today    : "YYYY-MM-DD"（開催済み・予定の確かめに使う。省略時は日本の今日）
// options.calendar : data/calendar/official-schedule-seed.json を JSON.parse したもの（あれば、カレンダーとライブ履歴を比べる）
export function runDataChecks(options = {}) {
  const today = options.today ?? new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const findings = [];
  const add = (level, area, id, message, kind) => findings.push(kind ? { level, area, id, message, kind } : { level, area, id, message });
  const err = (area, id, message) => add("error", area, id, message);
  // 書き漏れ・途中の状態（食い違いではない）。上の【v463 audit11】
  const gap = (area, id, message) => add("error", area, id, message, INCOMPLETE);
  const warn = (area, id, message) => add("warn", area, id, message);

  const songById = new Map(SONGS.map((song) => [song.id, song]));
  const memberById = new Map(MEMBERS.map((member) => [member.id, member]));
  const memberByName = new Map(MEMBERS.map((member) => [member.name, member]));
  const liveById = new Map(LIVE_EVENTS.map((event) => [event.id, event]));
  const workIds = new Set(DISCOGRAPHY.map((work) => work.workId));
  const collabIds = new Set((GROUP_INFO.collaborationSongs ?? []).map((song) => song.id));
  const titleKeyToSong = new Map();
  SONGS.forEach((song) => songTitleKeys(song).forEach((key) => titleKeyToSong.set(key, song)));

  checkSongs();
  checkCd();
  checkCenters();
  checkMembers();
  checkLives();
  checkSetlists();
  checkOtherReferences();
  checkSeichi();
  if (options.calendar) checkCalendar(options.calendar);

  const errors = findings.filter((finding) => finding.level === "error");
  const warnings = findings.filter((finding) => finding.level === "warn");
  return { today, findings, errors, warnings };

  // 1. 曲：必須の項目・作品・音源・MV の台帳・歌唱メンバー
  function checkSongs() {
    const ids = new Set();
    SONGS.forEach((song) => {
      if (ids.has(song.id)) err("song", song.id, "曲 ID が重なっている");
      ids.add(song.id);
      ["title", "category", "releaseDate", "single", "workId", "difficulty"].forEach((key) => {
        if (song[key] === undefined || song[key] === null || song[key] === "") err("song", song.id, `${key} が無い`);
      });
      if (!Object.values(CATEGORY).includes(song.category)) err("song", song.id, `曲の種類「${song.category}」が決まった値ではない`);
      if (!ISO_DATE.test(song.releaseDate ?? "")) err("song", song.id, `発売日「${song.releaseDate}」が YYYY-MM-DD ではない`);
      if (!workIds.has(song.workId)) err("song", song.id, `作品 ${song.workId} が discography.js に無い（CD 図鑑に出ない）`);
      if (!AUDIO_METADATA[song.id]) gap("song", song.id, "audioMetadata.js に音源の情報が無い（クイズの対象か決まらない。音源を入れたら tools の手順で作り直す）");
      if (!SEICHI_MV_LEDGER.some((row) => row.songId === song.id)) gap("song", song.id, "MV の台帳（seichiMvLedger.js）に行が無い（質問AIの MV の答え・MV 図鑑に出ない）");
      (song.members ?? []).forEach((name) => {
        if (!memberByName.has(name)) err("song", song.id, `歌唱メンバー「${name}」が members.js に無い`);
      });
      if (song.category === CATEGORY.UNIT_SONG && !(song.members?.length > 0)) err("song", song.id, "ユニット曲なのに歌唱メンバー（members）が無い");
      if (song.youtubeUrl && !/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(song.youtubeUrl)) warn("song", song.id, `youtubeUrl の形がいつもと違う：${song.youtubeUrl}`);
    });
    // 同じ作品の曲は同じ発売日（作品の発売日）。表題曲はシングル1枚に1曲
    const byWork = new Map();
    SONGS.forEach((song) => byWork.set(song.workId, [...(byWork.get(song.workId) ?? []), song]));
    byWork.forEach((songs, workId) => {
      const dates = new Set(songs.map((song) => song.releaseDate));
      if (dates.size > 1) err("song", workId, `同じ作品の曲で発売日が違う：${[...dates].join("・")}`);
      if (/^single-/.test(workId)) {
        // 両A面（18th「とくべチュ、して／恋人以上、好き未満」）は、作品名に表題曲が全部書いてあるときだけ2曲を認める
        const titles = songs.filter((song) => song.category === CATEGORY.TITLE_TRACK);
        const doubleA = titles.length > 1 && titles.every((song) => songs.every((other) => (other.single ?? "").includes(song.title)));
        // 0曲＝カップリングだけ先に足した途中の状態（incomplete）。2曲以上（両A面でない）は食い違い
        if (titles.length === 0) gap("song", workId, "シングルの表題曲が 0 曲");
        else if (titles.length > 1 && !doubleA) err("song", workId, `シングルの表題曲が ${titles.length} 曲`);
      }
    });
    DISCOGRAPHY.forEach((work) => {
      if (!byWork.has(work.workId)) gap("song", work.workId, "discography.js の作品に曲が1つも無い");
    });
  }

  // 2. CD 図鑑（cdBonus.js＝公式 DISCOGRAPHY の写し）と曲：曲 ID・発売日・TYPE の書き方
  function checkCd() {
    CD_BONUS_WORKS.forEach((work) => {
      const songsOfWork = SONGS.filter((song) => song.workId === work.workId);
      if (!workIds.has(work.workId)) err("cd", work.workId, "CD 図鑑の作品が discography.js に無い");
      songsOfWork.forEach((song) => {
        if (song.releaseDate !== work.releaseDate) err("cd", song.id, `発売日 ${song.releaseDate} が CD 図鑑の ${work.releaseDate} と違う`);
      });
      const typeIds = work.types.map((type) => type.id);
      work.types.forEach((type) => (type.tracks ?? []).forEach((track) => {
        if (track.songId && !songById.has(track.songId)) err("cd", `${work.workId}/${type.id}`, `曲目「${track.title}」の曲 ID ${track.songId} が songs.js に無い`);
        // 曲 ID の無い曲目（≠ME・≒JOY の曲など）は、楽曲一覧の曲と同じ名前のときだけ書き漏れ
        const same = !track.songId && !track.instrumental ? titleKeyToSong.get(looseTitleKey(track.title)) : null;
        if (same) gap("cd", `${work.workId}/${type.id}`, `曲目「${track.title}」は楽曲一覧の「${same.title}」なのに曲 ID が無い`);
      }));
      songsOfWork.forEach((song) => {
        const types = work.types
          .filter((type) => (type.tracks ?? []).some((track) => track.songId === song.id && !track.instrumental && !track.version))
          .map((type) => type.id);
        if (types.length === 0) {
          gap("cd", song.id, `CD 図鑑の ${work.workId} のどの TYPE の曲目にも無い`);
          return;
        }
        const label = /（Type-([^）〈]*)/.exec(song.single ?? "")?.[1] ?? null;
        if (types.length < typeIds.length) {
          if (!label) gap("cd", song.id, `一部の TYPE（${types.join("/")}）にだけ入っているのに、収録に「（Type-${types.join("/")}）」が無い`);
          else if (label !== types.join("/")) err("cd", song.id, `収録の Type-${label} が CD 図鑑の ${types.join("/")} と違う`);
        } else if (label) {
          err("cd", song.id, `全部の TYPE に入っている曲なのに「（Type-${label}）」が付いている`);
        }
      });
    });
    [...CD_SALES_SINGLES, ...CD_SALES_ALBUMS].forEach((row) => {
      if (!workIds.has(row.workId)) err("cd", row.workId, "cdSales.js の作品が discography.js に無い");
    });
  }

  // 3. センター：songs.js の center・根拠（centerSources）・歴代センター・個人ページの2つの数え方
  function checkCenters() {
    SONGS.forEach((song) => {
      const hasCenter = Array.isArray(song.center) && song.center.length > 0;
      const singers = song.members ?? null;
      const isSolo = singers?.length === 1;
      const isDuo = singers?.length === 2 && song.category === CATEGORY.UNIT_SONG;
      if (!hasCenter && song.category !== CATEGORY.SPECIAL && !isSolo && !isDuo) {
        gap("center", song.id, "センターが未設定（ソロ曲・2人の曲・特別収録曲のほかは center と centerType が要る。不明なら centerSources に根拠の状態を書く）");
      }
      if (hasCenter) {
        if (!CENTER_SOURCES[song.id]) gap("center", song.id, "センターの根拠（centerSources.js）が無い");
        song.center.forEach((name) => {
          if (name !== "全員" && !memberByName.has(name)) err("center", song.id, `センター「${name}」が members.js に無い`);
          if (name !== "全員" && singers && !singers.includes(name)) err("center", song.id, `センター「${name}」が歌唱メンバーに入っていない`);
        });
        const shape = song.centerType;
        const ok = shape === "all" ? song.center.length === 1 && song.center[0] === "全員"
          : shape === "single" ? song.center.length === 1
          : shape === "double" ? song.center.length === 2
          : shape === "multi" ? song.center.length >= 3 : false;
        if (!ok) err("center", song.id, `centerType「${shape}」と center（${song.center.join("・")}）の人数が合わない`);
      }
    });
    Object.keys(CENTER_SOURCES).forEach((songId) => {
      const song = songById.get(songId);
      if (!song) err("center", songId, "centerSources.js の曲 ID が songs.js に無い");
      else if (!(song.center?.length > 0)) gap("center", songId, "根拠だけあって songs.js にセンターが無い");
    });
    // 歴代センターの一覧に、センターのある曲が全部出る
    const rowIds = new Set(buildCenterRows(SONGS).map((row) => row.song.id));
    SONGS.filter((song) => song.center?.length > 0).forEach((song) => {
      if (!rowIds.has(song.id)) err("center", song.id, "歴代センターの一覧（buildCenterRows）に出ない");
      if (!classifyCenter(song)) err("center", song.id, "classifyCenter が分類できない");
    });
    // 個人ページの数え方は2つの関数を使っている（カード：memberUtils.getMemberCenterSongs、詳しい欄・歴代センター・質問AI：centerChart.summarizeMemberCenters）。
    // 片方だけ直されると画面で数が食い違うので、全員で同じ数・同じ初センターになることを確かめる
    MEMBERS.forEach((member) => {
      const simple = getMemberCenterSongs(SONGS, MEMBERS, member.id).map((song) => song.id).sort();
      const summary = summarizeMemberCenters(member.name, SONGS);
      const detailed = summary.rows.map((row) => row.song.id).sort();
      if (simple.join(",") !== detailed.join(",")) err("center", member.id, `個人ページのセンター曲が2つの数え方で違う（${simple.length} と ${detailed.length}）`);
      const first = getMemberFirstCenterSong(SONGS, MEMBERS, member.id)?.releaseDate ?? null;
      const firstDetailed = summary.firstCenter?.song.releaseDate ?? null;
      if (first !== firstDetailed) err("center", member.id, `初センターの発売日が2つの数え方で違う（${first} と ${firstDetailed}）`);
    });
  }

  // 4. メンバー：プロフィールの項目・在籍と曲・休止・呼び名の辞書
  function checkMembers() {
    MEMBERS.forEach((member) => {
      if (!ISO_DATE.test(member.birthday ?? "")) err("member", member.id, `誕生日「${member.birthday}」が YYYY-MM-DD ではない（年齢を計算できない）`);
      if (!ISO_DATE.test(member.joinDate ?? "")) err("member", member.id, `加入日「${member.joinDate}」が YYYY-MM-DD ではない`);
      if (member.status === "graduated" && !ISO_DATE.test(member.graduationDate ?? "")) err("member", member.id, "卒業したメンバーに卒業日が無い");
      if (member.status === "active" && member.graduationDate) err("member", member.id, "現役なのに卒業日がある");
      if (!MEMBER_PROFILES.some((profile) => profile.memberId === member.id)) warn("member", member.id, "memberProfiles.js に紹介が無い（個人ページの紹介文が出ない）");
      if (!CALL_NAME_ENTRIES.some((entry) => entry.memberId === member.id)) warn("member", member.id, "callNameDictionary.js に呼び名が無い（コールの名前の読み取りに出ない）");
      // 加入前・卒業後に発売された曲の歌唱・センター
      SONGS.forEach((song) => {
        const sings = song.members?.includes(member.name) || song.center?.includes(member.name);
        if (!sings) return;
        if (song.releaseDate < member.joinDate) err("member", `${member.id}/${song.id}`, "加入前に発売された曲に歌唱・センターで入っている");
        if (member.graduationDate && song.releaseDate > member.graduationDate && !KNOWN_EXCEPTIONS.releasedAfterGraduation.includes(song.id)) {
          err("member", `${member.id}/${song.id}`, "卒業後に発売された曲に歌唱・センターで入っている（例外なら KNOWN_EXCEPTIONS に理由つきで）");
        }
      });
    });
    MEMBER_HIATUS.forEach((record) => {
      if (!memberById.has(record.memberId)) err("member", record.id, `休止の記録のメンバー ${record.memberId} が無い`);
    });
    SONG_PARTICIPATION_EXCEPTIONS.forEach((record) => {
      if (!memberById.has(record.memberId)) err("member", record.id, `参加の例外のメンバー ${record.memberId} が無い`);
      (record.songIds ?? []).forEach((songId) => {
        const song = songById.get(songId);
        if (!song && collabIds.has(songId)) return; // 姉妹グループとの合同曲（groupInfo.js の collaborationSongs）
        if (!song) err("member", record.id, `参加の例外の曲 ${songId} が無い`);
        else if (record.workId && song.workId !== record.workId) err("member", record.id, `参加の例外の曲 ${songId} が作品 ${record.workId} の曲ではない`);
      });
    });
  }

  // 5. ライブ履歴：日付・開催済みと予定・会場の日
  function checkLives() {
    const ids = new Set();
    LIVE_EVENTS.forEach((event) => {
      if (ids.has(event.id)) err("live", event.id, "ライブの ID が重なっている");
      ids.add(event.id);
      if (!ISO_DATE.test(event.startDate ?? "") || !ISO_DATE.test(event.endDate ?? "")) err("live", event.id, "開始日・終了日が YYYY-MM-DD ではない");
      if (event.endDate < event.startDate) err("live", event.id, "終了日が開始日より前");
      (event.venues ?? []).forEach((venue) => {
        if (venue.date && !within(venue.date, event.startDate, event.endDate)) err("live", event.id, `会場「${venue.name}」の日 ${venue.date} が開催の範囲の外`);
      });
      if (event.status === "held" && event.startDate > today) err("live", event.id, `まだ始まっていない（${event.startDate}）のに「開催済み」`);
      // 「予定」のまま終わった公演：画面は日付で開催済みとして扱う所もあるが、データの状態も直す（自動では直さない）
      if (event.status === "announced" && event.endDate < today) warn("live", event.id, `終わった（${event.endDate}）のに状態が「予定」のまま。開催を確かめて held にする`);
      if (!(event.sourceUrls?.length > 0)) warn("live", event.id, "出典（sourceUrls）が無い");
    });
  }

  // 6. セトリ：ライブとのつながり・曲の対応・カバー曲・DAY／昼夜
  function checkSetlists() {
    const all = [
      ...SETLIST_PERFORMANCES.map((performance) => ({ ...performance, kind: "group" })),
      ...MEMBER_SOLO_SETLISTS.map((performance) => ({ ...performance, id: performance.activityId, kind: "solo" })),
    ];
    const hasSong = (songId) => songById.has(songId);
    all.forEach((performance) => {
      if (performance.kind === "group" && performance.liveId && !liveById.has(performance.liveId)) err("setlist", performance.id, `ライブ ${performance.liveId} がライブ履歴に無い`);
      if (performance.kind === "solo" && !MEMBER_ACTIVITIES.some((activity) => activity.id === performance.activityId)) err("setlist", performance.id, "ソロ公演の個人の活動（memberActivities.js）が無い");
      if (performance.date > today) err("setlist", performance.id, "未来の公演のセトリがある（決まり：確かめた過去の公演だけ）");
      const orders = new Set();
      (performance.items ?? []).forEach((item) => {
        if (orders.has(item.order)) err("setlist", performance.id, `曲順 ${item.order} が重なっている`);
        orders.add(item.order);
        if (item.songId && !hasSong(item.songId)) err("setlist", performance.id, `「${item.title}」の曲 ID ${item.songId} が songs.js に無い`);
        if (!item.songId) {
          const same = titleKeyToSong.get(looseTitleKey(item.title));
          if (same) gap("setlist", performance.id, `「${item.title}」は楽曲一覧の「${same.title}」なのに曲 ID が無い（予習・復習・曲のライブの記録に入らない）`);
          const kind = classifySetlistItem(item, hasSong);
          if (kind === SETLIST_ITEM_KIND.UNLISTED && item.form !== "other" && !item.note) {
            warn("setlist", performance.id, `「${item.title}」は楽曲一覧に無い曲。カバーなら note に「カバー」、合同曲などなら説明を書く（今は「アプリ未収録」と出る）`);
          }
        } else if (item.songId !== "overture") {
          const song = songById.get(item.songId);
          if (song && !songTitleKeys(song).has(looseTitleKey(item.title)) && !looseTitleKey(item.title).includes(looseTitleKey(song.title))) {
            warn("setlist", performance.id, `「${item.title}」と曲 ID の曲名「${song.title}」が表記の差を除いても違う`);
          }
        }
      });
    });
    // 同じライブの同じ日に2つ以上のセトリがあるときは、DAY・昼夜（dayLabel）で区別できる
    const byDay = new Map();
    SETLIST_PERFORMANCES.forEach((performance) => {
      const key = `${performance.liveId ?? performance.title}|${performance.date}`;
      byDay.set(key, [...(byDay.get(key) ?? []), performance]);
    });
    byDay.forEach((performances, key) => {
      if (performances.length < 2) return;
      const labels = performances.map((performance) => performance.dayLabel ?? "");
      if (labels.some((label) => !label) || new Set(labels).size !== labels.length) err("setlist", key, `同じ日の ${performances.length} 公演を dayLabel（昼・夜など）で区別できない`);
    });
    LIVE_VIDEO_PRODUCTS.forEach((video) => {
      JSON.stringify(video).replace(/"performanceIds?":\s*(\[[^\]]*\]|"[^"]*")/g, (match, value) => {
        const ids = value.startsWith("[") ? JSON.parse(value) : [JSON.parse(value)];
        ids.forEach((id) => { if (!SETLIST_PERFORMANCES.some((performance) => performance.id === id)) err("setlist", video.id, `映像の公演 ${id} がセトリに無い`); });
        return match;
      });
    });
  }

  // 7. ほかのデータの曲・メンバー・ライブの参照（js/data の中の songId・memberId・liveId を全部見る）
  function checkOtherReferences() {
    const sources = { TV_APPEARANCE_RECORDS, TV_VARIETY_RECORDS, MEMBER_ACTIVITIES, COMMERCIALS, SEICHI_APPEARANCES, SEICHI_MV_LEDGER, CD_BONUS_WORKS };
    Object.entries(sources).forEach(([name, value]) => {
      walk(value, (key, val, path) => {
        if ((key === "songId" && val) || key === "songIds") [].concat(val ?? []).forEach((id) => { if (!songById.has(id)) err("ref", `${name}${path}`, `曲 ID ${id} が songs.js に無い`); });
        if ((key === "memberId" && val) || key === "memberIds" || key === "relatedMemberIds" || key === "footageMemberIds") [].concat(val ?? []).forEach((id) => { if (!memberById.has(id)) err("ref", `${name}${path}`, `メンバー ID ${id} が members.js に無い`); });
        if (key === "liveId" && val && !liveById.has(val)) err("ref", `${name}${path}`, `ライブ ID ${val} がライブ履歴に無い`);
      });
    });
  }

  // 8. 聖地：本体の検証（js/seichiSchema.js）・写真の権利の項目・データから作るファイル（索引・件数・質問AIの表）の作り直し忘れ
  function checkSeichi() {
    const result = validateSeichiData(SEICHI_SPOTS, SEICHI_APPEARANCES, {
      songIds: SONGS.map((song) => song.id),
      memberIds: MEMBERS.map((member) => member.id),
      liveIds: LIVE_EVENTS.map((event) => event.id),
    });
    result.errors.forEach((message) => err("seichi", "validate", message));
    const spotIds = new Set(SEICHI_SPOTS.map((spot) => spot.spotId));
    SEICHI_SPOT_PHOTOS.forEach((photo) => {
      if (!spotIds.has(photo.spotId)) err("seichi", photo.spotId, "写真の場所が聖地のデータに無い");
      ["author", "license", "licenseUrl", "sourceUrl"].forEach((key) => {
        // パブリックドメインの写真はライセンスの URL が無いことがある（作者・出典は要る）
        if (key === "licenseUrl" && /public domain/i.test(photo.license ?? "")) return;
        if (!photo[key]) err("seichi", photo.spotId, `写真の権利の項目 ${key} が無い（出せない写真）`);
      });
      if (photo.licenseUrl && !/^https:\/\//.test(photo.licenseUrl)) err("seichi", photo.spotId, "写真のライセンスの URL が https ではない");
    });
    const shown = SEICHI_SPOTS.filter((spot) => spot.status === "confirmed" || spot.status === "fan-probable");
    if (SEICHI_SEARCH_SPOTS.length !== shown.length) err("seichi", "seichiSearchSummary", `全体検索の聖地の索引 ${SEICHI_SEARCH_SPOTS.length} 件と、出す場所 ${shown.length} 件が違う（node tools/seichi/build-search-summary.mjs を動かし直す）`);
    if (SEICHI_SHOWN_SPOT_COUNT !== shown.length) err("seichi", "seichiSummary", `ホームの札の数 ${SEICHI_SHOWN_SPOT_COUNT} と、出す場所 ${shown.length} 件が違う（同上）`);
    const factIds = new Set(Object.keys(QA_SEICHI_FACTS));
    const missingFacts = shown.filter((spot) => !factIds.has(spot.spotId));
    if (missingFacts.length > 0) err("seichi", "qaSeichiFacts", `質問AIの聖地の表に無い場所が ${missingFacts.length} 件（node tools/qa/build-seichi-traits.mjs を動かし直す）：${missingFacts.slice(0, 5).map((spot) => spot.spotId).join("・")}`);
  }

  // 9. カレンダー（公式 SCHEDULE の写し）とライブ履歴：ライブ履歴が出典にしている公式 SCHEDULE の予定が、カレンダーにも同じ日である
  function checkCalendar(calendar) {
    const events = calendar.events ?? [];
    const byScheduleId = new Map(events.map((event) => [String(event.s), event]));
    const from = calendar.coverage?.from ?? null;
    LIVE_EVENTS.forEach((live) => {
      (live.sourceUrls ?? []).forEach((url) => {
        const scheduleId = /equal-love\.jp\/schedule\/detail\/(\d+)/.exec(url)?.[1];
        if (!scheduleId) return;
        const event = byScheduleId.get(scheduleId);
        if (!event) {
          if (!from || live.startDate.slice(0, 7) >= from) warn("calendar", live.id, `出典の公式 SCHEDULE ${scheduleId} がカレンダーの写しに無い`);
          return;
        }
        const dates = event.d ?? [];
        if (!dates.some((date) => within(date, live.startDate, live.endDate))) err("calendar", live.id, `公式 SCHEDULE ${scheduleId} の日（${dates.join("・")}）がライブ履歴の ${live.startDate}〜${live.endDate} に入らない`);
      });
    });
  }
}

// 値の木をたどって、キーと値を1つずつ渡す（参照の点検用）
function walk(value, visit, path = "") {
  if (Array.isArray(value)) value.forEach((item, index) => walk(item, visit, `${path}[${index}]`));
  else if (value && typeof value === "object") {
    Object.entries(value).forEach(([key, val]) => {
      visit(key, val, path);
      if (val && typeof val === "object") walk(val, visit, `${path}.${key}`);
    });
  }
}
