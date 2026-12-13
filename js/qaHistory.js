// 質問AI：グループの歴史（活動休止と復帰・曲ごとの参加・センター交代・確かめたエピソード）の答え方（2026-12-14 v447 history 係）。
// データは js/data/groupHistory.js（休止・参加の例外・エピソード）と songs.js・members.js を js/songParticipation.js で組み合わせる。
// 例の質問を丸暗記せず、「人」「曲」「休止・復帰・センター・MV・参加」の言葉の組み合わせで読む。当てはまらなければ null（今までの答え方へ）。
// 答えの文：短い事実の質問は簡潔に。背景・理由・エピソードを聞かれたときだけ、事実／本人の発言／出典／前向きな受け止めを分けて丁寧に。

import { SONGS, CATEGORY } from "./data/songs.js";
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { MEMBER_HIATUS, HISTORY_EPISODES, HIATUS_SCOPE_NOTE, HIATUS_VS_CENTER_CHANGE } from "./data/groupHistory.js";
import { getMemberHiatuses, describeSongParticipation, songsMemberDidNotSing, songsReleasedDuring, isDateInHiatus } from "./songParticipation.js";
import { makeResultSet, songItems, memberItems } from "./qaResultSet.js";
import { QA_MEMBER_NAME_PARTS } from "./data/qaPhrases.js";
import { MEMBER_PROFILES } from "./data/memberProfiles.js";

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const nameOf = (memberId) => MEMBER_BY_ID.get(memberId)?.name ?? memberId;
const SCOPE = "アプリに登録された情報だけで答えています。登録に無いことは、実際に無かったという意味ではありません。";

const HIATUS_WORD = /活動休止|休止|休養|療養|お休み(して|し|を|中|期間)|休んで(い)?(た|る)|休んだ|休みの(間|期間|時期)|休みに入|休み中|休み期間|活休|いない間|いなかった(間|時期|とき|頃|ころ)|不在/;
const RETURN_WORD = /復帰|活動再開|再開|戻って(き)?(た|て)|戻った|帰ってきて|帰ってきた/;
const WHEN_WORD = /いつ|何年|何月|期間|時期|どのくらい|どれくらい|どれぐらい|何か月|何ヶ月|何カ月|日付|何日/;
const COUNT_WORD = /何回|何度|回数|何度目/;
const CENTER_WORD = /センター/;
const MV_WORD = /MV|ミュージックビデオ|PV|ＭＶ/i;
const STEP_DOWN_WORD = /降り|おり(た|る|て)|辞め|やめ(た|る|て)|退い|外れ|交代|変わ(っ|る)|代わ(っ|る)|譲|降板|辞退|降ろ/;
const WHY_WORD = /なぜ|なんで|何で|どうして|理由|経緯|きっかけ|わけ|訳|自分から|自ら|本人の意思|意志|気持ち|思い|背景|詳しく|後悔/;
const EPISODE_WORD = /エピソード|裏話|撮影秘話|秘話|背景|経緯|きっかけ|どうやって決|どんな話|思い出|制作/;
const NOT_JOIN_WORD = /参加(して)?(い)?ない|不参加|参加しなかった|参加できなかった|出て(い)?ない|出なかった|いない(シングル|曲|MV|作品)|抜けて|欠けて|入って(い)?ない|歌って(い)?ない/;
const SING_COUNT_WORD = /何人|人数|誰が歌|歌って(い)?る(の|人|メンバー)?(は|って)?(誰|だれ)|歌唱メンバー|参加(して(い)?る)?(メンバー|人|者)|参加者|メンバーは(誰|だれ)/;
const APPEAR_WORD = /出て(い)?る|出演|映って|いる[？?]?$|出てた|出てる|入って(い)?る/;

function link(kind, fields, label) {
  return { label, target: { kind, ...fields } };
}
const memberLink = (memberId) => link(MEMBER_BY_ID.get(memberId)?.status === MEMBER_STATUS.GRADUATED ? "membersList" : "member", { memberId }, `${nameOf(memberId)}の個人ページ`);
const songLink = (songId) => link("song", { songId }, `収録曲一覧で${songLabel(SONG_BY_ID.get(songId) ?? { title: "" })}を見る`);
const historyLink = () => link("discography", { tab: "history" }, "＝LOVE の年表を見る");

function formatDate(dateText) {
  const [year, month, day] = String(dateText ?? "").split("-").map(Number);
  if (!year) return "";
  if (!month) return `${year}年`;
  if (!day) return `${year}年${month}月`;
  return `${year}年${month}月${day}日`;
}

function evidenceOf(label, sources) {
  return { label, checkedAt: "2026-12-14", urls: (sources ?? []).map((source) => source.url).filter(Boolean).slice(0, 4) };
}

function answer(intent, fields) {
  return { status: "answer", intent, text: "", details: [], evidence: [], links: [], candidates: [], related: [], note: SCOPE, listFinal: true, ...fields, handled: ["history", ...(fields.handled ?? [])] };
}

function songLabel(song) {
  // 曲名そのものが「」で囲まれている曲（「君と私の歌」など）は、かっこを重ねない
  return /^「.*」$/.test(song.title) ? song.title : `「${song.title}」`;
}

// 休止の期間を短く（「2019年9月12日の公演を区切りに〜2020年9月6日に復帰」）
function periodText(record) {
  const start = record.lastStageDate ? `${formatDate(record.lastStageDate)}の${record.lastStageLabel}を区切りに` : `${formatDate(record.from)}から`;
  const end = record.resumedDate ? `${formatDate(record.resumedDate)}に活動を再開し` : "まだ再開の発表はありません。";
  return `${start}${record.wording === "休養" ? "休養し" : "休止し"}、${end}`;
}

function durationText(record) {
  if (!record.resumedDate) return "";
  const from = new Date(`${record.lastStageDate ?? record.from}T00:00:00Z`);
  const to = new Date(`${record.resumedDate}T00:00:00Z`);
  const days = Math.round((to - from) / 86400000);
  if (days >= 330) return "約1年";
  if (days >= 45) return `約${Math.round(days / 30)}か月`;
  return "約1か月";
}

function participationWord(view, memberId) {
  if (!view) return "";
  if (view.absent.some((row) => row.member.id === memberId)) {
    const row = view.absent.find((entry) => entry.member.id === memberId);
    return row.exception.confidence === "confirmed" ? "不参加（公式）" : "不参加とされている";
  }
  if (view.isUnit && !view.singers.some((member) => member.id === memberId)) return "ユニット曲（歌唱メンバーではない）";
  if (view.singers.some((member) => member.id === memberId)) return "参加";
  return "不明";
}

// 名前の言い方（今の別名の表：qaPhrases.js の名前の部分・memberProfiles.js の愛称）。曲名と一緒のとき、ふつうの読み取りで人が取れないことがある
// （「CAMEO の MV に瞳は出ている？」）ので、歴史の答え方の中でだけ補う。同じ字の人が2人いる名字（齋藤・齊藤・斎藤）は使わない
const NAME_TERMS = MEMBERS.flatMap((member) => {
  const parts = QA_MEMBER_NAME_PARTS[member.id] ?? {};
  const nicknames = (MEMBER_PROFILES.find((profile) => profile.memberId === member.id)?.nicknames ?? []).map((nickname) => nickname.text);
  return [member.name, parts.given, /齋藤|齊藤|斎藤/.test(parts.family ?? "") ? null : parts.family, ...nicknames].filter((term) => term && term.length >= 1).map((term) => ({ term, id: member.id }));
}).sort((a, b) => b.term.length - a.term.length);
function namesIn(raw) {
  let rest = raw.replace(/「[^」]*」/g, " ");
  // 曲名に入っている字（「君と私の歌」など）は外してから探す
  for (const song of SONGS) if (song.title.length >= 2) rest = rest.split(song.title).join(" ");
  const ids = [];
  for (const { term, id } of NAME_TERMS) {
    if (rest.includes(term)) {
      if (!ids.includes(id)) ids.push(id);
      rest = rest.split(term).join(" ");
    }
  }
  return ids;
}

function oneMember(parsed) {
  if (parsed.memberIds?.length === 1) return parsed.memberIds[0];
  if (parsed.memberIds?.length) return null;
  const found = namesIn(parsed.raw);
  return found.length === 1 ? found[0] : null;
}

// ===== 1. センターを降りた理由・経緯（本人の発言は動画の内容を伝えた記事の範囲で） =====
function answerCenterStepDown(parsed) {
  const raw = parsed.raw;
  const episode = HISTORY_EPISODES.find((entry) => entry.id === "ep-takamatsu-center-change");
  if (!episode) return null;
  const memberId = oneMember(parsed);
  const aboutHitomi = memberId === "takamatsu-hitomi" || (!memberId && /11(枚目|th|作目)|あの子コンプレックス|11thシングル/.test(raw)) || (namesIn(raw).includes("takamatsu-hitomi") && !namesIn(raw).some((id) => !["takamatsu-hitomi", "sasaki-maika"].includes(id)));
  const aboutMaikaTakeover = (memberId === "sasaki-maika" || (namesIn(raw).includes("sasaki-maika") && namesIn(raw).includes("takamatsu-hitomi"))) && CENTER_WORD.test(raw) && /変わ|交代|代わ|譲|引き継|なった経緯|になった/.test(raw) && WHY_WORD.test(raw);
  if (!(aboutHitomi || aboutMaikaTakeover)) return null;
  if (!CENTER_WORD.test(raw) || !(STEP_DOWN_WORD.test(raw) || aboutMaikaTakeover) || !(WHY_WORD.test(raw) || /本当|ほんと/.test(raw))) return null;
  if (HIATUS_WORD.test(raw) && /違い|ちがい/.test(raw)) return null;
  // 「発表した年に出たシングル」など、理由ではなく別のものを聞いている文
  if (/(した|の)年|年に|発売|どれ|何年|いつ|何枚目|曲は/.test(raw)) return null;
  const s = episode.statement;
  const ownChoice = /自分から|自ら|本人の意思|意志|自分で/.test(raw);
  const lead = ownChoice
    ? "はい。髙松瞳は、自分からプロデューサーの指原莉乃にセンターを降りたいと申し出ました。"
    : "髙松瞳は、自分からプロデューサーの指原莉乃に申し出て、11thシングルから表題曲のセンターを降りました。";
  const text = `${lead}2022年4月29日の公式 YouTube の動画で本人が話したところでは、今の＝LOVE は自分がセンターではないほうがもっと上を目指せるのではと考え、「自分がセンターではない＝LOVE を見てみたい」と思ったそうです。センターを降りたことは後悔していないとも話しています。11thシングル「あの子コンプレックス」のセンターは佐々木舞香です。ファンとしては、グループがさらに上を目指すことを考えて本人が自分で選んだ決断だと受け止められます。`;
  return answer("historyCenterStepDown", {
    text,
    details: [
      `事実：${episode.fact}`,
      `本人の発言（${s.where}）：${s.summary}`,
      `ファンとしての受け止め：${episode.appreciation}`,
      `確かめ方：${episode.verifyNote}`,
    ],
    answerMemberIds: ["takamatsu-hitomi", "sasaki-maika"],
    answerSongId: "ano-ko-complex",
    evidence: [evidenceOf("グループの歴史のデータ（公式 YouTube・音楽ナタリー・ticketjam magazine・オリコンニュース）", episode.sources)],
    links: [memberLink("takamatsu-hitomi"), songLink("ano-ko-complex"), historyLink()],
    sourceKinds: ["fact", "statement", "appreciation"],
    handled: ["reason"],
  });
}

// ===== 2. 活動休止の時期・回数・復帰の日 =====
function answerHiatusFacts(parsed) {
  const raw = parsed.raw;
  const memberId = oneMember(parsed);
  const asksHiatus = HIATUS_WORD.test(raw);
  const asksReturn = RETURN_WORD.test(raw);
  if (!asksHiatus && !asksReturn) return null;
  // 休止の時期の曲・センター・不参加は下の答え方で
  if (/曲|シングル|MV|センター|発売|リリース|出た|作品|アルバム|セトリ/.test(raw) || (!asksReturn && /ライブ|公演/.test(raw))) return null;
  if (/エピソード|裏話|秘話/.test(raw)) return null;
  if (/違い|ちがい/.test(raw)) return null;
  if (!memberId) {
    // 「活動休止したことがあるメンバーは？」（人の指定が無い）
    if (!(asksHiatus && /メンバー|誰|だれ|人|何人/.test(raw))) return null;
    const ids = [...new Set(MEMBER_HIATUS.map((record) => record.memberId))];
    const now = /(今|いま|現在)|中の|中は|している|してる/.test(raw) && !/ことがある|したことある|した人|したメンバー|これまで|今まで|歴代/.test(raw);
    const current = now ? MEMBER_HIATUS.filter((record) => !record.resumedDate) : [];
    return answer("historyHiatusMembers", {
      text: `${now ? (current.length ? `今、活動を休んでいるのは${current.map((record) => nameOf(record.memberId)).join("・")}です。` : "アプリに登録されている記録では、今、活動休止・休養中のメンバーはいません。") : ""}${now ? "これまでに" : ""}公式に活動休止・休養が発表されたことがあるメンバーは、${ids.length}人：${ids.map((id) => `${nameOf(id)}（${getMemberHiatuses(id).length}回）`).join("・")}です。${HIATUS_SCOPE_NOTE}`,
      details: MEMBER_HIATUS.map((record) => `${nameOf(record.memberId)}：${periodText(record)}ました`),
      answerMemberIds: ids,
      resultSet: makeResultSet("member", "活動休止したことがあるメンバー", memberItems(ids.map((id) => MEMBER_BY_ID.get(id)).filter(Boolean)), "given"),
      evidence: [evidenceOf("グループの歴史のデータ（公式NEWS）", MEMBER_HIATUS.flatMap((record) => record.sources.filter((source) => source.basis === "official")))],
      links: ids.map(memberLink),
    });
  }
  const records = getMemberHiatuses(memberId);
  const name = nameOf(memberId);
  if (!records.length) {
    if (!(asksHiatus || asksReturn)) return null;
    return answer("historyHiatusNone", {
      status: "notFound",
      text: `${name}について、公式に発表された活動休止・休養の記録は、アプリに登録されていません。${HIATUS_SCOPE_NOTE}`,
      answerMemberIds: [memberId],
      evidence: [evidenceOf("グループの歴史のデータ", [])],
      links: [memberLink(memberId)],
    });
  }
  const asksCount = COUNT_WORD.test(raw);
  const last = records.at(-1);
  let text;
  if (asksCount) {
    text = `${name}が公式に活動を休んだのは${records.length}回です。${records.map((record, index) => `${records.length > 1 ? `${index + 1}回目は` : ""}${formatDate(record.from)}〜${record.resumedDate ? formatDate(record.resumedDate) : "（再開は未発表）"}（${record.wording}・${durationText(record)}）`).join("、")}。`;
  } else if (asksReturn && !(asksHiatus && WHEN_WORD.test(raw) && !/復帰|再開/.test(raw))) {
    const ordinal = /1回目|一回目|最初/.test(raw) ? records[0] : /2回目|二回目/.test(raw) ? records[1] ?? null : null;
    const targets = ordinal ? [ordinal] : records;
    text = `${name}は${targets.map((record) => `${formatDate(record.resumedDate)}、${record.resumedAtLabel}で活動を再開しました（${formatDate(record.from)}からの${record.wording}・${durationText(record)}）`).join("。また、")}。`;
    if (targets.length === 1 && targets[0].afterReturn) text += targets[0].afterReturn;
  } else {
    text = `${name}は${records.map((record) => `${periodText(record)}ました（${durationText(record)}）`).join("。また、")}。`;
    if (records.length === 1 && records[0].afterReturn) text += records[0].afterReturn;
  }
  return answer("historyHiatus", {
    text,
    details: [...records.map((record) => `${record.fact}（${record.officialReason}。病名などの詳しい事情は公表されていないため、載せていません）`), HIATUS_SCOPE_NOTE],
    answerMemberIds: [memberId],
    evidence: [evidenceOf("グループの歴史のデータ（公式NEWS・報道）", records.flatMap((record) => record.sources))],
    links: [memberLink(memberId), historyLink()],
    hiatusIds: records.map((record) => record.id),
    contextHiatusId: last.id,
  });
}

// 休止の記録を1つ選ぶ（「1回目」「2回目」「2018年」「2024年」が無ければ、全部）
function pickRecords(parsed, memberId) {
  const records = getMemberHiatuses(memberId);
  const raw = parsed.raw;
  if (/1回目|一回目|最初の(休止|休養|お休み)/.test(raw)) return records.slice(0, 1);
  if (/2回目|二回目/.test(raw)) return records.slice(1, 2);
  const year = /(20\d\d)年/.exec(raw)?.[1];
  if (year) {
    const hit = records.filter((record) => String(record.from).startsWith(year) || String(record.resumedDate ?? "").startsWith(year));
    if (hit.length) return hit;
  }
  return records;
}

// ===== 3. 休止の間に出た曲・その時期のセンター =====
function answerHiatusSongs(parsed) {
  const raw = parsed.raw;
  const memberId = oneMember(parsed);
  if (!memberId || !HIATUS_WORD.test(raw)) return null;
  if (!/曲|シングル|作品|発売|リリース|出た|センター/.test(raw)) return null;
  // 公演・ライブで歌った曲（曲順）は、公演の答え方
  if (/公演|ライブ|コンサート|ステージ|歌った|披露|セトリ|曲目/.test(raw)) return null;
  if (NOT_JOIN_WORD.test(raw) && !/発売|リリース|出た/.test(raw)) return null;
  if (MV_WORD.test(raw) && !/センター/.test(raw)) return null;
  const records = pickRecords(parsed, memberId);
  if (!records.length) return null;
  const name = nameOf(memberId);
  const titleOnly = /表題曲|シングル/.test(raw) && !/カップリング|全部の曲|すべての曲|全曲/.test(raw);
  const rows = records.map((record) => ({ record, songs: songsReleasedDuring(record).filter((song) => !titleOnly || song.category === CATEGORY.TITLE_TRACK) }));
  const allSongs = rows.flatMap((row) => row.songs);
  if (CENTER_WORD.test(raw) && !/初め|最初/.test(raw)) {
    const titles = allSongs.filter((song) => song.category === CATEGORY.TITLE_TRACK && song.center?.length);
    if (!titles.length) {
      return answer("historyHiatusCenter", { status: "notFound", text: `${name}が休んでいた間（${records.map((record) => `${formatDate(record.from)}〜${formatDate(record.resumedDate)}`).join("・")}）に発売された表題曲は、アプリに登録されていません。`, answerMemberIds: [memberId], links: [memberLink(memberId)] });
    }
    return answer("historyHiatusCenter", {
      text: `${name}が休んでいた間に出た表題曲のセンターは、${titles.map((song) => `${songLabel(song)}（${song.single?.replace(/「.*$/, "")}・${formatDate(song.releaseDate)}）が${song.center.join("・")}${song.centerType === "double" ? "のWセンター" : ""}`).join("、")}です。`,
      details: [`休んでいた期間：${records.map((record) => `${formatDate(record.from)}〜${formatDate(record.resumedDate)}`).join("・")}`, "センターは曲のデータ（songs.js）による。"],
      answerMemberIds: [...new Set(titles.flatMap((song) => song.center))].map((centerName) => MEMBERS.find((member) => member.name === centerName)?.id).filter(Boolean),
      contextMemberIds: [memberId],
      resultSet: makeResultSet("song", `${name}が休んでいた間に出た表題曲`, songItems(titles), "given"),
      evidence: [evidenceOf("グループの歴史のデータ・楽曲データ（センター）", records.flatMap((record) => record.sources).slice(0, 2))],
      links: [memberLink(memberId), historyLink()],
    });
  }
  if (!allSongs.length) {
    return answer("historyHiatusSongs", { status: "notFound", text: `${name}が休んでいた間（${records.map((record) => `${formatDate(record.from)}〜${formatDate(record.resumedDate)}`).join("・")}）に発売された曲は、アプリに登録されていません。`, answerMemberIds: [memberId], links: [memberLink(memberId)] });
  }
  const lines = rows.filter((row) => row.songs.length).map((row) => `${row.record.lastStageDate ? `${formatDate(row.record.lastStageDate)}の公演のあと` : formatDate(row.record.from)}〜${formatDate(row.record.resumedDate)}の復帰まで：${row.songs.map((song) => `${songLabel(song)}（${participationWord(describeSongParticipation(song), memberId)}）`).join("・")}`);
  return answer("historyHiatusSongs", {
    text: `${name}が休んでいた間に発売された${titleOnly ? "表題曲" : "曲"}は${allSongs.length}曲です。${lines.join("。")}。発売日が休みの間でも、参加したかどうかは別に確かめた記録で答えています。`,
    details: allSongs.map((song) => `${songLabel(song)}：${formatDate(song.releaseDate)}発売・${song.category}`),
    answerMemberIds: [memberId],
    resultSet: makeResultSet("song", `${name}が休んでいた間に発売された${titleOnly ? "表題曲" : "曲"}`, songItems(allSongs), "given"),
    evidence: [evidenceOf("グループの歴史のデータ・楽曲データ（発売日）", records.flatMap((record) => record.sources).slice(0, 3))],
    links: [memberLink(memberId), historyLink()],
  });
}

// ===== 4. 参加していないシングル・曲・MV =====
function answerNotParticipated(parsed) {
  const raw = parsed.raw;
  const memberId = oneMember(parsed);
  if (!memberId || !NOT_JOIN_WORD.test(raw) || parsed.songIds?.length) return null;
  if (!/シングル|曲|MV|作品|表題曲|ミュージックビデオ|PV/i.test(raw)) return null;
  // ライブ・セトリ・番組の「出ていない」は別の答え方
  if (/ライブ|公演|セトリ|番組|テレビ|ラジオ|ユニット|ソロ|何人|\d人|人以上|人で/.test(raw)) return null;
  const name = nameOf(memberId);
  const member = MEMBER_BY_ID.get(memberId);
  const asksMv = MV_WORD.test(raw);
  const titleOnly = /表題曲|シングル/.test(raw) && !/カップリング|全部の曲|全曲/.test(raw);
  const absentSongs = songsMemberDidNotSing(memberId).filter((song) => !titleOnly || song.category === CATEGORY.TITLE_TRACK);
  const afterGraduation = member?.graduationDate ? SONGS.filter((song) => song.releaseDate && song.releaseDate >= member.graduationDate) : [];
  if (asksMv) {
    const views = SONGS.map((song) => describeSongParticipation(song)).filter(Boolean);
    const mvAbsent = views.filter((view) => view.mvAbsent.some((row) => row.member.id === memberId)).map((view) => view.song);
    const mvUnknown = views.filter((view) => view.mvUnknown.some((row) => row.member.id === memberId)).map((view) => view.song);
    if (!mvAbsent.length && !mvUnknown.length) {
      return answer("historyMvAbsent", { status: "notFound", text: `${name}が出ていない MV の記録は、アプリに登録されていません（MV の出演者の一覧は登録していないので、確かめられた不参加だけを答えています）。`, answerMemberIds: [memberId], links: [memberLink(memberId)] });
    }
    return answer("historyMvAbsent", {
      text: `${name}が休んでいた時期の MV で、出ていないと確かめられたのは${mvAbsent.length ? mvAbsent.map(songLabel).join("・") : "ありません"}${mvUnknown.length ? `。${mvUnknown.map(songLabel).join("・")}は、休んでいた時期の作品ですが、MV の出演者を公式の情報で確かめられていないため「不明」としています` : ""}。`,
      details: [...mvAbsent, ...mvUnknown].map((song) => `${songLabel(song)}：${describeSongParticipation(song).exceptions.find((entry) => entry.memberId === memberId)?.note ?? ""}`),
      answerMemberIds: [memberId],
      resultSet: mvAbsent.length ? makeResultSet("song", `${name}が出ていない MV`, songItems(mvAbsent), "given") : null,
      evidence: [evidenceOf("グループの歴史のデータ（曲ごとの参加の例外）", describeSongParticipation(mvAbsent[0] ?? mvUnknown[0]).exceptions.flatMap((entry) => entry.sources))],
      links: [memberLink(memberId)],
    });
  }
  if (!absentSongs.length && !afterGraduation.length) {
    return answer("historyNotParticipated", { status: "notFound", text: `${name}が参加していない${titleOnly ? "シングル" : "曲"}の記録は、アプリに登録されていません（休止などで参加しなかったと確かめられた曲だけを答えています。ユニット曲で歌唱メンバーでない曲は「不参加」に入れていません）。`, answerMemberIds: [memberId], links: [memberLink(memberId)] });
  }
  const works = [...new Map(absentSongs.map((song) => [song.workId, song])).values()];
  const titleSongs = absentSongs.filter((song) => song.category === CATEGORY.TITLE_TRACK);
  const exceptions = [...new Set(absentSongs.flatMap((song) => describeSongParticipation(song).absent.filter((row) => row.member.id === memberId).map((row) => row.exception)))];
  const confirmedWorks = new Set(exceptions.filter((entry) => entry.confidence === "confirmed").map((entry) => entry.workId));
  const workLine = (song) => `${song.single?.replace(/「.*$/, "").replace(/収録.*$/, "")}${songLabel(SONGS.find((entry) => entry.workId === song.workId && entry.category === CATEGORY.TITLE_TRACK) ?? song)}${confirmedWorks.has(song.workId) ? "（公式の発表で不参加）" : "（不参加とされている）"}`;
  let text = titleOnly
    ? `${name}が参加していない表題曲（シングル）は、${titleSongs.map(workLine).join("・")}です。どちらも活動休止中の作品です。`
    : `${name}が歌唱に参加していないのは、活動休止中の${works.map(workLine).join("・")}の曲です（${absentSongs.map(songLabel).join("・")}）。`;
  if (afterGraduation.length) text += `また、${formatDate(member.graduationDate)}の卒業のあとに出た曲には参加していません。`;
  return answer("historyNotParticipated", {
    text,
    details: exceptions.map((entry) => `${entry.note}`),
    answerMemberIds: [memberId],
    resultSet: makeResultSet("song", `${name}が参加していない${titleOnly ? "表題曲" : "曲"}`, songItems(titleOnly ? titleSongs : absentSongs), "given"),
    evidence: [evidenceOf("グループの歴史のデータ（曲ごとの参加の例外）", exceptions.flatMap((entry) => entry.sources))],
    links: [memberLink(memberId), ...(titleOnly ? titleSongs : absentSongs).slice(0, 2).map((song) => songLink(song.id))],
  });
}

// ===== 5. 復帰して最初のセンター／最初の曲 =====
function answerFirstAfterReturn(parsed) {
  const raw = parsed.raw;
  const memberId = oneMember(parsed);
  if (!memberId || !RETURN_WORD.test(raw) || !/(最初|初めて|はじめて|一番最初|1曲目|最初に)/.test(raw)) return null;
  if (!/曲|シングル|センター|作品|表題曲/.test(raw)) return null;
  // 復帰の公演で歌った曲（セトリ）は別の答え方
  if (/歌った|歌って|披露|セトリ|ライブ|公演|コンサート|パシフィコ|曲目/.test(raw)) return null;
  const records = pickRecords(parsed, memberId).filter((record) => record.resumedDate);
  if (!records.length) return null;
  const name = nameOf(memberId);
  const asksCenter = CENTER_WORD.test(raw);
  const titleOnly = /表題曲|シングル/.test(raw);
  const rows = records.map((record) => {
    const after = SONGS.filter((song) => song.releaseDate && song.releaseDate >= record.resumedDate && (!titleOnly || song.category === CATEGORY.TITLE_TRACK))
      .filter((song) => !asksCenter || (song.center ?? []).includes(name))
      .sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)) || SONGS.indexOf(a) - SONGS.indexOf(b));
    return { record, song: after[0] ?? null };
  }).filter((row) => row.song);
  if (!rows.length) return null;
  const text = rows.map((row) => `${records.length > 1 || rows.length > 1 ? `${formatDate(row.record.resumedDate)}の復帰のあと、` : `${name}が${formatDate(row.record.resumedDate)}に復帰して`}最初に${asksCenter ? "センターを務めた" : "出た"}${titleOnly ? "表題曲" : "曲"}は${songLabel(row.song)}（${row.song.single?.replace(/収録.*$/, "")}・${formatDate(row.song.releaseDate)}発売${asksCenter && row.song.centerType === "double" ? `・${row.song.center.join("・")}のWセンター` : ""}）です`).join("。") + "。";
  return answer("historyFirstAfterReturn", {
    text,
    details: rows.map((row) => `${row.record.fact}`),
    answerMemberIds: [memberId],
    answerSongId: rows.length === 1 ? rows[0].song.id : null,
    resultSet: makeResultSet("song", `${name}の復帰のあと最初の${asksCenter ? "センター曲" : "曲"}`, songItems(rows.map((row) => row.song)), "given"),
    evidence: [evidenceOf("グループの歴史のデータ・楽曲データ（センター・発売日）", rows.flatMap((row) => row.record.sources).slice(0, 3))],
    links: [memberLink(memberId), songLink(rows[0].song.id)],
  });
}

// ===== 5.5 初めてシングル（表題曲）のセンターを務めた曲（「シングルのセンター」は表題曲のセンター） =====
function answerFirstSingleCenter(parsed) {
  const raw = parsed.raw;
  const memberId = oneMember(parsed);
  if (!memberId || RETURN_WORD.test(raw) || !/(初めて|はじめて|最初)/.test(raw) || !/シングル(の)?センター/.test(raw) || /カップリング|ユニット/.test(raw)) return null;
  const name = nameOf(memberId);
  const song = SONGS.filter((entry) => entry.category === CATEGORY.TITLE_TRACK && (entry.center ?? []).includes(name)).sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)))[0];
  if (!song) return null;
  return answer("historyFirstSingleCenter", {
    text: `${name}が初めてシングル（表題曲）のセンターを務めたのは${songLabel(song)}（${song.single}・${formatDate(song.releaseDate)}発売${song.centerType === "double" ? `・${song.center.join("・")}のWセンター` : ""}）です。`,
    details: ["「シングルのセンター」は、シングルの表題曲のセンターとして数えています（カップリング曲のセンターは含めていません）。"],
    answerMemberIds: [memberId],
    answerSongId: song.id,
    evidence: [evidenceOf("楽曲データ（センター・発売日）", [])],
    links: [songLink(song.id), memberLink(memberId)],
  });
}

// ===== 6. 曲の参加者（何人で歌う・誰が歌う・卒業メンバーも含めて） =====
function answerSongParticipants(parsed) {
  const raw = parsed.raw;
  if (parsed.songIds?.length !== 1) return null;
  const song = SONG_BY_ID.get(parsed.songIds[0]);
  const view = describeSongParticipation(song);
  if (!view || view.basis === "none") return null;
  // 「CAMEO と同じシングルのソロ曲は誰が歌ってる？」：その曲ではなく、同じ CD のほかの曲を聞いている
  if (/同じ(シングル|CD|作品|アルバム)|に入って(い)?る|収録|カップリング/.test(raw) || (!view.isUnit && /ソロ|ユニット/.test(raw))) return null;
  const memberId = oneMember(parsed);
  const asksMv = MV_WORD.test(raw);
  // 「CAMEO の MV に瞳は出ている？」「Want you は舞香も歌ってる？」：1人の参加
  if (memberId && (APPEAR_WORD.test(raw) || /歌って|参加|入って|いる[？?]?$|いた[？?]?$/.test(raw))) {
    if (!asksMv && !/歌|参加|入って|いる|いた/.test(raw)) return null;
    const name = nameOf(memberId);
    const exception = view.exceptions.find((entry) => entry.memberId === memberId) ?? null;
    const singing = participationWord(view, memberId);
    if (asksMv) {
      const status = exception?.mv ?? null;
      let text;
      if (status === "absent") text = `いいえ。${songLabel(song)}の MV に${name}は出ていません（${name}の活動休止中の作品で、${exception.mvNote ?? exception.note}）。`;
      else if (status === "unknown") text = `${songLabel(song)}は${name}が活動休止中の作品で、歌唱は${singing === "不参加（公式）" ? "公式の発表で不参加" : "不参加とされています"}。MV の出演者は公式の情報で確かめられていないため、MV に出ているかは「不明」です。`;
      else if (singing === "参加") text = `${songLabel(song)}の歌唱には${name}も参加しています。MV の出演者の一覧はアプリに登録していないため、MV に映っているかは確かめられません。`;
      else if (singing.startsWith("ユニット曲")) text = `${songLabel(song)}は${song.members.join("・")}の${song.members.length === 1 ? "ソロ曲" : "ユニット曲"}で、${name}は歌唱メンバーではありません。MV の出演者の一覧はアプリに登録していません。`;
      else text = `${songLabel(song)}の発売の日（${formatDate(song.releaseDate)}）に、${name}は＝LOVE にいなかったため、歌唱には参加していません。`;
      return answer("historySongMember", {
        text,
        details: exception ? [exception.note] : [],
        answerMemberIds: [memberId],
        answerSongId: song.id,
        evidence: [evidenceOf(exception ? "グループの歴史のデータ（曲ごとの参加の例外）" : "楽曲データ・メンバーのデータ（加入日・卒業日）", exception?.sources ?? [])],
        links: [songLink(song.id), memberLink(memberId)],
      });
    }
    if (!exception && view.basis === "members") return null;
    if (!exception && singing === "参加") return null;
    const text = singing === "参加" ? `はい。${songLabel(song)}には${name}も参加しています。`
      : singing.startsWith("不参加") || singing === "不参加とされている" ? `いいえ。${songLabel(song)}は${name}が活動休止中の作品で、歌唱には参加していません（${exception.confidence === "confirmed" ? "公式の発表" : "資料の記載"}による）。`
      : `${songLabel(song)}の歌唱メンバーに${name}は入っていません。`;
    return answer("historySongMember", { text, details: exception ? [exception.note] : [], answerMemberIds: [memberId], answerSongId: song.id, evidence: [evidenceOf("グループの歴史のデータ（曲ごとの参加の例外）", exception?.sources ?? [])], links: [songLink(song.id), memberLink(memberId)] });
  }
  if (!SING_COUNT_WORD.test(raw) && !(/参加|メンバー/.test(raw) && /卒業/.test(raw))) return null;
  // 例外の無い表題曲・全員曲とユニット曲は、今までの答え方（歌唱メンバーの登録）に任せる。卒業メンバーを含める質問だけここで
  if (!view.exceptions.length && !/卒業/.test(raw)) return null;
  if (view.basis === "members" && !view.exceptions.length) return null;
  const singers = view.singers;
  const graduatedIn = singers.filter((member) => member.status === MEMBER_STATUS.GRADUATED);
  const absentLine = view.absent.filter((row) => !view.unitAbsentFromWork.includes(row)).map((row) => `${row.member.name}は活動休止中のため${row.exception.confidence === "confirmed" ? "不参加（公式の発表）" : "不参加とされています"}`);
  const head = view.basis === "members"
    ? `${songLabel(song)}は${singers.length}人で歌う${view.isSolo ? "ソロ曲" : "ユニット曲"}です（${singers.map((member) => member.name).join("・")}）。`
    : `${songLabel(song)}は${singers.length}人で歌う${song.category}です（発売の日にいたメンバー${view.basis === "atRelease" ? `${singers.length + view.absent.length}人` : ""}のうち、${absentLine.join("。") || "全員"}）。`;
  const memberLine = `歌唱の参加者：${singers.map((member) => `${member.name}${member.status === MEMBER_STATUS.GRADUATED ? "（卒業）" : ""}`).join("・")}`;
  const unitNote = view.unitAbsentFromWork.length ? `この作品の時期、${view.unitAbsentFromWork.map((row) => row.member.name).join("・")}は活動休止中で、作品に参加していません。` : "";
  return answer("songSingers", {
    text: `${head}${/卒業/.test(raw) ? `卒業したメンバー${graduatedIn.length ? `（${graduatedIn.map((member) => member.name).join("・")}）` : "（この曲にはいません）"}も含めて、${memberLine.replace("歌唱の参加者：", "")}です。` : ""}${unitNote}`,
    details: [memberLine, song.center?.length ? `センター：${song.center.join("・")}` : null, ...view.exceptions.map((entry) => entry.note), view.mvUnknown.length ? `MV：${view.mvUnknown.map((row) => row.member.name).join("・")}の出演は公式の情報で確かめられていません（不明）` : null].filter(Boolean),
    answerMemberIds: singers.map((member) => member.id),
    answerSongId: song.id,
    resultSet: makeResultSet("member", `${songLabel(song)}を歌っているメンバー`, memberItems(singers), "given"),
    evidence: [evidenceOf("楽曲データ・メンバーのデータ・グループの歴史のデータ（参加の例外）", view.exceptions.flatMap((entry) => entry.sources))],
    links: [songLink(song.id)],
  });
}

// ===== 7. 活動休止とセンター交代の違い =====
function answerHiatusVsCenter(parsed) {
  const raw = parsed.raw;
  if (!(/休止|休養|お休み/.test(raw) && /センター(交代|が変わ|を降り|降板)/.test(raw) && /違い|ちがい|違う|ちがう|何が/.test(raw))) return null;
  return answer("historyHiatusVsCenter", {
    text: HIATUS_VS_CENTER_CHANGE,
    details: MEMBER_HIATUS.filter((record) => record.memberId === "takamatsu-hitomi").map((record) => record.fact),
    answerMemberIds: ["takamatsu-hitomi"],
    evidence: [evidenceOf("グループの歴史のデータ（公式NEWS・公式 YouTube）", [...MEMBER_HIATUS[0].sources.slice(0, 1), HISTORY_EPISODES[0].sources[0]])],
    links: [memberLink("takamatsu-hitomi"), historyLink()],
  });
}

// ===== 8. エピソード（初センターの経緯・MV 撮影・曲の背景・休止中の手紙） =====
function answerEpisode(parsed) {
  const raw = parsed.raw;
  if (!EPISODE_WORD.test(raw)) return null;
  const memberId = oneMember(parsed);
  const songId = parsed.songIds?.length === 1 ? parsed.songIds[0] : null;
  let hits = HISTORY_EPISODES.filter((episode) => (!songId || episode.songIds.includes(songId)) && (!memberId || episode.memberIds.includes(memberId)));
  if (!songId && !memberId) return null;
  // 加入・オーディションの経緯は、メンバーの紹介（memberJoinReason など）の答え方
  if (/加入|入った|入る前|オーディション|応募|目指した/.test(raw)) return null;
  // 曲の名前が無いときは、何のエピソードか（センター・休止・復帰・MV・撮影・曲）が書かれているときだけ
  if (!songId && !/センター|休止|休養|お休み|復帰|MV|撮影|曲/i.test(raw)) return null;
  if (/センター/.test(raw)) hits = hits.filter((episode) => /center|Center/.test(episode.kind) || /センター/.test(episode.title));
  if (/MV|撮影/i.test(raw)) hits = hits.filter((episode) => episode.kind === "mvMaking" || /MV/.test(episode.fact));
  if (/休止|休養|復帰|お休み/.test(raw)) hits = hits.filter((episode) => episode.kind === "hiatus");
  // 初めてのセンター：その人の初センターのエピソード（佐々木舞香の初の表題曲センター・野口衣織の初の楽曲センター）
  if (/初めて|初|はじめて/.test(raw) && /センター/.test(raw) && memberId) hits = hits.filter((episode) => episode.kind === "firstCenter" || (memberId === "sasaki-maika" && episode.id === "ep-sasaki-first-title-center"));
  if (!hits.length) return null;
  const pick = hits.slice(0, 2);
  const text = pick.map((episode) => `${episode.fact}${episode.statement ? `${episode.statement.who}は、${episode.statement.summary.replace(/。$/, "")}（${episode.statement.where}）。` : ""}`).join(" ");
  return answer("historyEpisode", {
    text,
    details: pick.flatMap((episode) => [`${episode.title}（${formatDate(episode.date)}）`, ...episode.sources.map((source) => `出典：${source.label}${source.date ? `（${formatDate(source.date)}）` : ""}`), episode.appreciation ? `ファンとしての受け止め：${episode.appreciation}` : null].filter(Boolean)),
    answerMemberIds: [...new Set(pick.flatMap((episode) => episode.memberIds))],
    answerSongId: pick[0].songIds[0] ?? null,
    evidence: [evidenceOf("グループの歴史のデータ（エピソード）", pick.flatMap((episode) => episode.sources))],
    links: [...(pick[0].songIds[0] ? [songLink(pick[0].songIds[0])] : []), ...pick[0].memberIds.slice(0, 1).map(memberLink)],
    episodeIds: pick.map((episode) => episode.id),
    handled: ["reason", "meaning", "mvShooting"],
  });
}

// 入口：当てはまる答え方を順に試す。当てはまらなければ null
export function answerHistoryQuestion(parsed) {
  if (!parsed?.raw) return null;
  const raw = String(parsed.raw).normalize("NFKC");
  // 休みの日・休日・オフの過ごし方は、活動休止のことではない
  if (/休みの日|お休みの日|休日|オフの日|休憩/.test(raw)) return null;
  const view = { ...parsed, raw };
  return answerHiatusVsCenter(view)
    ?? answerCenterStepDown(view)
    ?? answerFirstAfterReturn(view)
    ?? answerFirstSingleCenter(view)
    ?? answerHiatusSongs(view)
    ?? answerNotParticipated(view)
    ?? answerSongParticipants(view)
    ?? answerHiatusFacts(view)
    ?? answerEpisode(view);
}

// 会話の続き（前の答えが歴史の答えのとき）：「その時期の曲」「その間のセンター」「次のセンターは？」を、前の答えの人で聞き直す文にする。
// turns：会話の記録（新しい順）。当てはまらなければ null
export function rewriteHistoryFollowUp(text, turns) {
  const raw = String(text ?? "").normalize("NFKC");
  const turn = (turns ?? []).find((entry) => entry.status === "answer");
  if (!turn || !/^history/.test(turn.intent ?? "")) return null;
  if (namesIn(raw).length || /「/.test(raw)) return null;
  const name = MEMBERS.map((member) => member.name).find((memberName) => String(turn.answerText ?? "").includes(memberName));
  if (!name) return null;
  if (/^historyHiatus|^historyFirstAfterReturn/.test(turn.intent) && /その(時期|期間|間|頃|ころ|とき|あいだ)|休んで(い)?た(時期|間|とき)/.test(raw) && /曲|シングル|センター|作品|一覧|リスト/.test(raw)) {
    const what = /センター/.test(raw) ? "表題曲のセンターは誰？" : /シングル|表題曲/.test(raw) ? "発売された表題曲は？" : "発売された曲は？";
    return { text: `${name}が休んでいた間に${what}`, note: `「その時期」は、前の答えの${name}が休んでいた間として答えています。` };
  }
  if (turn.intent === "historyCenterStepDown" && /(次|後任|代わり|かわり|新しい)(の)?センター|センターを(引き継|継)いだ/.test(raw)) {
    return { text: "11thシングルの表題曲のセンターは誰？", note: "前の答えのセンター交代のあとの、11thシングルのセンターとして答えています。" };
  }
  return null;
}

// 「髙松瞳が休養に入る前の最後の公演、その日いちばん最後に歌った曲は？」「瞳が復帰したライブの1曲目は？」：
// 休止の区切りの公演・復帰の公演を、公演の名前に置きかえた文にする（曲順は今までの答え方で答える）。当てはまらなければ null
export function rewriteHistoryShowPhrase(text) {
  const raw = String(text ?? "").normalize("NFKC");
  const ids = namesIn(raw);
  if (ids.length !== 1) return null;
  const records = getMemberHiatuses(ids[0]);
  if (!records.length) return null;
  const name = nameOf(ids[0]);
  const before = /(休養|休止|活動休止|お休み|休み)に入る前の?(最後の|ラストの)?(公演|ライブ|コンサート|ステージ)/.exec(raw);
  const after = /(復帰|活動再開|再開)(した|の)(公演|ライブ|コンサート|ステージ)|復帰(公演|ライブ)/.exec(raw);
  const hit = before ?? after;
  const record = before ? records.find((entry) => entry.lastStageShowName) : records.find((entry) => entry.resumedShowName);
  if (!hit || !record) return null;
  const show = before ? record.lastStageShowName : record.resumedShowName;
  const rest = raw.slice(hit.index + hit[0].length).replace(/^[、,\s]*/, "");
  if (!/曲|セトリ|何|誰|どこ|いつ/.test(rest)) return null;
  const rewritten = `${show}の${rest.replace(/^(その日|その公演|そこ|そのとき)(の|で)?/, "")}`;
  return { text: rewritten, note: `「${hit[0]}」は、${name}の${before ? "休止の前の最後の公演" : "復帰の公演"}（${before ? record.lastStageLabel : record.resumedAtLabel}）として答えています。` };
}

// テスト・画面用：その日が誰かの休止の間か
export function hiatusMembersOn(date) {
  return MEMBER_HIATUS.filter((record) => isDateInHiatus(record, date)).map((record) => record.memberId);
}
