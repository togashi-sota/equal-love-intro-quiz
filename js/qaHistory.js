// 質問AI：グループの歴史（活動休止と復帰・曲ごとの参加・センター交代・確かめたエピソード）の答え方（2026-12-14 v447 history 係）。
// データは js/data/groupHistory.js（休止・参加の例外・エピソード）と songs.js・members.js を js/songParticipation.js で組み合わせる。
// 例の質問を丸暗記せず、「人」「曲」「休止・復帰・センター・MV・参加」の言葉の組み合わせで読む。当てはまらなければ null（今までの答え方へ）。
// 答えの文：短い事実の質問は簡潔に。背景・理由・エピソードを聞かれたときだけ、事実／本人の発言／出典／前向きな受け止めを分けて丁寧に。

import { SONGS, CATEGORY } from "./data/songs.js";
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { MEMBER_HIATUS, HISTORY_EPISODES, HIATUS_SCOPE_NOTE, HIATUS_VS_CENTER_CHANGE } from "./data/groupHistory.js";
import { getMemberHiatuses, describeSongParticipation, songsMemberDidNotSing, songsReleasedDuring, isDateInHiatus, participationRowOf, participationRowsForMember, participationSentence, participationCell, liveCell, songTitleLabel, hiatusDurationText, collaborationSongs, aspectState as aspectStateOf } from "./songParticipation.js";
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
  return { label, checkedAt: "2026-12-14", urls: [...new Set((sources ?? []).map((source) => source?.url).filter(Boolean))].slice(0, 4) };
}

function answer(intent, fields) {
  return { status: "answer", intent, text: "", details: [], evidence: [], links: [], candidates: [], related: [], note: SCOPE, listFinal: true, ...fields, handled: ["history", ...(fields.handled ?? [])] };
}

function songLabel(song) {
  // 曲名そのものが「」で囲まれている曲（「君と私の歌」など）は、かっこを重ねない（共通の言い方：songParticipation.js）
  return songTitleLabel(song.title);
}

// 【v448】いちばん短い言い方（会場の名前は［詳しく見る］の経緯に）：「2019年9月12日のデビュー2周年記念コンサートを区切りに休止し、2020年9月6日に活動を再開し」
function periodShort(record) {
  const start = record.lastStageDate ? `${formatDate(record.lastStageDate)}の${record.lastStageShowName ?? "公演"}を区切りに` : `${formatDate(record.from)}から`;
  const end = record.resumedDate ? `${formatDate(record.resumedDate)}に活動を再開し` : "まだ再開の発表はありません。";
  return `${start}${record.wording === "休養" ? "休養し" : "休止し"}、${end}`;
}

// 休止の期間を短く（「2019年9月12日の公演を区切りに〜2020年9月6日に復帰」）
function periodText(record) {
  const start = record.lastStageDate ? `${formatDate(record.lastStageDate)}の${record.lastStageLabel}を区切りに` : `${formatDate(record.from)}から`;
  const end = record.resumedDate ? `${formatDate(record.resumedDate)}に活動を再開し` : "まだ再開の発表はありません。";
  return `${start}${record.wording === "休養" ? "休養し" : "休止し"}、${end}`;
}

function durationText(record) {
  return hiatusDurationText(record);
}

// 【v448 history】確かめた度合いの決まり（［詳しく見る］に1回だけ。注意を重ねない）
const STATUS_LEGEND = "確認済み＝公式、または複数の報道／推定＝報道・資料1つ、または公式の発表から読める範囲／不明＝確かめられない。休止中に発売された曲でも、記録が無い曲は不参加にしていません。";

// 曲ごとの参加の札（歌唱・MV・ライブを別々に。質問AI・個人ページで同じ言い方）。記録が無い曲は、登録の歌唱メンバーから
function songStateNote(song, memberId) {
  const row = participationRowOf(song.id, memberId);
  if (row) return [participationCell("singing", row.singing), participationCell("mv", row.mv), ...row.live.map(liveCell)].filter(Boolean).join("／");
  const view = describeSongParticipation(song);
  if (view?.isUnit && !view.singers.some((member) => member.id === memberId)) return `${view.isSolo ? "ソロ曲" : "ユニット曲"}（${song.members.join("・")}）・歌唱メンバーではない`;
  if (view?.singers.some((member) => member.id === memberId)) return "歌唱：参加";
  return "記録なし";
}

// 曲の一覧の形（display）：曲名と、その人の参加の札
function songStateDisplay(title, songs, memberId) {
  return { type: "list", title, rows: songs.map((song) => ({ name: songLabel(song), note: songStateNote(song, memberId), songId: song.id })) };
}

// 根拠の説明の1行（［詳しく見る］用）
// 同じ記録の曲（4thシングルの3曲など）は「4thシングルの曲」と1回だけ書けるように、名前を作品にそろえる（呼ぶ側で uniqueLines）
function basisLines(row) {
  if (!row) return [];
  const work = row.entry.songIds.length > 1 ? SONG_BY_ID.get(row.songId)?.single?.replace(/「.*$/, "").replace(/収録.*$/, "") : "";
  const label = work ? `${work}の曲` : row.label;
  return [row.singing?.basis ? `歌唱（${label}）：${row.singing.basis}` : null, row.mv?.basis ? `MV（${label}）：${row.mv.basis}` : null, ...row.live.map((live) => `ライブ（${label}）：${live.basis ?? ""}`)].filter(Boolean);
}
const uniqueLines = (lines) => [...new Set(lines.filter(Boolean))];

// 文の最初の n 文（かぎかっこの中の「。」では切らない）
function firstSentences(text, count) {
  const parts = String(text ?? "").match(/[^。「」]*(?:「[^」]*」[^。「」]*)*。?/g)?.filter((part) => part.trim()) ?? [];
  return { head: parts.slice(0, count).join(""), rest: parts.slice(count).join("") };
}

function participationWord(view, memberId) {
  if (!view) return "";
  if (view.absent.some((row) => row.member.id === memberId)) {
    const row = view.absent.find((entry) => entry.member.id === memberId);
    return row.exception.singing?.status === "confirmed" ? "不参加（確認済み）" : "不参加（推定）";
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
  // 【v448】まず短い答え（2文）。事実・本人の発言・受け止め・確かめ方は［詳しく見る］へ
  // 【v449 qa2】理由は本人の発言（statement の要約）にあることだけ。＝LOVE がもっと上を目指すための前向きな決断として、本人の言葉で
  const lead = ownChoice
    ? "はい。髙松瞳は、自分からプロデューサーの指原莉乃にセンターを降りたいと申し出ました（11thシングルのセンターは佐々木舞香）。"
    : "髙松瞳は、自分からプロデューサーの指原莉乃に申し出て、11thシングルから表題曲のセンターを降りました（後任は佐々木舞香）。";
  const text = `${lead}本人は、自分がセンターではないほうが＝LOVE はもっと上を目指せるのではと考え、「自分がセンターではない＝LOVE を見てみたい」と思ったと話しています。センターを降りたことは後悔していないとも話しています。`;
  // 佐々木舞香が新しいセンターになった経緯を聞かれたら、佐々木舞香の発言（初めての表題曲センター）も1文添える
  const maika = aboutMaikaTakeover ? HISTORY_EPISODES.find((entry) => entry.id === "ep-sasaki-first-title-center") : null;
  const maikaLine = maika?.statement ? `佐々木舞香は、${maika.statement.summary.replace(/^/, "")}` : "";
  return answer("historyCenterStepDown", {
    text: `${text}${maikaLine}`,
    notes: [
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
  // 【v448】「復帰のきっかけ・経緯」は、エピソードの答え方（本人のインタビュー）
  if (asksReturn && /きっかけ|経緯|いきさつ/.test(raw)) return null;
  if (!memberId) {
    // 「活動休止したことがあるメンバーは？」（人の指定が無い）
    if (!(asksHiatus && /メンバー|誰|だれ|人|何人/.test(raw))) return null;
    const ids = [...new Set(MEMBER_HIATUS.map((record) => record.memberId))];
    const now = /(今|いま|現在)|中の|中は|している|してる/.test(raw) && !/ことがある|したことある|した人|したメンバー|これまで|今まで|歴代/.test(raw);
    const current = now ? MEMBER_HIATUS.filter((record) => !record.resumedDate) : [];
    return answer("historyHiatusMembers", {
      text: `${now ? (current.length ? `今、活動を休んでいるのは${current.map((record) => nameOf(record.memberId)).join("・")}です。` : "アプリに登録されている記録では、今、活動休止・休養中のメンバーはいません。") : ""}${now ? "これまでに" : ""}公式に活動休止・休養が発表されたことがあるメンバーは、${ids.length}人：${ids.map((id) => `${nameOf(id)}（${getMemberHiatuses(id).length}回）`).join("・")}です。`,
      details: MEMBER_HIATUS.map((record) => `${nameOf(record.memberId)}：${periodText(record)}ました`),
      notes: [HIATUS_SCOPE_NOTE],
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
    text = `${name}は${records.map((record) => `${periodShort(record)}ました（${durationText(record)}）`).join("。また、")}。`;
  }
  // 【v449 qa2】「なぜ休止したの？」：公式の発表にある説明だけを添える（病名など公表されていないことは書かない・推測しない）
  const asksWhy = /なぜ|なんで|何で|どうして|理由|わけ/.test(raw) && asksHiatus;
  if (asksWhy) {
    text += records.length === 1
      ? `理由は、${records[0].officialReason}です（詳しい事情は公表されていません）。`
      : `${records.map((record) => `${String(record.from).slice(0, 4)}年の${record.wording}の理由は、${record.officialReason}です。`).join("")}（詳しい事情は公表されていません）`;
  }
  // 【v448】まず短い答え（期間・回数・再開の日）。経緯・公式の説明・復帰のあと・休止中の曲の参加・数え方は［詳しく見る］へ（注意を重ねない）
  const sangDuring = participationRowsForMember(memberId).filter((row) => row.singing?.value === "sang");
  return answer("historyHiatus", {
    text,
    notes: [
      ...records.map((record) => `${record.fact}（${record.officialReason}。病名などの詳しい事情は公表されていないため、載せていません）`),
      ...records.filter((record) => record.afterReturn && !text.includes(record.afterReturn)).map((record) => `復帰のあと：${record.afterReturn}`),
      ...sangDuring.map((row) => `休止中の参加：${row.label}${row.isCollab ? "（＝LOVE と ≠ME の合同曲）" : ""}の${participationSentence("singing", row.singing)}。`),
      HIATUS_SCOPE_NOTE,
    ],
    answerMemberIds: [memberId],
    evidence: [evidenceOf("グループの歴史のデータ（公式NEWS・報道）", records.flatMap((record) => record.sources))],
    links: [memberLink(memberId), historyLink()],
    hiatusIds: records.map((record) => record.id),
    contextHiatusId: last.id,
    ...(asksWhy ? { handled: ["reason"] } : {}),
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
      notes: [`休んでいた期間：${records.map((record) => `${formatDate(record.from)}〜${formatDate(record.resumedDate)}`).join("・")}`, "センターは曲のデータ（songs.js）による。"],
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
  // 【v448】まず短い答え（曲数）。曲ごとの参加（歌唱・MV・ライブ、確認済み／推定／不明）は一覧の札に。休止中に参加した合同曲は1文だけ添える
  const periods = rows.filter((row) => row.songs.length).map((row) => `${row.record.lastStageDate ? `${formatDate(row.record.lastStageDate)}の公演のあと` : formatDate(row.record.from)}〜${formatDate(row.record.resumedDate)}の復帰まで`);
  const sangDuring = titleOnly ? [] : participationRowsForMember(memberId).filter((row) => row.isCollab && row.singing?.value === "sang" && records.some((record) => record.id === row.entry.hiatusId));
  const label = `${name}が休んでいた間に発売された${titleOnly ? "表題曲" : "曲"}`;
  return answer("historyHiatusSongs", {
    text: `${label}は${allSongs.length}曲です（${periods.join("・")}）。${sangDuring.length ? `このほか、休止中に${sangDuring.map((row) => row.label).join("・")}（＝LOVE と ≠ME の合同曲）の歌唱に参加しています。` : ""}`,
    notes: [...allSongs.map((song) => `${songLabel(song)}：${formatDate(song.releaseDate)}発売・${song.category}`), STATUS_LEGEND],
    display: songStateDisplay(label, allSongs, memberId),
    answerMemberIds: [memberId],
    resultSet: makeResultSet("song", label, songItems(allSongs), "given"),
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
  // 【v448】曲ごとの記録を、確かめた度合い（確認済み／推定／不明）で分けて短く答える。曲ごとの札（歌唱・MV・ライブ）は一覧に、根拠は［詳しく見る］に
  const listWords = (songs) => songs.map(songLabel).join("・");
  if (asksMv) {
    // ユニット曲で、もともと歌唱メンバーでない曲は数えない（MV に出ないのは休止のためではない）
    const mvSongs = SONGS.filter((song) => {
      const view = describeSongParticipation(song);
      return view && participationRowOf(song.id, memberId) && !view.unitAbsentFromWork.some((row) => row.member.id === memberId) && (!view.isUnit || view.singers.some((member) => member.id === memberId) || view.absent.some((row) => row.member.id === memberId));
    });
    const byState = (value, status) => mvSongs.filter((song) => { const state = participationRowOf(song.id, memberId)?.mv; return state?.value === value && (!status || state.status === status); });
    const confirmed = byState("absent", "confirmed");
    const probable = byState("absent", "probable");
    const unknown = byState("unknown");
    if (!confirmed.length && !probable.length && !unknown.length) {
      return answer("historyMvAbsent", { status: "notFound", text: `${name}が出ていない MV の記録は、アプリに登録されていません（MV の出演者の一覧は登録していないので、確かめた記録だけを答えています）。`, answerMemberIds: [memberId], links: [memberLink(memberId)] });
    }
    const sentences = [];
    if (confirmed.length) sentences.push(`${name}が出ていない MV は、${listWords(confirmed)}です（活動休止中の作品）。`);
    else sentences.push(`${name}が出ていないと確認できた MV はありません。`);
    if (probable.length) sentences.push(`${listWords(probable)}も出ていないとみられます（推定）。`);
    if (unknown.length) sentences.push(`${listWords(unknown)}は、休止中の作品ですが MV に出ているかは確認できていません（不明）。`);
    const shown = [...confirmed, ...probable, ...unknown];
    return answer("historyMvAbsent", {
      text: sentences.join(""),
      notes: uniqueLines([...shown.flatMap((song) => basisLines(participationRowOf(song.id, memberId)).filter((line) => line.startsWith("MV"))), STATUS_LEGEND]),
      display: songStateDisplay(`${name}の休止中の作品の MV`, shown, memberId),
      answerMemberIds: [memberId],
      resultSet: confirmed.length ? makeResultSet("song", `${name}が出ていない MV`, songItems(confirmed), "given") : null,
      evidence: [evidenceOf("グループの歴史のデータ（曲ごとの参加の記録）", shown.flatMap((song) => participationRowOf(song.id, memberId)?.mv?.sources ?? []))],
      links: [memberLink(memberId)],
    });
  }
  if (!absentSongs.length && !afterGraduation.length) {
    return answer("historyNotParticipated", { status: "notFound", text: `${name}が参加していない${titleOnly ? "シングル" : "曲"}の記録は、アプリに登録されていません（休止などで参加しなかったと確かめた曲だけを答えています。ユニット曲で歌唱メンバーでない曲は「不参加」に入れていません）。`, answerMemberIds: [memberId], links: [memberLink(memberId)] });
  }
  const listed = titleOnly ? absentSongs.filter((song) => song.category === CATEGORY.TITLE_TRACK) : absentSongs;
  const statusOf = (song) => participationRowOf(song.id, memberId)?.singing?.status ?? "probable";
  const workName = (song) => song.single?.replace(/「.*$/, "").replace(/収録.*$/, "") ?? "";
  // 同じ作品の曲が2曲以上なら「4thシングルの3曲（「A」・「B」・「C」）」とまとめる
  const phrase = (songs) => [...new Set(songs.map(workName))].map((work) => {
    const inWork = songs.filter((song) => workName(song) === work);
    return inWork.length >= 2 ? `${work}の${inWork.length}曲（${inWork.map(songLabel).join("・")}）` : `${work}の${songLabel(inWork[0])}`;
  }).join("・");
  const confirmedSongs = listed.filter((song) => statusOf(song) === "confirmed");
  const probableSongs = listed.filter((song) => statusOf(song) !== "confirmed");
  const what = titleOnly ? "表題曲（シングル）" : "曲";
  const sentences = [];
  if (confirmedSongs.length) sentences.push(`${name}が活動休止中で歌唱に参加していない${what}は、${phrase(confirmedSongs)}です。`);
  if (probableSongs.length) sentences.push(`${confirmedSongs.length ? "" : `${name}は、`}${phrase(probableSongs)}${confirmedSongs.length ? "も" : "の"}歌唱に参加していないとみられます（推定）。`);
  if (afterGraduation.length) sentences.push(`また、${formatDate(member.graduationDate)}の卒業のあとに出た曲には参加していません。`);
  const rowsUsed = listed.map((song) => participationRowOf(song.id, memberId)).filter(Boolean);
  const sangDuring = participationRowsForMember(memberId).filter((row) => row.singing?.value === "sang");
  return answer("historyNotParticipated", {
    text: sentences.join(""),
    notes: uniqueLines([...rowsUsed.flatMap((row) => basisLines(row)), ...sangDuring.map((row) => `休止中でも、${row.label}${row.isCollab ? "（＝LOVE と ≠ME の合同曲）" : ""}の${participationSentence("singing", row.singing)}。`), STATUS_LEGEND]),
    display: songStateDisplay(`${name}が参加していない${titleOnly ? "表題曲" : "曲"}`, listed, memberId),
    answerMemberIds: [memberId],
    resultSet: makeResultSet("song", `${name}が参加していない${titleOnly ? "表題曲" : "曲"}`, songItems(listed), "given"),
    evidence: [evidenceOf("グループの歴史のデータ（曲ごとの参加の記録）", rowsUsed.flatMap((row) => row.singing?.sources ?? []))],
    links: [memberLink(memberId), ...listed.slice(0, 2).map((song) => songLink(song.id))],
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
  // 【v449 qa2】「Sweetest girl に瞳がいないのはなぜ？」も同じ答え（理由は記録にあることだけ：ユニット曲の歌唱メンバーか・活動休止中の作品か）
  const asksWhyAbsent = /(い|入って|歌って|参加して)(い)?ない(の)?(は)?(なぜ|どうして|なんで)/.test(raw);
  if (memberId && (APPEAR_WORD.test(raw) || asksWhyAbsent || /歌って|参加|入って|いる[？?]?$|いた[？?]?$/.test(raw))) {
    if (!asksMv && !asksWhyAbsent && !/歌|参加|入って|いる|いた/.test(raw)) return null;
    const name = nameOf(memberId);
    const exception = view.exceptions.find((entry) => entry.memberId === memberId) ?? null;
    const singing = participationWord(view, memberId);
    // 【v448】歌唱・MV・ライブは別の項目。聞かれた項目をまず短く（確認済みは言い切り・推定は「（推定）」・不明は「不明」）、ほかの項目と根拠は［詳しく見る］へ
    const row = participationRowOf(song.id, memberId);
    const otherNotes = (aspect) => row ? [
      ...(aspect !== "singing" && row.singing ? [`歌唱：${participationSentence("singing", row.singing)}。`] : []),
      ...(aspect !== "mv" && row.mv ? [`MV：${participationSentence("mv", row.mv)}。`] : []),
      ...row.live.map((live) => `${liveCell(live)}。発売の時の歌唱とは別の記録です。`),
      ...basisLines(row),
      STATUS_LEGEND,
    ] : [];
    if (asksMv) {
      const state = row?.mv ?? null;
      let text;
      if (state?.value === "absent") text = state.status === "confirmed" ? `いいえ。${songLabel(song)}の MV に${name}は出ていません（活動休止中の作品）。` : `${songLabel(song)}の MV に${name}は出ていないとみられます（推定。活動休止中の作品）。`;
      else if (state?.value === "appeared") text = state.status === "confirmed" ? `はい。${songLabel(song)}の MV に${name}は出ています。` : `${songLabel(song)}の MV に${name}は出ているとみられます（推定）。`;
      else if (state) text = `${songLabel(song)}は${name}の活動休止中の作品で、MV に出ているかは確認できていません（不明）。`;
      else if (singing === "参加") text = `${songLabel(song)}の歌唱には${name}も参加しています。MV の出演者の一覧はアプリに登録していないため、MV に映っているかは確かめられません。`;
      else if (singing.startsWith("ユニット曲")) text = `${songLabel(song)}は${song.members.join("・")}の${song.members.length === 1 ? "ソロ曲" : "ユニット曲"}で、${name}は歌唱メンバーではありません。MV の出演者の一覧はアプリに登録していません。`;
      else text = `${songLabel(song)}の発売の日（${formatDate(song.releaseDate)}）に、${name}は＝LOVE にいなかったため、歌唱には参加していません。`;
      return answer("historySongMember", {
        text,
        notes: otherNotes("mv"),
        answerMemberIds: [memberId],
        answerSongId: song.id,
        evidence: [evidenceOf(row ? "グループの歴史のデータ（曲ごとの参加の記録）" : "楽曲データ・メンバーのデータ（加入日・卒業日）", row?.mv?.sources?.length ? row.mv.sources : exception?.singing?.sources ?? [])],
        links: [songLink(song.id), memberLink(memberId)],
      });
    }
    // 【v449 qa2】ユニット曲・ソロ曲：歌唱メンバーかどうかを答える（「ユニット曲に選ばれていない」ことと「活動休止で参加していない」ことを分ける。
    // 活動休止の記録が無い人には休止のことを書かない）
    if (!exception && view.basis === "members") {
      const inUnit = song.members.includes(name);
      const kind = song.members.length === 1 ? "ソロ曲" : `${song.members.length}人のユニット曲`;
      const text = inUnit ? `はい。${songLabel(song)}は${kind}で、${name}は歌唱メンバーです。` : song.members.length === 1 ? `${songLabel(song)}は${song.members[0]}のソロ曲で、${name}は歌っていません。` : `${songLabel(song)}は${song.members.join("・")}の${kind}で、${name}は歌唱メンバーではありません。`;
      // 「なぜ」には、歌唱メンバーに入っていないという事実だけを答える（メンバー選びの理由は記録に無いので作らない）
      return answer("historySongMember", { text, notes: ["ユニット曲・ソロ曲の歌唱メンバーは、楽曲データ（songs.js の歌唱メンバー）によります。", ...(asksWhyAbsent ? ["歌唱メンバーの選ばれ方の理由は、公式に説明された記録が無いため答えません。"] : [])], answerMemberIds: [memberId], answerSongId: song.id, evidence: [evidenceOf("楽曲データ（ユニット曲の歌唱メンバー）", [])], links: [songLink(song.id), memberLink(memberId)], ...(asksWhyAbsent ? { handled: ["reason"] } : {}) });
    }
    if (!exception && singing === "参加") return null;
    let text;
    if (row?.singing?.value === "absent") text = row.singing.status === "confirmed" ? `いいえ。${songLabel(song)}は${name}の活動休止中の作品で、歌唱には参加していません。` : `${songLabel(song)}は${name}の活動休止中の作品で、歌唱には参加していないとみられます（推定）。`;
    else if (row?.singing?.value === "unknown") text = `${songLabel(song)}は${name}の活動休止中の作品で、歌唱に参加したかは確認できていません（不明）。`;
    else if (singing === "参加") text = `はい。${songLabel(song)}には${name}も参加しています。`;
    else if (view.isUnit && view.unitAbsentFromWork.some((entry) => entry.member.id === memberId)) {
      // ユニット曲で、その作品自体に活動休止のため参加していない人：「選ばれなかった」とは書かず、作品に参加していないことを公式の記録のとおりに
      const work = view.unitAbsentFromWork.find((entry) => entry.member.id === memberId).exception;
      const confirmed = aspectStateOf(work, "singing")?.status === "confirmed";
      text = `${songLabel(song)}は${song.members.join("・")}の${song.members.length}人のユニット曲で、${name}は歌唱メンバーではありません。発売のとき${name}は活動休止中で、${song.single ? song.single.replace(/収録.*$/, "").replace(/「.*$/, "") : "この作品"}自体に参加していません${confirmed ? "（公式の発表）" : "（推定）"}。`;
    }
    else text = `${songLabel(song)}の歌唱メンバーに${name}は入っていません。`;
    // ライブで歌った記録があれば、発売の時の歌唱と分けて1文だけ
    const firstLive = row?.live?.[0];
    if (firstLive && row.singing?.value !== "sang") text += `復帰のあとの${formatDate(firstLive.date)}の${firstLive.showName}では歌っています${firstLive.status === "confirmed" ? "" : "（報道による）"}。`;
    return answer("historySongMember", { text, notes: otherNotes("singing"), answerMemberIds: [memberId], answerSongId: song.id, evidence: [evidenceOf("グループの歴史のデータ（曲ごとの参加の記録）", [...(row?.singing?.sources ?? []), ...(row?.live ?? []).flatMap((live) => live.sources ?? [])])], links: [songLink(song.id), memberLink(memberId)], ...(asksWhyAbsent ? { handled: ["reason"] } : {}) });
  }
  if (!SING_COUNT_WORD.test(raw) && !(/参加|メンバー/.test(raw) && /卒業/.test(raw))) return null;
  // 例外の無い表題曲・全員曲とユニット曲は、今までの答え方（歌唱メンバーの登録）に任せる。卒業メンバーを含める質問だけここで
  if (!view.exceptions.length && !/卒業/.test(raw)) return null;
  if (view.basis === "members" && !view.exceptions.length) return null;
  const singers = view.singers;
  const graduatedIn = singers.filter((member) => member.status === MEMBER_STATUS.GRADUATED);
  const absentLine = view.absent.filter((row) => !view.unitAbsentFromWork.includes(row)).map((row) => `${row.member.name}は活動休止中のため不参加${row.exception.singing?.status === "confirmed" ? "" : "（推定）"}`);
  const head = view.basis === "members"
    ? `${songLabel(song)}は${singers.length}人で歌う${view.isSolo ? "ソロ曲" : "ユニット曲"}です（${singers.map((member) => member.name).join("・")}）。`
    : `${songLabel(song)}は${singers.length}人で歌う${song.category}です（発売の日にいたメンバー${view.basis === "atRelease" ? `${singers.length + view.absent.length}人` : ""}のうち、${absentLine.join("。") || "全員"}）。`;
  const memberLine = `歌唱の参加者：${singers.map((member) => `${member.name}${member.status === MEMBER_STATUS.GRADUATED ? "（卒業）" : ""}`).join("・")}`;
  const unitNote = view.unitAbsentFromWork.length ? `この作品の時期、${view.unitAbsentFromWork.map((row) => row.member.name).join("・")}は活動休止中で、作品に参加していません。` : "";
  return answer("songSingers", {
    text: `${head}${/卒業/.test(raw) ? `卒業したメンバー${graduatedIn.length ? `（${graduatedIn.map((member) => member.name).join("・")}）` : "（この曲にはいません）"}も含めて、${memberLine.replace("歌唱の参加者：", "")}です。` : ""}${unitNote}`,
    details: [memberLine, song.center?.length ? `センター：${song.center.join("・")}` : null].filter(Boolean),
    // 【v448】参加の記録の根拠・MV・ライブは［詳しく見る］へ（見える所に注意を重ねない）
    notes: uniqueLines([...view.exceptions.flatMap((entry) => { const row = participationRowOf(song.id, entry.memberId); return row ? [`${nameOf(entry.memberId)}：${[participationCell("singing", row.singing), participationCell("mv", row.mv), ...row.live.map(liveCell)].filter(Boolean).join("／")}`, ...basisLines(row)] : []; }), ...(view.exceptions.length ? [STATUS_LEGEND] : [])]),
    answerMemberIds: singers.map((member) => member.id),
    answerSongId: song.id,
    resultSet: makeResultSet("member", `${songLabel(song)}を歌っているメンバー`, memberItems(singers), "given"),
    evidence: [evidenceOf("楽曲データ・メンバーのデータ・グループの歴史のデータ（参加の例外）", view.exceptions.flatMap((entry) => [...(entry.singing?.sources ?? []), ...(entry.mv?.sources ?? [])]))],
    links: [songLink(song.id)],
  });
}

// ===== 7. 活動休止とセンター交代の違い =====
function answerHiatusVsCenter(parsed) {
  const raw = parsed.raw;
  if (!(/休止|休養|お休み/.test(raw) && /センター(交代|が変わ|を降り|降板)/.test(raw) && /違い|ちがい|違う|ちがう|何が/.test(raw))) return null;
  // 【v448】まず違いの2文。たとえ（髙松瞳の場合）と経緯は［詳しく見る］へ
  const { head, rest } = firstSentences(HIATUS_VS_CENTER_CHANGE, 2);
  return answer("historyHiatusVsCenter", {
    text: head,
    notes: [rest, ...MEMBER_HIATUS.filter((record) => record.memberId === "takamatsu-hitomi").map((record) => record.fact)].filter(Boolean),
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
  // 【v448】まず短い答え（エピソードの short、無ければ事実の最初の2文。2つ当たったときは1文ずつ）。全文・本人の発言・出典・受け止めは［詳しく見る］へ
  const pick = hits.slice(0, 2);
  const text = pick.map((episode) => episode.short ?? firstSentences(episode.fact, pick.length > 1 ? 1 : 2).head).join("");
  return answer("historyEpisode", {
    text,
    notes: pick.flatMap((episode) => [
      `${episode.title}（${formatDate(episode.date)}）：${episode.fact}`,
      episode.statement ? `${episode.statement.who}の話（${episode.statement.where}）：${episode.statement.summary}` : null,
      episode.appreciation ? `ファンとしての受け止め：${episode.appreciation}` : null,
      ...episode.sources.map((source) => `出典：${source.label}${source.date ? `（${formatDate(source.date)}）` : ""}`),
    ].filter(Boolean)),
    answerMemberIds: [...new Set(pick.flatMap((episode) => episode.memberIds))],
    answerSongId: pick[0].songIds[0] ?? null,
    evidence: [evidenceOf("グループの歴史のデータ（エピソード）", pick.flatMap((episode) => episode.sources))],
    links: [...(pick[0].songIds[0] ? [songLink(pick[0].songIds[0])] : []), ...pick[0].memberIds.slice(0, 1).map(memberLink)],
    episodeIds: pick.map((episode) => episode.id),
    sourceKinds: ["fact", ...(pick.some((episode) => episode.statement) ? ["statement"] : [])],
    handled: ["reason", "meaning", "mvShooting"],
  });
}

// ===== 9. 【v448】合同曲（groupInfo.js の collaborationSongs）への参加・休止中に参加した曲 =====
const compact = (text) => String(text ?? "").normalize("NFKC").replace(/[\s　]/g, "");
function collabIn(raw) {
  const flat = compact(raw);
  return collaborationSongs().find((song) => flat.includes(compact(song.title)) || (compact(song.title).length >= 8 && flat.includes(compact(song.title).slice(0, 6)))) ?? null;
}
function answerCollabParticipation(parsed) {
  const raw = parsed.raw;
  const collab = collabIn(raw);
  if (!collab) return null;
  const rest = raw.split(collab.title).join(" ");
  const ids = namesIn(rest);
  if (ids.length !== 1) return null;
  const memberId = ids[0];
  const row = participationRowOf(collab.id, memberId);
  // 記録が無い人は、今までの答え方へ（合同曲の参加者の一覧は登録していない）
  if (!row) return null;
  const name = nameOf(memberId);
  const asksMv = MV_WORD.test(raw);
  const aspect = asksMv ? "mv" : "singing";
  const state = row[aspect];
  const hiatus = MEMBER_HIATUS.find((record) => record.id === row.entry.hiatusId) ?? null;
  const yes = state?.value === "sang" || state?.value === "appeared";
  const head = `${yes && state.status === "confirmed" ? "はい。" : ""}${name}は${hiatus ? "活動休止中でしたが、" : ""}${row.label}（＝LOVE と ≠ME の合同曲）の${participationSentence(aspect, state)}。`;
  const second = hiatus?.resumedDate ? `正式な活動再開は${formatDate(hiatus.resumedDate)}です。` : "";
  const episode = HISTORY_EPISODES.find((entry) => (entry.collabSongIds ?? []).includes(collab.id) && entry.memberIds.includes(memberId)) ?? null;
  return answer("historyCollabMember", {
    text: `${head}${second}`,
    notes: [
      ...(aspect !== "singing" ? [`歌唱：${participationSentence("singing", row.singing)}。`] : []),
      ...(aspect !== "mv" ? [`MV：${participationSentence("mv", row.mv)}。`] : []),
      ...row.live.map((live) => `${liveCell(live)}。`),
      ...(episode ? [episode.statement ? `${episode.statement.who}の話（${episode.statement.where}）：${episode.statement.summary}` : null, episode.appreciation ? `ファンとしての受け止め：${episode.appreciation}` : null].filter(Boolean) : []),
      ...basisLines(row),
      STATUS_LEGEND,
    ],
    answerMemberIds: [memberId],
    evidence: [evidenceOf("グループの歴史のデータ（曲ごとの参加の記録・エピソード）", [...(row[aspect]?.sources ?? []), ...(episode?.sources ?? [])])],
    links: [memberLink(memberId), link("discography", { tab: "about" }, "＝LOVE の紹介（合同楽曲）を見る")],
    episodeIds: episode ? [episode.id] : [],
  });
}

// 「瞳が休止中に参加した曲は？」「休んでいた間に歌った曲はある？」：休止中でも参加した記録（合同曲など）
function answerSangDuringHiatus(parsed) {
  const raw = parsed.raw;
  const memberId = oneMember(parsed);
  if (!memberId || !HIATUS_WORD.test(raw) || !/(参加した|参加して(い)?る|参加してた|歌った|歌って(い)?た|歌唱した)/.test(raw) || !/曲|作品|楽曲|歌/.test(raw)) return null;
  if (NOT_JOIN_WORD.test(raw) || /ライブ|公演|コンサート|セトリ|ステージ/.test(raw)) return null;
  const rows = participationRowsForMember(memberId).filter((row) => row.singing?.value === "sang");
  if (!rows.length) return null;
  const name = nameOf(memberId);
  return answer("historySangDuringHiatus", {
    text: `${name}は活動休止中（正式な活動再開の前）に、${rows.map((row) => `${row.label}${row.isCollab ? "（＝LOVE と ≠ME の合同曲）" : ""}`).join("・")}の歌唱に参加しています。`,
    notes: uniqueLines([...rows.flatMap((row) => [`${row.label}：${[participationCell("singing", row.singing), participationCell("mv", row.mv), ...row.live.map(liveCell)].filter(Boolean).join("／")}`, ...basisLines(row)]), STATUS_LEGEND]),
    answerMemberIds: [memberId],
    evidence: [evidenceOf("グループの歴史のデータ（曲ごとの参加の記録）", rows.flatMap((row) => row.singing?.sources ?? []))],
    links: [memberLink(memberId)],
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
    ?? answerCollabParticipation(view)
    ?? answerSangDuringHiatus(view)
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
