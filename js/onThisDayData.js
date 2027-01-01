// 「今日はイコラブの何の日？」の出来事を、アプリにすでにあるデータから作る（2026-12-23 v460 otd9）。
//
// 【新しい年表のデータは作らない】出来事はすべて、次のデータから毎回作る（データが増えれば、ここも自動で増える）：
//   曲・作品の発売日（songs.js の workId・releaseDate・single）／映像作品（cdBonus.js の CD_BONUS_OTHER_RELEASES）／
//   ライブ（liveHistory.js の startDate・endDate・status・videoReleaseDate）／MV の公開日（seichiMvLedger.js の publishedAt。日本時間の日付）／
//   ＝LOVEの歩み（anniversaryHistory.js）／年表（historyEvents.js。出典の URL があるものだけ）／
//   メンバーの卒業（members.js の graduationDate）／メンバーのソロ公演（memberActivities.js の soloConcert。公式で日付と会場を確かめたもの）。
// 【使わないもの（理由）】
//   ・memberActivities.js の startDate 一般：月初の仮の日付（並べ替え用の目安）が混じっていて、データの形からは見分けられないため。
//   ・groupActivities.js：同じく仮の日付があるため（大きな番組の開始は、＝LOVEの歩みの側で日付を確かめたものを使う）。
//   ・特別枠の曲（workId が special-）：releaseDate が「配信の日」か「披露の日」か、データからは決められないため。
//   ・メンバーの誕生日：出来事ではなく、カレンダーとホームの今日の予定がすでに出しているため（同じものを2か所に出さない）。
//   ・カレンダー（公式 SCHEDULE）：今日・これからの予定は、ホームの「今日の予定」とカレンダーが出す。ここでは件数とリンクだけ（js/onThisDayHome.js）。
//
// 【v461 otd10 で足した元】（どれもアプリにすでにある、日付を確かめたデータ。新しい年表は作らない）
//   ・MV 再生の節目の公式発表（mvMilestones.js の announcedOn）：**公式が発表した日**として「発表日」で出す（達成した日ではない）。
//   ・音楽番組の初出演（tvAppearances.js の milestone。milestoneConfidence が「確認済み」のものだけ。準確認は入れない）：放送日。
//   ・ライブ履歴に無い公演・フェスの出演（setlists.js の liveId が null の公演。曲順を公式・報道で確かめたもの）：開催日。
// 【入れなかったもの（v461 で調べて外した）】
//   ・活動休止・復帰（groupHistory.js）：お祝いの「何の日」として出す性質ではない（体調の事情に触れる）ため。
//   ・テレビ出演の全回・雑誌・CM：数が多く、何の日を埋めてしまう（初出演だけにした）。
//   ・ツアーの途中の会場の日：ライブ履歴の会場の日付は 32件中ほとんどが初日・最終日で、途中の日が無いツアーが多い（増える日がわずか）。
//
// 質問AI からは eventsOnDay(month, day, { year }) を使う（日本時間の今年が既定）。
import { SONGS } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";
import { ANNIVERSARY_EVENTS } from "./data/anniversaryHistory.js";
import { HISTORY_EVENTS } from "./data/historyEvents.js";
import { SEICHI_MV_LEDGER } from "./data/seichiMvLedger.js";
import { CD_BONUS_OTHER_RELEASES } from "./data/cdBonus.js";
import { MEMBER_ACTIVITIES } from "./data/memberActivities.js";
import { MV_MILESTONES } from "./data/mvMilestones.js";
import { TV_APPEARANCE_RECORDS } from "./data/tvAppearances.js";
import { SETLIST_PERFORMANCES } from "./data/setlists.js";
import {
  OTD_KIND,
  OTD_STATUS,
  buildOtdIndex,
  eventsOnDayFromIndex,
  formatOtdDate,
  isExactDate,
  jstDateParts,
  makeOtdEvent,
  normalizeOtdStatus,
  otdCoverage,
  pickRepresentativeEvent,
} from "./onThisDay.js";

// 日付が今日より後なら予定（データにあっても、その日が来るまでは「行われた」としない）
function statusByDate(date, todayIso, rawStatus = null) {
  const status = normalizeOtdStatus(rawStatus);
  if (status !== OTD_STATUS.DONE) return status;
  return date > todayIso ? OTD_STATUS.PLANNED : OTD_STATUS.DONE;
}

// 作品の名前：表題曲（無ければ1曲目）の single の欄の最初の「」の中。前の言葉が種類（1stシングル・1stアルバム・配信限定シングル）
// 例：'1stアルバム「全部、内緒。」収録' → { label: "1stアルバム", name: "全部、内緒。" }
export function parseWorkName(singleText) {
  const match = /^(.*?)「(.+?)」/.exec(String(singleText ?? ""));
  if (!match) return null;
  return { label: match[1].trim(), name: match[2] };
}

// ① 曲・作品の発売日（作品ごとに1件。曲ごとには作らない）
export function buildSongReleaseEvents(songs, todayIso) {
  const byWork = new Map();
  songs.forEach((song) => {
    const head = String(song.workId ?? "").split("-")[0];
    if (!["single", "album", "digital"].includes(head) || !isExactDate(song.releaseDate)) return;
    if (!byWork.has(song.workId)) byWork.set(song.workId, []);
    byWork.get(song.workId).push(song);
  });
  const events = [];
  byWork.forEach((workSongs, workId) => {
    const titleSong = workSongs.find((song) => song.category === "表題曲") ?? workSongs[0];
    const name = parseWorkName(titleSong.single);
    if (!name) return;
    const digital = workId.startsWith("digital-");
    events.push(
      makeOtdEvent({
        source: "songs",
        sourceId: workId,
        date: titleSong.releaseDate,
        kind: digital ? OTD_KIND.DIGITAL : OTD_KIND.RELEASE,
        title: `${name.label}「${name.name}」${digital ? "配信開始" : "発売"}`,
        status: statusByDate(titleSong.releaseDate, todayIso),
        target: { kind: "work", workId },
        keys: [`work:${workId}`],
        refs: { songIds: [titleSong.id] },
      })
    );
  });
  return events;
}

// ② 映像作品（MV 集など。CD の作品ではないもの）
export function buildVideoReleaseEvents(otherReleases, todayIso) {
  return Object.entries(otherReleases ?? {}).map(([id, release]) =>
    makeOtdEvent({
      source: "cdBonus",
      sourceId: id,
      date: release.releaseDate,
      kind: OTD_KIND.RELEASE,
      detail: "映像作品",
      title: `${release.title} 発売`,
      status: statusByDate(release.releaseDate, todayIso),
      target: { kind: "cdBonus" },
      keys: [`video:${id}`],
    })
  );
}

const dayAfter = (date) => {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
};

// ライブの初日・最終日の添え書き。会場が2つ以上のツアー＝「ツアー初日／最終日」、続いた2日（会場1つ）＝「1日目／2日目」
function liveDayDetail(live, which) {
  const extra = live.isGraduation ? "卒業コンサート" : live.isAnniversary ? "周年記念公演" : null;
  if (!live.endDate || live.endDate === live.startDate) return extra;
  const venues = (live.venues ?? []).length;
  let day;
  if (live.type === "tour" && venues >= 2) day = which === "start" ? "ツアー初日" : "ツアー最終日";
  else if (dayAfter(live.startDate) === live.endDate) day = which === "start" ? "1日目" : "2日目";
  else day = which === "start" ? "初日" : "最終日";
  return extra ? `${extra}・${day}` : day;
}

// ③ ライブ（初日と最終日。途中の会場の日は出さない）と、ライブの映像作品の発売日
export function buildLiveEvents(lives, members, todayIso) {
  const graduationByDate = new Map(members.filter((member) => member.graduationDate).map((member) => [member.graduationDate, member.id]));
  const events = [];
  lives.forEach((live) => {
    const target = { kind: "liveHub", view: "history", liveId: live.id };
    const dates = [["start", live.startDate]];
    if (live.endDate && live.endDate !== live.startDate) dates.push(["end", live.endDate]);
    dates.forEach(([which, date]) => {
      const graduate = live.isGraduation ? graduationByDate.get(date) : null;
      events.push(
        makeOtdEvent({
          source: "liveHistory",
          sourceId: `${live.id}:${which}`,
          date,
          kind: OTD_KIND.HELD,
          detail: liveDayDetail(live, which),
          title: live.title,
          status: statusByDate(date, todayIso, live.status),
          target,
          keys: [`live:${live.id}`, graduate ? `grad:${graduate}` : null],
          refs: { liveIds: [live.id] },
        })
      );
    });
    if (live.videoReleaseDate) {
      // 発売済みの印（blurayReleased）が無い間は予定。日付を過ぎただけで「発売された」とはしない
      events.push(
        makeOtdEvent({
          source: "liveVideo",
          sourceId: live.id,
          date: live.videoReleaseDate,
          kind: OTD_KIND.RELEASE,
          detail: "ライブの映像作品",
          title: `${live.title}の映像作品が発売`,
          status: live.blurayReleased ? statusByDate(live.videoReleaseDate, todayIso) : normalizeOtdStatus(live.videoReleaseStatus, { planned: true }),
          target,
          keys: [`livevideo:${live.id}`],
          refs: { liveIds: [live.id] },
        })
      );
    }
  });
  return events;
}

// MV の台帳の URL から動画 ID（watch?v=・youtu.be/。js/officialVideos.js の youtubeVideoIdFromUrl と同じ読み方。図鑑の大きなデータを読まないよう、ここに小さく持つ）
export function ledgerVideoId(url) {
  const text = String(url ?? "");
  const match = text.match(/[?&]v=([A-Za-z0-9_-]{11})/) ?? text.match(/youtu\.be\/([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

// ④ MV の公開日（公式 MV のものだけ。公開日は YouTube の公開日時を日本時間の日付にしたもの）
// 【v466 mvx13】日付は MV の台帳（git にある publishedAt）だけ。YouTube API から取った公開日（30日の期限つき）は使わない。
//   その MV の動画 ID（videoId）も持たせる：シートで MV のサムネイルと「公式動画図鑑で MV を見る」に使う（MV ギャラリーの「MV 公開記念日」と同じ日・同じ MV）
export function buildMvEvents(ledger, songs, todayIso) {
  const titleOf = new Map(songs.map((song) => [song.id, song.title]));
  return ledger
    .filter((entry) => entry.mv === "official" && isExactDate(entry.publishedAt) && titleOf.has(entry.songId))
    .map((entry) =>
      makeOtdEvent({
        source: "mvLedger",
        sourceId: entry.songId,
        date: entry.publishedAt,
        kind: OTD_KIND.PUBLISH,
        detail: "MV",
        title: `「${titleOf.get(entry.songId)}」の MV 公開`,
        status: statusByDate(entry.publishedAt, todayIso),
        target: { kind: "song", songId: entry.songId },
        keys: [`mv:${entry.songId}`],
        refs: { songIds: [entry.songId] },
        videoId: ledgerVideoId(entry.videoUrl),
      })
    );
}

// 周年ヒストリーの出来事の「日付の種類」を、分類と題の言葉から決める（発表と開催を混ぜない）
export function classifyAnniversaryEvent(event, releaseDateOfWork) {
  const title = String(event.title ?? "");
  const related = event.related ?? {};
  if (event.category === "award") return OTD_KIND.AWARD;
  if (/発表|決定/.test(title)) return OTD_KIND.ANNOUNCE;
  if (event.category === "release") {
    if (related.workId && releaseDateOfWork.get(related.workId) === event.date) return OTD_KIND.RELEASE;
    if (/突破|再生|1位|自己最高/.test(title)) return OTD_KIND.RECORD;
    return OTD_KIND.RELEASE;
  }
  if (event.category === "member" && /卒業/.test(title)) return related.liveHistoryId ? OTD_KIND.HELD : OTD_KIND.GRADUATION;
  if (event.category === "tv") {
    if (/公開/.test(title)) return OTD_KIND.PUBLISH;
    return OTD_KIND.BROADCAST;
  }
  if (event.category === "concert" || related.liveHistoryId || /ライブ|公演|コンサート|ステージ|イベント/.test(title)) return OTD_KIND.HELD;
  return OTD_KIND.OTHER;
}

// 押したときの行き先。公演はライブの記録、発売は作品、曲の出来事（MV・記録・受賞・出演）は曲、メンバーの出来事はメンバーのページ。
// どれにも当たらないとき（公演の記録が無い催し・グループの節目）は、＝LOVEの歩みのその周年
function anniversaryTarget(event, kind) {
  const related = event.related ?? {};
  const period = { kind: "anniversary", period: Number.isInteger(event.period) ? event.period : undefined };
  if (related.liveHistoryId && kind !== OTD_KIND.ANNOUNCE) return { kind: "liveHub", view: "history", liveId: related.liveHistoryId };
  if (kind === OTD_KIND.HELD) return period;
  if (related.workId && kind === OTD_KIND.RELEASE) return { kind: "work", workId: related.workId };
  if (related.memberId) return { kind: "member", memberId: related.memberId };
  if (related.songId && kind !== OTD_KIND.ANNOUNCE) return { kind: "song", songId: related.songId };
  if (related.liveHistoryId) return { kind: "liveHub", view: "history", liveId: related.liveHistoryId };
  return period;
}

// ⑤ ＝LOVEの歩み（周年ヒストリー）。確かめた出来事だけのデータ（要確認の出来事は元から載っていない）
export function buildAnniversaryEvents(events, songs, todayIso) {
  const releaseDateOfWork = new Map();
  songs.forEach((song) => {
    if (song.workId && song.category === "表題曲" && !releaseDateOfWork.has(song.workId)) releaseDateOfWork.set(song.workId, song.releaseDate);
  });
  songs.forEach((song) => {
    if (song.workId && !releaseDateOfWork.has(song.workId)) releaseDateOfWork.set(song.workId, song.releaseDate);
  });
  return events.map((event) => {
    const related = event.related ?? {};
    const kind = classifyAnniversaryEvent(event, releaseDateOfWork);
    const views = kind === OTD_KIND.RECORD && related.songId && /MV/.test(event.title) ? parseViewsFromTitle(event.title) : null;
    const keys = [
      related.historyEvent ? `any:hist:${related.historyEvent}` : null,
      // 【v461 otd10】音楽番組の初出演（tvAppearances.js）・MV 再生の節目の公式発表（mvMilestones.js）と同じ日の同じ出来事なら1件に
      related.tvAppearanceDate === event.date ? `any:tv:${event.date}` : null,
      views ? `any:mvview:${related.songId}:${views}` : null,
      related.liveHistoryId && kind === OTD_KIND.HELD ? `live:${related.liveHistoryId}` : null,
      related.workId && kind === OTD_KIND.RELEASE ? `work:${related.workId}` : null,
      related.memberId && /卒業/.test(event.title) && !/発表/.test(event.title) ? `grad:${related.memberId}` : null,
    ];
    return makeOtdEvent({
      source: "anniversary",
      sourceId: event.id,
      date: event.date,
      kind,
      title: event.title,
      status: statusByDate(event.date, todayIso, event.status),
      target: anniversaryTarget(event, kind),
      keys,
      highlight: event.highlight === true,
      refs: { songIds: [related.songId], liveIds: [related.liveHistoryId] },
    });
  });
}

// ⑥ 年表（出典の URL があるものだけ）。周年ヒストリーが名指ししている出来事は、そちらと1件にまとめる
export function buildHistoryEvents(events, todayIso) {
  return events
    .filter((event) => (event.sourceUrls ?? []).length > 0)
    .map((event) => {
      const kind = event.type === "live" || event.type === "anniversary" ? OTD_KIND.HELD : /発表|決定/.test(event.title) ? OTD_KIND.ANNOUNCE : OTD_KIND.OTHER;
      return makeOtdEvent({
        source: "historyEvents",
        sourceId: `${event.date}:${event.title}`,
        date: event.date,
        kind,
        title: event.title,
        status: statusByDate(event.date, todayIso, event.status),
        target: { kind: "discography", tab: "history" },
        // 【v474 data】音楽番組の記録の同じ日の回と同じ出来事（tvAppearanceDate。例：紅白の初出場）なら、その回の節目と1件にまとめる
        keys: [`any:hist:${event.date} ${event.title}`, event.tvAppearanceDate === event.date ? `any:tv:${event.date}` : null],
      });
    });
}

// ⑦ メンバーの卒業の日・ソロ公演
export function buildMemberEvents(members, activities, todayIso) {
  const nameOf = new Map(members.map((member) => [member.id, member.name]));
  const graduations = members
    .filter((member) => member.status === "graduated" && member.graduationDate)
    .map((member) =>
      makeOtdEvent({
        source: "members",
        sourceId: member.id,
        date: member.graduationDate,
        kind: OTD_KIND.GRADUATION,
        title: `${member.name} 卒業`,
        status: statusByDate(member.graduationDate, todayIso),
        target: { kind: "member", memberId: member.id },
        keys: [`grad:${member.id}`],
      })
    );
  const solos = activities
    .filter((activity) => activity.soloConcert && activity.sourceType === "official" && isExactDate(activity.startDate) && nameOf.has(activity.memberId))
    .map((activity) =>
      makeOtdEvent({
        source: "soloConcerts",
        sourceId: activity.id,
        date: activity.startDate,
        kind: OTD_KIND.HELD,
        detail: "ソロ公演",
        title: `${nameOf.get(activity.memberId)} ${activity.title}`,
        status: statusByDate(activity.startDate, todayIso, activity.status === "single" ? null : activity.status),
        target: { kind: "member", memberId: activity.memberId },
        keys: [`solo:${activity.id}`],
        refs: { songIds: [] },
      })
    );
  return [...graduations, ...solos];
}

// 「1,000万回」「3,000万回」「1億回」→ 数（題から節目の数を読む。読めなければ null）
export function parseViewsFromTitle(title) {
  const match = /([\d,.]+)\s*(万|億)回/.exec(String(title ?? ""));
  if (!match) return null;
  const number = Number(match[1].replace(/,/g, ""));
  if (!Number.isFinite(number)) return null;
  return Math.round(number * (match[2] === "億" ? 100_000_000 : 10_000));
}

// 節目の数の言い方（js/officialVideos.js の formatMilestoneViews と同じ決まり。図鑑の大きなデータを読まないよう、ここに小さく持つ）
export function formatOtdViews(views) {
  if (views >= 100_000_000 && views % 10_000_000 === 0) return `${(views / 100_000_000).toLocaleString("ja-JP")}億回`;
  if (views >= 10_000 && views % 10_000 === 0) return `${(views / 10_000).toLocaleString("ja-JP")}万回`;
  return `${Number(views).toLocaleString("ja-JP")}回`;
}

// 節目の添え書き。発表日であること・（mvdata10 の SCHEMA の）公式に書かれた達成日 achievedOn と、発表の文の注意 note があれば添える
function milestoneNote(entry) {
  const parts = ["公式が発表した日です"];
  if (isExactDate(entry.achievedOn) && entry.achievedOn !== entry.announcedOn) parts.push(`公式に書かれた達成の日は${formatOtdDate(entry.achievedOn)}`);
  else if (!entry.achievedOn) parts.push("再生回数が届いた日時とは違うことがあります");
  if (typeof entry.note === "string" && entry.note) parts.push(entry.note.replace(/[。．]$/, ""));
  return `${parts.join("。")}。`;
}

// ⑧【v461 otd10】MV 再生の節目の公式発表（js/data/mvMilestones.js）。日付は announcedOn＝**公式が発表した日**。
//   達成した日時（achievedOn などの項目が今後できても）は使わない：発表日と達成日を混ぜないため。種類は「発表日」。
//   押した先は MV・公式動画図鑑のその曲（発表の出典もそこにある）
export function buildMvMilestoneEvents(milestones, songs, todayIso) {
  const titleOf = new Map(songs.map((song) => [song.id, song.title]));
  return (milestones ?? [])
    .filter((entry) => titleOf.has(entry.songId) && isExactDate(entry.announcedOn) && Number.isFinite(entry.views))
    .map((entry) => {
      const what = entry.kind === "live" ? "ライブ映像" : "MV";
      return makeOtdEvent({
        source: "mvMilestones",
        sourceId: `${entry.songId}:${entry.videoId ?? ""}:${entry.views}`,
        date: entry.announcedOn,
        kind: OTD_KIND.ANNOUNCE,
        detail: `${what}の再生の節目`,
        title: `「${titleOf.get(entry.songId)}」の${what}が${formatOtdViews(entry.views)}再生（公式の発表）`,
        note: milestoneNote(entry),
        status: statusByDate(entry.announcedOn, todayIso),
        target: { kind: "feature", action: { type: "officialVideos", songId: entry.songId, tab: null } },
        keys: [`any:mvview:${entry.songId}:${entry.views}`, `milestone:${entry.songId}:${entry.views}:${entry.kind ?? "mv"}`],
        refs: { songIds: [entry.songId] },
      });
    });
}

// ⑨【v461 otd10】音楽番組の初出演（tvAppearances.js の milestone。公開している記録で、初出演が「確認済み」のものだけ）
export function buildTvMilestoneEvents(records, todayIso) {
  return (records ?? [])
    .filter((record) => record.publish && record.milestone && record.milestoneConfidence === "確認済み" && isExactDate(record.date))
    .map((record) =>
      makeOtdEvent({
        source: "tvMilestones",
        sourceId: `${record.date}:${record.program}`,
        date: record.date,
        kind: OTD_KIND.BROADCAST,
        detail: "初出演",
        title: `${record.program}（${record.milestone}）`,
        status: statusByDate(record.date, todayIso),
        target: { kind: "tvAppearances", focusDate: record.date },
        keys: [`any:tv:${record.date}`],
        refs: { songIds: (record.songs ?? []).map((song) => song.songId) },
      })
    );
}

// ⑩【v461 otd10】ライブ履歴に無い公演・フェスの出演（setlists.js の liveId が null の公演）。同じ日・同じ名前の部（1部・2部）は1件に
export function buildSetlistOnlyEvents(performances, todayIso) {
  const seen = new Set();
  const events = [];
  (performances ?? []).forEach((performance) => {
    if (performance.liveId || !isExactDate(performance.date) || !performance.title) return;
    const key = `${performance.date}|${performance.title}`;
    if (seen.has(key)) return;
    seen.add(key);
    const festival = performance.kind === "festival";
    events.push(
      makeOtdEvent({
        source: "setlists",
        sourceId: performance.id,
        date: performance.date,
        kind: OTD_KIND.HELD,
        detail: festival ? "フェスに出演" : "公演",
        title: performance.title,
        status: statusByDate(performance.date, todayIso),
        target: { kind: "liveHub", view: "setlistDetail", performanceId: performance.id },
        keys: [`perf:${key}`],
      })
    );
  });
  return events;
}

// 名指しの無い年表の公演（「TIF2017 でお披露目」など）は、同じ日の公演が1つだけなら、その公演と同じ出来事にする
function attachSameDayLive(historyEvents, structured) {
  const heldByDate = new Map();
  structured.forEach((event) => {
    if (!event || event.kind !== OTD_KIND.HELD) return;
    const liveKey = event.mergeKeys.find((key) => key.includes("|held|live:"));
    if (!liveKey) return;
    if (!heldByDate.has(event.date)) heldByDate.set(event.date, new Set());
    heldByDate.get(event.date).add(liveKey);
  });
  return historyEvents.map((event) => {
    if (!event || event.kind !== OTD_KIND.HELD) return event;
    const keys = heldByDate.get(event.date);
    if (!keys || keys.size !== 1) return event;
    return { ...event, mergeKeys: [...event.mergeKeys, ...keys] };
  });
}

// 全部の元データから、出来事の一覧（まとめる前）を作る。sources はテストで差し替える
export function collectOtdEvents({
  songs = SONGS,
  members = MEMBERS,
  lives = LIVE_EVENTS,
  anniversary = ANNIVERSARY_EVENTS,
  history = HISTORY_EVENTS,
  mvLedger = SEICHI_MV_LEDGER,
  otherReleases = CD_BONUS_OTHER_RELEASES,
  activities = MEMBER_ACTIVITIES,
  milestones = MV_MILESTONES,
  tvRecords = TV_APPEARANCE_RECORDS,
  performances = SETLIST_PERFORMANCES,
  todayIso = jstDateParts().iso,
} = {}) {
  const structured = [
    ...buildSongReleaseEvents(songs, todayIso),
    ...buildVideoReleaseEvents(otherReleases, todayIso),
    ...buildLiveEvents(lives, members, todayIso),
    ...buildMvEvents(mvLedger, songs, todayIso),
    ...buildMemberEvents(members, activities, todayIso),
    ...buildAnniversaryEvents(anniversary, songs, todayIso),
    ...buildMvMilestoneEvents(milestones, songs, todayIso),
    ...buildTvMilestoneEvents(tvRecords, todayIso),
    ...buildSetlistOnlyEvents(performances, todayIso),
  ];
  const historyRows = attachSameDayLive(buildHistoryEvents(history, todayIso), structured);
  return [...structured, ...historyRows].filter(Boolean);
}

// 索引は「日本時間の今日」ごとに1回だけ作る（日付が変わったら作り直す：予定が今日になる・過去になるため）
let cached = null;
export function getOtdIndex(todayIso = jstDateParts().iso) {
  if (cached?.todayIso === todayIso) return cached.index;
  const index = buildOtdIndex(collectOtdEvents({ todayIso }));
  cached = { todayIso, index };
  return index;
}

// 質問AI・画面から使う入口。month・day はその日の月日（1〜12・1〜31）。year は「今の年」（既定は日本時間の今年）。
// 返す形：{ month, day, year, isToday, today: [...今年のその日], past: [...去年まで・新しい順], later: [...year より後で今年まで], representative }
// 今日（日本時間）ではない日を引いたときは、言い方が「N年前の12月25日」「今年の12月25日」になる（「今日」と言わない）
// 出来事の形：{ date, year, kind, kindLabel, detail, title, status, target, yearsAgo, yearsAgoLabel, note, sources }
export function eventsOnDay(month, day, { year, now = new Date() } = {}) {
  const today = jstDateParts(now);
  const result = eventsOnDayFromIndex(getOtdIndex(today.iso), month, day, { year: Number.isInteger(year) ? year : today.year, todayMd: today.md, todayYear: today.year });
  return { ...result, representative: pickRepresentativeEvent(result.past) };
}

// 開発用の点検（NOTES の数）。366日のうちいくつの日に過去の出来事があるか、元データごとの数
export function onThisDayCoverage(now = new Date()) {
  return otdCoverage(getOtdIndex(jstDateParts(now).iso));
}
