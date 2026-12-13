// 【R24】答えの出典を、データのファイルと記録の id で表す（sources: [{ file, key }]）。
// 答えの画面の「情報源」（evidence の名前）はそのまま。こちらは、答えがどのデータのどの記録から来たかを機械で確かめるためのもの
// （評価の道具が、問題の evidence と比べて「正しいが根拠が違う」答えを数える）。
//
// 決め方（答えの種類と、答えの構造の id から。どの答えにも同じ決まりで当てる）：
//  - 答えの種類（intent）と情報源の名前 → ファイル
//  - 答えの構造（frame.byKind）・答えの id → 記録の id（曲・メンバー・ライブ・公演・作品・予定）

// 情報源の名前（evidence の label）とファイル。上から順に、当てはまるものを全部使う
const LABEL_FILES = [
  [/セットリスト|曲順/, "js/data/setlists.js"],
  [/ライブの記録|ライブの映像商品/, "js/data/liveHistory.js"],
  [/音楽番組/, "js/data/tvAppearances.js"],
  [/バラエティ|情報番組|テレビ出演の記録/, "js/data/tvVariety.js"],
  [/CM|企業コラボ/, "js/data/commercials.js"],
  [/YouTube/, "js/data/youtubeAppearances.js"],
  [/カレンダー|SCHEDULE/, "data/calendar/official-schedule-seed.json"],
  [/MV の台帳|MV の公開日/, "js/data/seichiMvLedger.js"],
  [/売上|チャート|Billboard|オリコン/, "js/data/cdSales.js"],
  [/特典映像|CD・特典/, "js/data/cdBonus.js"],
  [/個人活動|舞台・声優/, "js/data/memberActivities.js"],
  [/プロフィール|メンバーのデータ|生年月日|メンバーの紹介/, "js/data/members.js"],
  [/楽曲|曲・CD|クレジット/, "js/data/songs.js"],
  [/グループの歴史/, "js/data/groupHistory.js"],
  [/年表/, "js/data/historyEvents.js"],
  [/＝LOVE の紹介|グループの活動|姉妹グループ/, "js/data/groupInfo.js"],
  [/最新情報|NEWS/, "js/officialNewsData.js"],
  [/聖地/, "js/data/seichiSpots.js"],
];
// 答えの種類とファイル（情報源の名前が無い答えのため）
const INTENT_FILES = [
  [/^setlist|songPerformances|^perf|setlistSinger/, "js/data/setlists.js"],
  [/^show|^live|firstLive|firstOneMan|graduationConcert|tourStartEnd|anniversaryLive|announcedAtLive/, "js/data/liveHistory.js"],
  [/musicTv|^tvSong|firstTvAppearance|sameDayTv|^program/, "js/data/tvAppearances.js"],
  [/variety|^memberTv|^regulars|groupPrograms/, "js/data/tvVariety.js"],
  [/commercial|brand/i, "js/data/commercials.js"],
  [/youtube|viewCount/, "js/data/youtubeAppearances.js"],
  [/calendar|^event|birthdaysInRange|dateEvents|activitySchedule|countdown/, "data/calendar/official-schedule-seed.json"],
  [/^mv/, "js/data/seichiMvLedger.js"],
  [/sales|streaming|cdSalesTop/, "js/data/cdSales.js"],
  [/bonus|^type|liveVideo|showVideo/, "js/data/cdBonus.js"],
  [/^member(Activit|Radio|Drama|Record|Commercials|YoutubeChannel|TextSearch|ByRecordText)|production/, "js/data/memberActivities.js"],
  [/^member_|memberProfile|membervoice|memberstage/, "js/data/memberProfiles.js"],
  [/^member|^age|birthday|^height|zodiac|blood|leader|roleMember|graduat|sameAttribute|sameAge|bornYear|birthplace|birthMonth/, "js/data/members.js"],
  [/song|center|release|^work|single|album|unitSongs|tracks|coupling|lyricist|Credits|animeSongs/, "js/data/songs.js"],
  [/^group|founding|anniversaryCount|historyEvent/, "js/data/groupInfo.js"],
  [/sisterGroups/, "js/data/sisterGroups.js"],
  [/^news/, "js/officialNewsData.js"],
  [/appNavigation/, "js/qaActions.js"],
];
// 記録の種類とファイル（記録の id を書くファイル）
const KIND_FILES = { songs: "js/data/songs.js", members: "js/data/members.js", lives: "js/data/liveHistory.js", performances: "js/data/setlists.js", works: "js/data/cdBonus.js" };
const MAX_SOURCES = 12;

export function deriveAnswerSources(answer, frame = null) {
  if (!answer || answer.status === "unknown") return [];
  const files = new Set();
  (answer.evidence ?? []).forEach((item) => LABEL_FILES.forEach(([pattern, file]) => pattern.test(String(item?.label ?? "")) && files.add(file)));
  INTENT_FILES.forEach(([pattern, file]) => pattern.test(String(answer.intent ?? "")) && files.add(file));
  const sources = [];
  const push = (file, key) => {
    if (!file || sources.length >= MAX_SOURCES || sources.some((entry) => entry.file === file && entry.key === key)) return;
    sources.push({ file, key: key ?? null });
  };
  // 【R25】答えを作った部品が、使った記録（ファイルと id）を直接書いたもの（状態の質問・聖地の逆引き・記録の集合など）
  (answer.sourceRecords ?? []).forEach((entry) => push(entry?.file, entry?.key ?? null));
  // 記録の id（答えの構造から）
  const byKind = frame?.byKind ?? answer.frame?.byKind ?? {};
  // 「perf:」で始まるライブの id は、ライブの記録のカードが無い公演（フェスなど）：曲順のデータの公演の id
  const fileOfId = (kind, id) => (kind === "lives" && String(id).startsWith("perf:") ? [KIND_FILES.performances, String(id).slice(5)] : [KIND_FILES[kind], id]);
  Object.entries(byKind).forEach(([kind, ids]) => (ids ?? []).slice(0, 6).forEach((id) => push(...fileOfId(kind, id))));
  [answer.answerSongId, answer.subjectSongId].filter(Boolean).forEach((id) => push(KIND_FILES.songs, id));
  [answer.answerMemberId, answer.pickedMemberId, ...(answer.answerMemberIds ?? [])].filter(Boolean).slice(0, 6).forEach((id) => push(KIND_FILES.members, id));
  if (answer.subjectPerfId) push(KIND_FILES.performances, answer.subjectPerfId);
  if (answer.selectedLiveId) push(...fileOfId("lives", answer.selectedLiveId));
  if (answer.subjectWorkId) push(KIND_FILES.works, answer.subjectWorkId);
  (answer.refs ?? []).slice(0, 6).forEach((ref) => {
    if (ref?.type === "event") push("data/calendar/official-schedule-seed.json", ref.id);
    else if (ref?.type === "activity") push("js/data/memberActivities.js", ref.id);
    else if (ref?.type === "commercial") push("js/data/commercials.js", ref.id);
    else if (ref?.type === "tv") push("js/data/tvAppearances.js", ref.id);
  });
  // ファイルだけ分かるもの（記録の id が無い）
  files.forEach((file) => { if (!sources.some((entry) => entry.file === file)) push(file, null); });
  return sources;
}
