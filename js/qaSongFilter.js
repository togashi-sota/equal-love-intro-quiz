// 質問AI：曲と CD 売上の条件を、構造（項目・比べ方・値）として読んで絞る（2026-12-02新設・R17 本人の依頼「条件の検証を文字列頼みにしない」）。DOM に触れない。
//
// 【しくみ】
//  1. 質問から条件を取り出す（extractSongConstraints）。条件は { key, op, value, label, test(song) } の形。
//     例：「Wセンターの全員曲のうち、野口衣織がセンターに入っていない曲」→ 種類＝全員曲・センターの人数＝2・センターに野口衣織が「入らない」
//  2. 質問の中の比べる言葉（以外・以前・以降・より前・以上・未満・ちょうど など）の数と、使った比べ方の数を比べる。
//     使えていない比べる言葉が残っていれば、一部の条件だけの答えを出さない（条件を落とさない）。
//  3. 条件を全部満たす曲だけを答える。答えの曲ごとに、条件に使った値（発売日・センター・歌唱メンバー）を書く。
//  曲の発売日は、その曲が最初に入った CD の発売日（songs.js の releaseDate）で比べる（答えに書く）。
import { SONGS, CATEGORY } from "./data/songs.js";
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { CD_BONUS_WORKS } from "./data/cdBonus.js";
import { CD_SALES_SINGLES } from "./data/cdSales.js";
import { cdBonusWorkLabel } from "./cdBonusModel.js";
import { normalizeTerm } from "./qaText.js";
import { makeResultSet, songItems, memberItems } from "./qaResultSet.js";
import { TV_APPEARANCES } from "./data/tvAppearances.js";
import { SETLIST_PERFORMANCES } from "./data/setlists.js";
import { mvPublishedAt, mvStatusOf } from "./qaMv.js";
import { resolvePerformances } from "./qaSetlistRel.js";

const WORK_BY_ID = new Map(CD_BONUS_WORKS.map((work) => [work.workId, work]));
const fmt = (dateText) => {
  const [y, m, d] = String(dateText ?? "").split("-").map(Number);
  return d ? `${y}年${m}月${d}日` : m ? `${y}年${m}月` : y ? `${y}年` : "";
};
const make = (status, intent, fields = {}) => ({ status, intent, text: "", details: [], evidence: [], links: [], candidates: [], related: [], ...fields });
const SONG_EVIDENCE = { label: "楽曲のデータ（センター・歌唱メンバー・発売日）", checkedAt: null, urls: [] };
const SALES_EVIDENCE = { label: "CD売上・チャート記録（ビルボード・オリコン）", checkedAt: null, urls: [] };

// 質問の中の比べる言葉（曲の条件として数える）
const COMPARISON_WORDS = /以外|入っていない|入ってない|じゃない|ではない|以前|以降|より前|より後|より(?:も)?あと|以上|以下|未満|超え|ちょうど/g;

// 質問の中のメンバー（質問の読み取りで見つけた名前・愛称。その位置で、センターに入る／入らない・歌うを決める）
function membersIn(raw, entities = []) {
  const found = [];
  for (const entity of entities.filter((entry) => entry.kind === "member" && (entry.ids ?? []).length === 1)) {
    const member = MEMBERS.find((entry) => entry.id === entity.ids[0]);
    const index = raw.indexOf(entity.term) >= 0 ? raw.indexOf(entity.term) : raw.indexOf(member?.name ?? "\u0000");
    if (member && index >= 0) found.push({ id: member.id, name: member.name, index, length: raw.indexOf(entity.term) >= 0 ? entity.term.length : member.name.length });
  }
  if (!found.length) MEMBERS.filter((member) => raw.includes(member.name)).forEach((member) => found.push({ id: member.id, name: member.name, index: raw.indexOf(member.name), length: member.name.length }));
  return found;
}

// 【条件の取り出し】戻り値：{ constraints, askMembers, usedComparisons }
// options.withWork：「21stシングルの曲」「2ndアルバムの曲」を、その CD に入っている曲という条件にする（一覧の絞り込み用）
// 【R24】曲と、ほかの記録の関係（テレビで歌った回数・セトリに入った公演の数・MV の公開日と発売日の差）。曲の条件として組み合わせる
const TV_COUNTS = new Map();
TV_APPEARANCES.forEach((record) => new Set((record.songs ?? []).map((entry) => entry.songId).filter(Boolean)).forEach((id) => TV_COUNTS.set(id, (TV_COUNTS.get(id) ?? 0) + 1)));
const SETLIST_COUNTS = new Map();
SETLIST_PERFORMANCES.forEach((perf) => new Set(perf.items.filter((item) => !item.referenceOnly && item.songId && item.order > 0).map((item) => item.songId)).forEach((id) => SETLIST_COUNTS.set(id, (SETLIST_COUNTS.get(id) ?? 0) + 1)));
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
// 関係の言い方（読んだら、ほかの答え方の「ライブ・番組」の言葉として数えない）
const RELATION_PHRASES = [
  /(テレビ|TV|音楽番組)(で|の)?(の)?(歌唱|披露|歌われた|歌った)?(回数)?(が|は)?(\d+)回以上(あって|ある|の)?/gi,
  /(テレビ|TV|音楽番組)(で|に)(も)?(歌われ|歌っ|披露され|披露し|歌唱され)(た|て(い)?る)?(こと|記録)(が|の)?(ある|あって)|(テレビ|TV|音楽番組)で(の)?(披露|歌唱)(した|された)?(の)?記録(（確認済み）|\(確認済み\))?(が|の)?ある/gi,
  /(セトリ|セットリスト|ライブ)(の記録)?(が|で|に)?(\d+)公演以上(ある|あって)?/g,
  /(ライブの)?(ライブ|セトリ|セットリスト)(で|に)(も)?(披露され|歌われ|披露し|歌っ|入っ|やっ)(た|て(い)?る)?(こと|記録)(が|の)?(ある|あって)|(ライブの)?(ライブ|セトリ)(の記録)?にも入った/g,
  /([^、,。]{2,30}?)(公演|ライブ|コンサート)(でも|で|に)(も)?(歌われ|披露され|歌っ|披露し|やっ)(た|て(い)?る)?/g,
  // 【R26】「音楽番組でも歌われた曲」「テレビでも披露した曲」・「TIF2024のセトリの中で」
  /(テレビ|TV|音楽番組|歌番組)(で|に)(も)(歌われ|歌っ|披露され|披露し|歌唱され)(た|て(い)?る)/gi,
  /([^、,。]{2,30}?)の(セトリ|セットリスト)(の中で|の中から|のうち|で|に入って(い)?る)/g,
  // 【R27】「MVがない曲」「MVがある曲」：MV の台帳で公式の MV があるか
  /(MV|ミュージックビデオ)(が|は|も)?(ない|無い|なし|作られて(い)?ない|出て(い)?ない|存在しない|ある|あって|作られて(い)?る)(?=[^、。？?]{0,6}曲|もの|やつ|の(は|って|を))/gi,
];
export function stripSongRelationPhrases(raw) {
  let text = String(raw ?? "").normalize("NFKC");
  RELATION_PHRASES.forEach((pattern) => (text = text.replace(pattern, " ")));
  return text;
}
export function hasSongRelationPhrase(raw) {
  const text = String(raw ?? "").normalize("NFKC");
  return RELATION_PHRASES.some((pattern) => new RegExp(pattern.source, pattern.flags.replace("g", "")).test(text)) || /発売(日)?より(\d+日以上)?(も)?(前|先|あと|後)に(MV|ミュージックビデオ)/.test(text);
}
function extractRelationConstraints(raw, add) {
  // テレビ：「テレビで歌われたことがある」「音楽番組で披露した記録がある」「テレビの歌唱が5回以上」
  const tvTimes = /(テレビ|TV|音楽番組)(で|の)?(の)?(歌唱|披露|歌われた|歌った)?(回数)?(が|は)?(\d+)回以上/i.exec(raw);
  if (tvTimes) {
    const n = Number(tvTimes[7]);
    add({ key: "tvCount", op: "以上", label: `テレビで${n}回以上歌った`, test: (song) => (TV_COUNTS.get(song.id) ?? 0) >= n }, true);
  } else if (/(テレビ|TV|音楽番組)(で|に)(も)?(歌われ|歌っ|披露され|披露し|歌唱され)(た|て(い)?る)?(こと|記録)(が|の)?(ある|あって)|(テレビ|TV|音楽番組)で(の)?(披露|歌唱)(した|された)?(の)?記録(（確認済み）|\(確認済み\))?(が|の)?ある|(テレビ|TV|音楽番組|歌番組)(で|に)も(歌われ|歌っ|披露され|披露し|歌唱され)(た|て(い)?る)/i.test(raw)) {
    add({ key: "tvAny", label: "テレビで歌った記録がある", test: (song) => (TV_COUNTS.get(song.id) ?? 0) > 0 });
  }
  // セトリ：「ライブでも披露されたことがある」「セトリにも入ったことがある」「セトリの記録が10公演以上」
  const setTimes = /(セトリ|セットリスト|ライブ)(の記録)?(が|で|に)?(\d+)公演以上/.exec(raw);
  if (setTimes) {
    const n = Number(setTimes[4]);
    add({ key: "setlistCount", op: "以上", label: `セトリの記録が${n}公演以上`, test: (song) => (SETLIST_COUNTS.get(song.id) ?? 0) >= n }, true);
  } else if (/(ライブ|セトリ|セットリスト)(で|に)(も)?(披露され|歌われ|披露し|歌っ|入っ|やっ)(た|て(い)?る)?(こと|記録)(が|の)?(ある|あって)|(ライブ|セトリ)(の記録)?にも入った/.test(raw)) {
    add({ key: "setlistAny", label: "ライブで披露した記録がある（曲順の記録）", test: (song) => (SETLIST_COUNTS.get(song.id) ?? 0) > 0 });
  }
  // MV：「CDの発売日よりあとにMVが公開された」「発売日より30日以上前にMVが出ていた」
  const mvDays = /発売(日)?より(\d+)日以上(前|あと|後)に(MV|ミュージックビデオ)が(出|公開|上が)/.exec(raw);
  if (mvDays) {
    const n = Number(mvDays[2]);
    const before = mvDays[3] === "前";
    add({ key: "mvGap", op: "以上", label: `MV が発売日より${n}日以上${before ? "前" : "あと"}に公開`, test: (song) => { const mv = mvPublishedAt(song.id); return Boolean(mv && song.releaseDate) && (before ? daysBetween(mv, song.releaseDate) >= n : daysBetween(song.releaseDate, mv) >= n); } }, true);
  } else if (/(CD(の)?)?発売日?より(も)?(あと|後)に(MV|ミュージックビデオ)が?(公開|出|上が)/.test(raw)) {
    add({ key: "mvAfter", label: "MV が発売日よりあとに公開", test: (song) => { const mv = mvPublishedAt(song.id); return Boolean(mv && song.releaseDate && mv > song.releaseDate); } }, true);
  } else if (/(CD(の)?)?発売日?より(も)?(前|先)に(MV|ミュージックビデオ)が?(公開|出|上が)/.test(raw)) {
    add({ key: "mvBefore", label: "MV が発売日より前に公開", test: (song) => { const mv = mvPublishedAt(song.id); return Boolean(mv && song.releaseDate && mv < song.releaseDate); } }, true);
  }
  // 【R27】MV があるか・無いか（台帳に無い曲は、どちらとも決めない＝入れない）
  // 曲を飾る言い方（「MVがない曲」「MVがあるのは」）のときだけ（「〜のソロ曲ってMVある？」は1曲の質問）
  if (/(MV|ミュージックビデオ)(が|は)?(ない|無い|なし|作られて(い)?ない|出て(い)?ない|存在しない)(?=[^、。？?]{0,6}曲|もの|やつ|の(は|って|を))/i.test(raw)) add({ key: "mvNone", label: "公式の MV が無い（MV の台帳）", test: (song) => mvStatusOf(song.id) === "none" });
  else if (/(MV|ミュージックビデオ)(が|も)?(ある|あって|作られて(い)?る)(?=[^、。？?]{0,6}曲|もの|やつ|の(は|って|を))/i.test(raw)) add({ key: "mvOfficial", label: "公式の MV がある（MV の台帳）", test: (song) => mvStatusOf(song.id) === "official" });
  // 【R26】「TIF2024のセトリの中で」：その公演の曲順の記録にある曲
  const setlistScope = /([^、,。]{2,30}?)の(セトリ|セットリスト)(の中で|の中から|のうち|で|に入って(い)?る)/.exec(raw);
  if (setlistScope) {
    const resolved = resolvePerformances(setlistScope[1]);
    if (resolved?.perfs?.length) {
      const ids = new Set(resolved.perfs.flatMap((perf) => perf.items.filter((item) => !item.referenceOnly && item.songId && item.order > 0).map((item) => item.songId)));
      add({ key: "inPerformance", label: `${resolved.perfs[0].title}のセトリにある`, test: (song) => ids.has(song.id) });
    }
  }
  // 特定の公演で歌われた：「2026年の横浜スタジアム公演でも歌われた」
  const perfPhrase = /([^、,。]{2,30}?)(公演|ライブ|コンサート)(でも|で|に)(も)?(歌われ|披露され|歌っ|披露し|やっ)/.exec(raw);
  if (perfPhrase && !/セトリ|セットリスト/.test(perfPhrase[1])) {
    const resolved = resolvePerformances(`${perfPhrase[1]}${perfPhrase[2]}`);
    if (resolved?.perfs?.length) {
      const ids = new Set(resolved.perfs.flatMap((perf) => perf.items.filter((item) => !item.referenceOnly && item.songId).map((item) => item.songId)));
      add({ key: "inPerformance", label: `${resolved.perfs[0].title}で歌われた`, test: (song) => ids.has(song.id) });
    }
  }
}

export function extractSongConstraints(rawText, today, entities = [], options = {}) {
  const raw = String(rawText ?? "").normalize("NFKC");
  let unclassified = 0;
  const constraints = [];
  let usedComparisons = 0;
  const add = (constraint, comparison = false) => {
    constraints.push(constraint);
    if (comparison) usedComparisons += 1;
  };
  // 種類
  // 【R18】「表題曲とユニット曲は除いて全員曲だけ」：除く種類と、残す種類を分ける
  const CATEGORY_WORDS = [["表題曲", CATEGORY.TITLE_TRACK], ["全員曲", CATEGORY.GROUP_SONG], ["ユニット曲", CATEGORY.UNIT_SONG]];
  const excludeMark = /(は|を)?(除いて|除く|除き|以外|抜きで|抜いて)/;
  // 【R26】「表題曲でもユニット曲でもなくて」「表題曲じゃなくて」も除く言い方
  // 【v445 qa】「ユニット曲もカップリングも含めて全部」：含める言い方の種類は、条件にしない（その種類で絞らない）
  const rawCategory = raw.replace(/((表題曲|全員曲|ユニット曲|カップリング曲?|ソロ曲)(も|と|や|・|、)?)+(を)?(含めて|含めると|含む|含んで|入れて|入れると|込みで|込み)/g, " ");
  const negatedCategories = CATEGORY_WORDS.filter(([word]) => new RegExp(`${word}((と|や|・|、)(表題曲|全員曲|ユニット曲))*(は|を)?(除いて|除く|除き|除いた|除外|以外|抜きで|抜いて|抜いた|じゃない|ではない|じゃなく|ではなく|でもな(く|い))|${word}でも(表題曲|全員曲|ユニット曲)でもな(く|い)`).test(rawCategory));
  if (negatedCategories.length) {
    negatedCategories.forEach(([word, category]) => add({ key: "categoryNot", op: "ne", label: `${word}を除く`, test: (song) => song.category !== category }, true));
    const kept = CATEGORY_WORDS.filter(([word]) => rawCategory.includes(word) && !negatedCategories.some(([neg]) => neg === word));
    if (kept.length === 1) add({ key: "category", label: kept[0][0], test: (song) => song.category === kept[0][1] });
  } else if (/表題曲/.test(rawCategory)) add({ key: "category", label: "表題曲", test: (song) => song.category === CATEGORY.TITLE_TRACK });
  // 【R26】「全員で歌う曲」「みんなで歌う曲」も全員曲（曲の種類の言いかえ）
  else if (/全員曲|(全員|みんな)で歌(う|って|った)/.test(rawCategory)) add({ key: "category", label: "全員曲", test: (song) => song.category === CATEGORY.GROUP_SONG });
  // 【v450 decide・本人の判断】「ユニット曲」にソロ曲（1人の曲）は含めない。「ソロ」と一緒に聞かれたときだけ今までどおり（ソロ曲の条件で絞るため）
  else if (/ユニット曲/.test(rawCategory)) add(/ソロ/.test(raw) ? { key: "category", label: "ユニット曲", test: (song) => song.category === CATEGORY.UNIT_SONG } : { key: "category", label: "ユニット曲（ソロ曲を除く）", soloExcluded: true, test: (song) => song.category === CATEGORY.UNIT_SONG && (song.members ?? []).length !== 1 });
  else if (/カップリング/.test(rawCategory)) add({ key: "category", label: "カップリング曲", test: (song) => song.category !== CATEGORY.TITLE_TRACK && song.category !== CATEGORY.SPECIAL });
  // 【R18】「配信限定シングル」：配信だけで出た作品の曲
  // 【R18】「アルバムの曲は除いて」：アルバムが最初の CD の曲を除く
  if (/アルバム(の曲|曲)?(は|を)?(除いて|除く|除き|除いた|以外|抜きで|抜いて)/.test(raw)) add({ key: "albumNot", op: "ne", label: "アルバムの曲を除く", test: (song) => !String(song.workId ?? "").startsWith("album-") }, true);
  // 「配信限定は入れないで」「配信限定を除いて」：配信限定ではない曲（「配信限定も含めて」は絞らない）
  const digitalNegated = /(配信限定|配信シングル|デジタルシングル)(の曲)?(は|を)?(入れないで|入れずに|除いて|除く|除き|以外|抜きで|抜いて|含めないで|含まない)/.test(raw);
  const digitalIncluded = /(配信限定|配信シングル|デジタルシングル)(の曲)?(も|を)(含めて|含めると|入れて|入れると|含む)/.test(raw);
  if (digitalNegated) add({ key: "digitalNot", op: "ne", label: "配信限定を除く", test: (song) => !String(song.workId ?? "").startsWith("digital-") }, true);
  else if (!digitalIncluded && /配信限定|配信シングル|デジタルシングル/.test(raw)) add({ key: "digitalOnly", label: "配信限定シングル", test: (song) => String(song.workId ?? "").startsWith("digital-") });
  // 【R18】「今いるメンバーの曲」「卒業メンバーの曲」：歌唱メンバーの今の状態
  if (/(今いる|いまいる|現役|今の|今も(＝LOVE|=LOVE|グループ)?にいる|今もいる|今も在籍している)メンバー(の曲|が歌|のソロ曲|のユニット曲)/.test(raw)) add({ key: "singerActive", label: "今のメンバーが歌う曲", test: (song) => (song.members ?? []).length > 0 && song.members.every((name) => MEMBERS.find((member) => member.name === name)?.status === MEMBER_STATUS.ACTIVE) });
  else if (/(卒業(した)?メンバー|元メンバー)(の曲|が歌う曲)(は|を)?(除|以外|抜)/.test(raw)) add({ key: "singerActive", label: "卒業メンバーの曲を除く", test: (song) => (song.members ?? []).length > 0 && !song.members.some((name) => MEMBERS.find((member) => member.name === name)?.status === MEMBER_STATUS.GRADUATED) });
  else if (/(卒業(した)?メンバー|元メンバー)(の曲|が歌)/.test(raw)) add({ key: "singerGraduated", label: "卒業メンバーが歌う曲", test: (song) => (song.members ?? []).some((name) => MEMBERS.find((member) => member.name === name)?.status === MEMBER_STATUS.GRADUATED) });
  // 【R18】センターが「全員」の曲
  // 「センターが全員の曲は除く」：「全員」の曲を除く（「全員」の曲だけにしない）
  if (/センター(が|は)?[「『"]?全員[」』"]?(の曲)?(は|を)?(除|以外|抜)/.test(raw)) add({ key: "centerAllNot", op: "ne", label: "センターが「全員」の曲を除く", test: (song) => !(song.center ?? []).includes("全員") }, true);
  else if (/センター(が|は)?[「『"]?全員[」』"]?(に)?(なって|の曲|で)/.test(raw)) add({ key: "centerAll", label: "センターが「全員」", test: (song) => (song.center ?? []).includes("全員") });
  // 【R18】卒業メンバーがセンター（に入っている）
  if (/(卒業(した)?メンバー|元メンバー|卒業生)(が|の)(センター)/.test(raw)) add({ key: "centerGraduated", label: "卒業メンバーがセンター", test: (song) => (song.center ?? []).some((name) => MEMBERS.find((member) => member.name === name)?.status === MEMBER_STATUS.GRADUATED) });
  // 【R18】「20thシングル以降」「1stアルバムより前」：その CD の発売日と比べる
  const workRelative = /(\d{1,2})(?:st|nd|rd|th|枚目)(?:の)?(シングル|アルバム)(以降|以前|より後|より前|から|まで)/i.exec(raw);
  if (workRelative) {
    const base = WORK_BY_ID.get(`${workRelative[2] === "アルバム" ? "album" : "single"}-${String(workRelative[1]).padStart(2, "0")}`);
    if (base?.releaseDate) {
      const after = /以降|より後|から/.test(workRelative[3]);
      const inclusive = /以降|以前|から|まで/.test(workRelative[3]);
      add({ key: "releaseRelative", op: after ? "ge" : "le", label: `${cdBonusWorkLabel(base)}「${base.title}」（${fmt(base.releaseDate)}）${workRelative[3]}に発売`, test: (song) => Boolean(song.releaseDate) && (after ? (inclusive ? song.releaseDate >= base.releaseDate : song.releaseDate > base.releaseDate) : (inclusive ? song.releaseDate <= base.releaseDate : song.releaseDate < base.releaseDate)) }, true);
    }
  }
  // 【R18】「ソロ曲は除いて」：ソロ曲を除く（ソロ曲だけにしない）
  if (/ソロ(曲)?(は|を)?(除いて|除く|除き|除いた|以外|抜きで|抜いて|抜いた|じゃない|ではない|でない)/.test(raw)) add({ key: "soloNot", op: "ne", label: "ソロ曲を除く", test: (song) => (song.members ?? []).length !== 1 }, true);
  else if (/ソロ曲|ソロの曲|ソロの(配信|シングル|ユニット)|ソロで歌う/.test(raw)) add({ key: "solo", label: "ソロ曲（歌唱メンバー1人）", test: (song) => (song.members ?? []).length === 1 });
  // センターの人数
  // 「Wセンターも含めて」は条件ではない
  // 【v445 qa】「（Wセンターのも）」「Wセンターの曲も全部」も含める言い方
  if (/(Wセンター|ダブルセンター)(の(曲)?)?(も|を)?(含め|含む|含み|含んで|入れ|込み|込みで)|(Wセンター|ダブルセンター)の(曲|もの)?も([)）]|全部|ぜんぶ|$)/.test(raw)) { /* 条件にしない */ }
  else if (/(Wセンター|ダブルセンター)(・全員センター|と全員センター|や全員センター)?(の曲)?(は|を)?(除|以外|抜)|(全員センター)(・|と|や)(Wセンター|ダブルセンター)(は|を)?(除|以外|抜)/.test(raw)) add({ key: "centerCount", op: "ne", label: "Wセンターを除く（センターが1人）", test: (song) => (song.center ?? []).length === 1 && song.center[0] !== "全員" }, /以外/.test(raw));
  else if (/Wセンター|ダブルセンター|センターが(2人|二人|ふたり)|(2人|二人|ふたり)(で|の)センター/.test(raw)) add({ key: "centerCount", label: "Wセンター", test: (song) => (song.center ?? []).length === 2 && !song.center.includes("全員") });
  else if (/単独(で)?(の)?センター|1人で(の)?センター|ひとりで(の)?センター|単独センター|センターが(1人|一人|ひとり)/.test(raw)) add({ key: "centerCount", label: "単独センター", test: (song) => (song.center ?? []).length === 1 && song.center[0] !== "全員" });
  // 【R23】センターの人の今（「現役メンバーがセンター」「センターが卒業メンバー」「センターの2人とも今も在籍」）
  const centerNamesActive = (song) => (song.center ?? []).length > 0 && !song.center.includes("全員") && song.center.every((name) => MEMBERS.find((member) => member.name === name)?.status === MEMBER_STATUS.ACTIVE);
  if (/(現役|今の|今いる)(の)?(メンバー)?がセンター|センター(が|は)(現役|今の)(メンバー)?|センターの(2人|二人|ふたり)?(とも|が)?(今も|現役で)(在籍|いる|グループにいる)|センターの?(2人|二人|ふたり)(が|は)?(どちらも|どっちも|とも|2人とも)?(今も|まだ)?(現役|在籍|グループにいる)/.test(raw)) add({ key: "centerActive", label: "センターが今のメンバー", test: centerNamesActive });
  else if (/(卒業(した)?|元)(メンバー)?がセンター|センター(が|は)(卒業(した)?|元)(メンバー)/.test(raw)) add({ key: "centerGraduated", label: "センターに卒業したメンバーがいる", test: (song) => (song.center ?? []).some((name) => MEMBERS.find((member) => member.name === name)?.status === MEMBER_STATUS.GRADUATED) });
  if (/センターが(決まって|ある|いる)/.test(raw)) add({ key: "centerKnown", label: "センターが決まっている", test: (song) => (song.center ?? []).length > 0 && !song.center.includes("全員") });
  // 歌唱メンバーの人数（「ちょうど6人で歌う」「3人組」）
  const singersCompare = /(\d+)人(以上|以下|未満)(で歌|の曲|が歌)/.exec(raw);
  if (singersCompare) {
    const limit = Number(singersCompare[1]);
    const test = { 以上: (n) => n >= limit, 以下: (n) => n <= limit, 未満: (n) => n < limit }[singersCompare[2]];
    add({ key: "singerCount", op: singersCompare[2], label: `${limit}人${singersCompare[2]}で歌う`, test: (song) => (song.members ?? []).length > 0 && test(song.members.length) }, true);
  }
  // 「センターが1人の曲」の「1人の曲」は、歌う人数ではない
  const singers = singersCompare ? null : /(ちょうど)?(\d+)人(だけ)?(で歌う|で歌って|組|で歌唱|の曲)/.exec(raw.replace(/センター(が|は)?(\d+|一|二|ひと|ふた)人/g, " "));
  if (singers) add({ key: "singerCount", op: "eq", label: `${singers[2]}人で歌う`, test: (song) => (song.members ?? []).length === Number(singers[2]) }, Boolean(singers[1]));
  // メンバー：センターに入る／入らない、歌う（参加する）／歌わない
  // 【R27】「センターが佐々木舞香でも野口衣織でもない」「佐々木舞香も野口衣織もセンターじゃない」：名前を並べた否定は、どの人もセンターに入っていない
  const multiCenterNot = /センター/.test(raw) && /(でも|も)[、,\s]*(ない|なく|センター(じゃ|では|に入って(い)?|に入ってい)ない|センターじゃな)/.test(raw) && membersIn(raw, entities).length >= 2;
  for (const member of membersIn(raw, entities)) {
    const after = raw.slice(member.index + member.length, member.index + member.length + 24).replace(/^(さん|ちゃん|くん)/, "");
    if (multiCenterNot && /^(でも|も)/.test(after)) {
      add({ key: "centerNot", op: "ne", label: `${member.name}がセンターに入っていない`, test: (song) => (song.center ?? []).length > 0 && !song.center.includes(member.name) }, true);
      continue;
    }
    const before = raw.slice(Math.max(0, member.index - 2), member.index);
    const centerBefore = /センター(に|は|の中に)$/.test(raw.slice(Math.max(0, member.index - 6), member.index));
    if (centerBefore && /^(の名前)?(が|は)?(入って|入ってい)(い)?ない/.test(after)) {
      // 【R24】「センターに髙松瞳（の名前）が入っていない」
      add({ key: "centerNot", op: "ne", label: `${member.name}がセンターに入っていない`, test: (song) => (song.center ?? []).length > 0 && !song.center.includes(member.name) }, true);
    } else if (centerBefore && /^(の名前)?(が|も)?(入って|いて|いる)/.test(after)) {
      // 【R24】「センターに野口衣織が入っていて」
      add({ key: "centerHas", label: `${member.name}がセンター`, test: (song) => (song.center ?? []).includes(member.name) });
    } else if (!/センター/.test(raw) && /^(が|は)?(入って|参加して|歌って)(い)?ない/.test(after)) {
      // 【R24】「野口衣織が入っていない曲」：歌唱メンバーに入っていない
      add({ key: "singerNot", op: "ne", label: `${member.name}が歌唱メンバーに入っていない`, test: (song) => (song.members ?? []).length > 0 && !(song.members ?? []).includes(member.name) }, true);
    } else if (/^(が|も)?(参加|歌って|歌唱|入って|歌う)[^、。]{0,8}?(を)?(抜|除|外)/.test(after)) {
      // 【R24】「なぎさが参加してる曲を抜いたら」：歌唱メンバーの否定
      add({ key: "singerNot", op: "ne", label: `${member.name}が歌唱メンバーの曲を除く`, test: (song) => !(song.members ?? []).includes(member.name) }, true);
    } else if (/^(以外|じゃない|ではない)/.test(after) && /センター/.test(raw)) {
      add({ key: "centerNot", op: "ne", label: `${member.name}以外がセンター（${member.name}がセンターに入っていない）`, test: (song) => (song.center ?? []).length > 0 && !song.center.includes("全員") && !song.center.includes(member.name) }, true);
    } else if (/^(が|の)?センターに(入って|入ってい|は入って)(い)?ない|^(が|は)センターじゃない/.test(after) || /^(が|は)?(センター)?(に)?入っていない/.test(after) && /センター/.test(raw)) {
      add({ key: "centerNot", op: "ne", label: `${member.name}がセンターに入っていない`, test: (song) => (song.center ?? []).length > 0 && !song.center.includes(member.name) }, true);
    } else if (/^と/.test(after) && /センター/.test(raw) && membersIn(raw, entities).length >= 2) {
      add({ key: "centerHas", label: `${member.name}がセンター`, test: (song) => (song.center ?? []).includes(member.name) });
    } else if (/^(が|の)(そろって|一緒に|2人で|ふたりで|1人で|ひとりで|一人で)?(単独|W|ダブル)?(で)?(の)?センター|^センター/.test(after) || (/^(が|も)?(入って|入ってい)る/.test(after) && /センター/.test(raw))) {
      add({ key: "centerHas", label: `${member.name}がセンター`, test: (song) => (song.center ?? []).includes(member.name) });
    } else if (/^の(配信限定|配信シングル|デジタルシングル)/.test(after)) {
      // 【R18】「諸橋沙夏の配信限定シングル」：歌唱メンバーかセンターにその人がいる曲
      add({ key: "singerHas", label: `${member.name}が歌う（センターも含む）`, test: (song) => (song.members ?? []).includes(member.name) || (song.center ?? []).includes(member.name) });
    } else if (/^(が|も|と)?(一緒に|いっしょに|一緒で|そろって)?(参加|歌って|歌唱|入って|歌う)/.test(after) || /^と$/.test(before) || /^(の)?ソロ(曲|の曲)/.test(after)) {
      add({ key: "singerHas", label: `${member.name}が歌唱メンバー`, test: (song) => (song.members ?? []).includes(member.name) });
    } else if (/^(以外)/.test(after)) {
      add({ key: "singerNot", op: "ne", label: `${member.name}以外`, test: (song) => !(song.members ?? []).includes(member.name) }, true);
    } else unclassified += 1;
  }
  // 【R26】「ラストノート以外」「木漏れ日は除いて」：名前の一部が曲の名前に当たる曲を除く（人・曲の種類の否定はほかで読む）
  const titleNegation = /([^\s、,。「」『』]{2,20}?)(?:は|を)?(以外|除いて|除く|除き|抜きで|抜いて)/.exec(raw);
  if (titleNegation && !/センター|表題曲|全員曲|ユニット曲|ソロ|カップリング|アルバム|配信|メンバー|卒業|全員/.test(titleNegation[1]) && !membersIn(raw, entities).some((member) => raw.slice(member.index, member.index + member.length + 4).includes(titleNegation[1].slice(-2)))) {
    const fragment = normalizeTerm(titleNegation[1].replace(/^.*(で|の|、|は|を|が)(?=.{3,}$)/, ""));
    const hits = fragment.length >= 3 ? SONGS.filter((song) => normalizeTerm(song.title).includes(fragment)) : [];
    if (hits.length >= 1 && hits.length <= 2) {
      const ids = new Set(hits.map((song) => song.id));
      add({ key: "songNot", op: "ne", label: `${hits.map((song) => `「${song.title}」`).join("・")}を除く`, test: (song) => !ids.has(song.id) }, true);
    }
  }
  extractRelationConstraints(raw, add);
  if (/オリコン/.test(raw) && /1位|一位|首位/.test(raw)) {
    const topWorks = new Set(CD_SALES_SINGLES.filter((row) => row.oriconPeak?.rank === 1).map((row) => row.workId));
    add({ key: "oriconTop", label: "オリコン週間シングルランキングで1位", test: (song) => song.category === CATEGORY.TITLE_TRACK && topWorks.has(song.workId) });
  }
  // 発売の時期（年・比べ方）
  // 【R25】「2022年から2024年の間」「2021年〜2023年」「2022年から2024年まで」：両方の年を含む期間（「から」だけを読んで後ろの年を落とさない）
  // 発売の言い方（出た・発売・リリース・配信）が続くときだけ（「2024年1月のライブ」「2023年から2024年のセトリ」は発売の期間ではない）
  const yearRange = /((?:19|20)\d{2})年(?:\s*(\d{1,2})月)?\s*(?:から|〜|~|－)\s*((?:19|20)\d{2})年(?:\s*(\d{1,2})月)?(?:の間|までの間|まで|にかけて)?(?:に)?(?:出た|出て|発売|リリース|配信)/.exec(raw);
  // 【R25】「2017年12月に出た」：その年のその月
  const yearMonth = yearRange ? null : /((?:19|20)\d{2})年\s*(\d{1,2})月(?:に)?(?:出た|出て|発売|リリース|配信)/.exec(raw);
  const yearCompare = yearRange || yearMonth ? null : /((?:19|20)\d{2})年(?:\s*(\d{1,2})月)?(以前|以降|より前|より後|まで|から)(に)?(出た|発売|リリース|の)?/.exec(raw);
  if (yearRange) {
    const [, y1, m1, y2, m2] = yearRange;
    const start = `${y1}-${m1 ? String(m1).padStart(2, "0") : "01"}-01`;
    const end = `${y2}-${m2 ? String(m2).padStart(2, "0") : "12"}-31`;
    add({ key: "release", op: "range", label: `${y1}年${m1 ? `${Number(m1)}月` : ""}〜${y2}年${m2 ? `${Number(m2)}月` : ""}に発売`, test: (song) => Boolean(song.releaseDate) && song.releaseDate >= start && song.releaseDate <= end }, true);
  } else if (yearMonth) {
    const [, y, m] = yearMonth;
    const prefix = `${y}-${String(m).padStart(2, "0")}`;
    add({ key: "release", label: `${y}年${Number(m)}月に発売`, test: (song) => String(song.releaseDate ?? "").startsWith(prefix) });
  } else if (yearCompare) {
    const [, y, m, opWordRaw] = yearCompare;
    const start = `${y}-${m ? String(m).padStart(2, "0") : "01"}-01`;
    const end = m ? `${y}-${String(m).padStart(2, "0")}-31` : `${y}-12-31`;
    // 【R26】「2019年までに出た曲以外」：比べ方そのものを除く（逆の比べ方にする）
    const negated = /^\s*(に)?(出た|発売された|発売した|リリースされた|発売の|リリースの)?(曲|もの|やつ|の)?(は|を)?(以外|除いて|除く|除き|抜いて|外して)/.test(raw.slice(yearCompare.index + yearCompare[0].length - (yearCompare[4] ?? "").length - (yearCompare[5] ?? "").length));
    const opWord = negated ? { 以降: "より前", から: "より前", 以前: "より後", まで: "より後", より前: "以降", より後: "以前" }[opWordRaw] : opWordRaw;
    const op = /より前/.test(opWord) ? "lt" : /以前|まで/.test(opWord) ? "le" : /以降|から/.test(opWord) ? "ge" : "gt";
    const test = { lt: (d) => d < start, le: (d) => d <= end, ge: (d) => d >= start, gt: (d) => d > end }[op];
    add({ key: "release", op, label: `${y}年${m ? `${Number(m)}月` : ""}${opWord}に発売`, test: (song) => Boolean(song.releaseDate) && test(song.releaseDate) }, /以前|以降|より前|より後/.test(opWord) || negated);
  } else {
    const year = /((?:19|20)\d{2})年(に)?(出た|発売|リリース|の)/.exec(raw)?.[1] ?? (/今年(出た|発売|の)/.test(raw) ? today.slice(0, 4) : /去年(出た|発売|の)/.test(raw) ? String(Number(today.slice(0, 4)) - 1) : null);
    if (year) add({ key: "release", label: `${year}年に発売`, test: (song) => String(song.releaseDate ?? "").startsWith(year) });
  }
  if (options.withWork || (/(\d{1,2})(st|nd|rd|th|枚目)(の)?(シングル|アルバム)の(全員曲|ユニット曲|カップリング|曲)(で|の中で|のうち|から)/i.test(raw) && !/誰|だれ|メンバー|人は/.test(raw))) {
    const numbered = /(\d+)(?:st|nd|rd|th|枚目)(?:の)?(シングル|アルバム)/i.exec(raw);
    const work = numbered ? WORK_BY_ID.get(`${numbered[2] === "アルバム" ? "album" : "single"}-${String(numbered[1]).padStart(2, "0")}`) : null;
    if (work) add({ key: "work", label: `${cdBonusWorkLabel(work)}「${work.title}」の曲`, test: (song) => song.workId === work.workId });
  }
  const askMembers = /(メンバー|人|子)(は|って|を教えて|いる)?[？?]?$|誰[？?]?$/.test(raw);
  return { constraints, askMembers, usedComparisons, unclassified, activeOnly: /今の|現役/.test(raw) };
}

// 【曲の条件で答える】曲の条件が2つ以上（または比べる条件がある）ときだけ。当てはまらなければ null（ほかの答え方に任せる）
export function answerSongConditions(parsed, today) {
  const raw = parsed.raw.normalize("NFKC");
  const relativeWork = parsed.workIds.length === 1 ? /より(後|あと|前)(に)?(発売|出た|リリース)/.exec(raw) : null;
  // 【R18】「（曲）のカップリングで〜」：その曲が入っている CD の、表題曲ではない曲
  // 【R18】「ラブソングに襲われるに入ってるユニット曲は？」：表題曲の名前で、その CD に入っている曲（同じ扱い）
  const askedSong = parsed.songIds.length === 1 ? SONGS.find((song) => song.id === parsed.songIds[0]) : null;
  const titleContainer = askedSong?.workId && askedSong.category === CATEGORY.TITLE_TRACK && /(に|の)(入って(い)?る|収録(されて(い)?る)?)(ユニット曲|全員曲|カップリング|ソロ曲)/.test(raw);
  const couplingOf = askedSong?.workId && (/カップリング/.test(raw) || titleContainer) ? askedSong : null;
  const containerId = parsed.workIds.length === 1 ? parsed.workIds[0] : !parsed.workIds.length && parsed.workNumber ? `${/アルバム/.test(raw) ? "album" : "single"}-${String(parsed.workNumber).padStart(2, "0")}` : null;
  const containerWork = !relativeWork && containerId && /(に|の)(入って(い)?る|収録(されて(い)?る)?)|の(全員曲|ユニット曲|カップリング)/.test(raw) ? WORK_BY_ID.get(containerId) ?? null : null;
  // 【R18】「Overtureを除くと何曲？」：名前を書いた曲を除く（その曲は条件で、質問の主語ではない）
  const negatedSongs = parsed.songIds.map((id) => SONGS.find((song) => song.id === id)).filter((song) => song && new RegExp(`${song.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[」』]?(を|は)?(除|抜|以外)`, "i").test(raw));
  const allNegated = parsed.songIds.length > 0 && negatedSongs.length === parsed.songIds.length;
  if ((parsed.songIds.length && !couplingOf && !allNegated) || (parsed.workIds.length && !relativeWork && !containerWork)) return null;
  if (!/曲|シングル/.test(raw) && !couplingOf) return null;
  // 【R18】「ソロ曲を持ってる人は？」：人の条件（メンバーの条件の答え方に任せる）
  if (/ソロ曲(を|が)?(持って|もって|ある|出して)/.test(raw) && /人|メンバー|誰|だれ|子/.test(raw)) return null;
  // 【R18】「2025年に発売されたCDシングルを教えて」：曲ではなく CD（作品）を聞いている（作品の答え方に任せる）
  const plainRaw = raw.replace(/（[^）]*）|\([^)]*\)/g, "");
  if (/(CD)?シングル(を|は|って)?(教えて|全部|一覧|どれ|何枚|[？?]|$)/.test(plainRaw) && !/曲|配信限定|配信シングル|センター|歌唱|ソロ/.test(plainRaw)) return null;
  // 【R24】曲と記録の関係の言い方（「テレビで歌われたことがある」「セトリの記録が10公演以上」）は、曲の条件として読む（ほかの答え方に回さない）
  if (/ライブ|公演|コンサート|セトリ|披露|歌った|歌われ|やった曲|武道館|ドーム|アリーナ|スタジアム|番組|CM|動画|YouTube|売上|売れ|ビルボード|Billboard/i.test(stripSongRelationPhrases(raw))) return null;
  if (/オリコン|ランキング/.test(raw) && !/1位|一位|首位/.test(raw)) return null;
  const { constraints, askMembers, usedComparisons: usedBase, unclassified, activeOnly } = extractSongConstraints(raw, today, parsed.entities ?? []);
  let usedComparisons = usedBase;
  if (allNegated) {
    negatedSongs.forEach((negated) => constraints.push({ key: "songNot", op: "ne", label: `「${negated.title}」を除く`, test: (song) => song.id !== negated.id }));
    usedComparisons += negatedSongs.length;
  }
  if (containerWork) constraints.push({ key: "work", label: `${cdBonusWorkLabel(containerWork)}「${containerWork.title}」の曲`, test: (song) => song.workId === containerWork.workId });
  if (couplingOf) {
    const work = WORK_BY_ID.get(couplingOf.workId);
    constraints.push({ key: "work", label: `${work ? `${cdBonusWorkLabel(work)}「${work.title}」` : `「${couplingOf.title}」の CD`}の曲`, test: (song) => song.workId === couplingOf.workId });
  }
  if (relativeWork) {
    const base = WORK_BY_ID.get(parsed.workIds[0]);
    if (!base?.releaseDate) return null;
    const after = !/前/.test(relativeWork[1]);
    constraints.push({ key: "releaseRelative", op: after ? "gt" : "lt", label: `${cdBonusWorkLabel(base)}「${base.title}」（${fmt(base.releaseDate)}）より${after ? "後" : "前"}に発売`, test: (song) => Boolean(song.releaseDate) && (after ? song.releaseDate > base.releaseDate : song.releaseDate < base.releaseDate) });
    usedComparisons += 1;
  }
  // 名前はあるのに、その人が曲のどこに関わるか（センター・歌唱）を読めなければ、この答え方では答えない（条件を落とさない）
  if (unclassified) return null;
  const keys = new Set(constraints.map((constraint) => constraint.key));
  const hasComparison = constraints.some((constraint) => constraint.op);
  // 【R18】「ソロ曲を全部教えて」：ソロ曲だけの一覧も（ほかの答え方が無いため）
  const soloList = keys.size === 1 && (keys.has("solo") || keys.has("digitalOnly")) && /全部|一覧|教えて|何曲|どれ|は[？?]?$/.test(raw);
  if (keys.size < 2 && !(hasComparison && keys.size >= 1) && !soloList) return null;
  // 【R18】曲・CD の名前の中の言葉（「恋人以上、好き未満」の「以上」「未満」）は、比べる言葉に数えない
  const rawWithoutTitles = [...SONGS.map((song) => song.title), ...CD_BONUS_WORKS.map((work) => work.title)].filter((title) => title.length >= 3).sort((a, b) => b.length - a.length).reduce((text, title) => text.split(title).join(" "), raw);
  const asked = (rawWithoutTitles.match(COMPARISON_WORDS) ?? []).filter((word) => word !== "だけ" || !/だけで/.test(raw)).length;
  if (asked > usedComparisons) {
    return make("notFound", "songConditions", { reason: "partialCondition", text: "この質問の比べる条件（以外・以前・以降・ちょうど など）の一部を読み取れなかったため、答えを確定しません。", details: [`読み取った条件：${constraints.map((constraint) => constraint.label).join("・")}`], evidence: [SONG_EVIDENCE] });
  }
  const label = constraints.map((constraint) => constraint.label).join("・");
  const list = SONGS.filter((song) => song.category !== CATEGORY.SPECIAL && constraints.every((constraint) => constraint.test(song))).sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)));
  const handled = [hasComparison && constraints.some((constraint) => constraint.op === "ne") ? "negation" : null, /Wセンター|ダブルセンター/.test(raw) ? "pairCenter" : null].filter(Boolean);
  const line = (song) => `${fmt(song.releaseDate)}：「${song.title}」（${song.category}${(song.center ?? []).length ? `・センター ${song.center.join("・")}` : ""}${(song.members ?? []).length ? `・歌唱 ${song.members.join("・")}` : ""}）`;
  // 人を聞いている（「〜の単独センターを務めたことがある今のメンバーは？」）：条件を満たす曲のセンターの人
  if (askMembers) {
    const centerMembers = [...new Set(list.flatMap((song) => (song.center ?? []).filter((name) => name !== "全員")))]
      .filter((name) => !constraints.some((constraint) => constraint.key === "centerNot" && constraint.label.startsWith(name)))
      .map((name) => MEMBERS.find((member) => member.name === name))
      .filter((member) => member && (!activeOnly || member.status === MEMBER_STATUS.ACTIVE));
    if (!centerMembers.length) return make("notFound", "songConditions", { reason: "noData", handled, text: `「${label}」に当てはまる曲のセンターの${activeOnly ? "今の" : ""}メンバーは、登録されていません。`, evidence: [SONG_EVIDENCE] });
    return make("answer", "songConditions", {
      handled,
      text: `「${label}」の曲のセンターを務めた${activeOnly ? "今の" : ""}メンバーは、${centerMembers.map((member) => member.name).join("・")}です。`,
      details: centerMembers.map((member) => `${member.name}：${list.filter((song) => (song.center ?? []).includes(member.name)).map((song) => `「${song.title}」`).join("・")}`),
      answerMemberIds: centerMembers.map((member) => member.id),
      resultSet: makeResultSet("member", `「${label}」の曲のセンター`, memberItems(centerMembers), "given"),
      checks: constraints.map((constraint) => `条件：${constraint.label}`),
      evidence: [SONG_EVIDENCE],
    });
  }
  // 【v450 decide】「ユニット曲」の条件でソロ曲を除いたときは、除いたソロ曲の名前を添える（ソロ曲もユニット曲と思って聞いた人が迷わないように）
  const soloLeftOut = constraints.some((constraint) => constraint.soloExcluded)
    ? SONGS.filter((song) => song.category === CATEGORY.UNIT_SONG && (song.members ?? []).length === 1 && constraints.every((constraint) => constraint.soloExcluded || constraint.test(song)))
    : [];
  const soloNote = soloLeftOut.length ? `ソロ曲の${soloLeftOut.map((song) => `「${song.title}」`).join("・")}は、ユニット曲に数えていません。` : "";
  // 曲の先（「〜を歌ってる子のメンバーカラー」）を聞いているのに、ソロ曲を除いたら曲が無いときは、答えを確定しない（v448 と同じ扱い。除いた理由は添える）
  if (!list.length && soloLeftOut.length && /(歌って(る|いる)|参加して(る|いる)|入って(る|いる))(子|人|メンバー)/.test(raw)) {
    return make("notFound", "droppedCondition", { reason: "partialCondition", handled, text: `「${label}」に当てはまる曲が無いため、聞かれた答えを確定しません。${soloNote}`, checks: constraints.map((constraint) => `条件：${constraint.label}`), evidence: [SONG_EVIDENCE] });
  }
  if (!list.length) return make("notFound", "songConditions", { reason: "noData", handled, text: `「${label}」に当てはまる曲は、登録されていません。${soloNote}`, checks: constraints.map((constraint) => `条件：${constraint.label}`), evidence: [SONG_EVIDENCE] });
  return make("answer", "songConditions", {
    handled,
    text: `「${label}」に当てはまる曲は、登録上${list.length}曲です：${list.slice(0, 12).map((song) => `「${song.title}」`).join("・")}${list.length > 12 ? " ほか" : ""}。${soloNote}`,
    details: [...list.slice(0, 12).map(line), "曲の発売日は、その曲が最初に入った CD（配信限定の曲は配信）の発売日です。"],
    resultSet: makeResultSet("song", `「${label}」の曲`, songItems(list), "asc"),
    answerSongId: list.length === 1 ? list[0].id : null,
    checks: constraints.map((constraint) => `条件：${constraint.label}`),
    evidence: [SONG_EVIDENCE],
  });
}

// 【CD 売上の条件】期間（以前・以降）・しきい値（〜枚以上）・一番多い／少ない・連続の記録・何位
export function answerSalesConditions(parsed, today) {
  const raw = parsed.raw.normalize("NFKC");
  const billboard = /ビルボード|Billboard/i.test(raw);
  const oricon = /オリコン/.test(raw);
  if (!billboard && !oricon) return null;
  const rows = CD_SALES_SINGLES.map((row) => ({ row, work: WORK_BY_ID.get(row.workId) })).filter((entry) => entry.work).sort((a, b) => a.work.releaseDate.localeCompare(b.work.releaseDate));
  const label = (work) => `${cdBonusWorkLabel(work)}「${work.title}」`;
  const copies = (entry) => entry.row.billboardFirstWeek?.copies ?? null;
  const peak = (entry) => entry.row.oriconPeak?.rank ?? null;
  // 期間（「2024年以前に出たシングル」「2020年以降に発売された」）
  const period = /((?:19|20)\d{2})年(以前|以降|より前|より後|まで|から)/.exec(raw);
  const inPeriod = (entry) => {
    if (!period) return true;
    const date = entry.work.releaseDate;
    return { 以前: date <= `${period[1]}-12-31`, まで: date <= `${period[1]}-12-31`, 以降: date >= `${period[1]}-01-01`, から: date >= `${period[1]}-01-01`, より前: date < `${period[1]}-01-01`, より後: date > `${period[1]}-12-31` }[period[2]];
  };
  const pool = rows.filter(inPeriod);
  const periodLabel = period ? `${period[1]}年${period[2]}に発売の` : "";
  const evidence = [SALES_EVIDENCE];
  // 何作目の何位（「1stシングルのオリコン最高位は何位？」）
  const numbered = /(\d+)(st|nd|rd|th|枚目)\s*(シングル)?/i.exec(raw);
  // 【R18】ビルボードの順位（「Hot 100では最高何位？」「Billboardのセールスチャートで何位？」）：その CD（何枚目・作品の名前・曲の名前）の記録
  const chartWork = /何位|最高位|順位/.test(raw) && billboard ? (numbered ? rows.find((entry) => entry.work.workId === `single-${String(numbered[1]).padStart(2, "0")}`) : rows.find((entry) => entry.work.workId === (parsed.workIds?.[0] ?? SONGS.find((song) => song.id === parsed.songIds?.[0])?.workId))) : null;
  if (chartWork) {
    const hot = /Hot\s*100|ホット\s*100/i.test(raw);
    // 初週の順位（「Billboardの初週は何位だった？」）：初週売上のチャートの順位
    if (/初週/.test(raw) && !hot) {
      const week = chartWork.row.billboardFirstWeek;
      if (!week?.rankInWeek) return make("notFound", "salesConditions", { reason: "noData", text: `${label(chartWork.work)}の Billboard JAPAN の初週の順位は、アプリに登録されていません。`, evidence });
      return make("answer", "salesConditions", { text: `${label(chartWork.work)}の Billboard JAPAN の初週の順位は${week.rankInWeek}位です（初週売上 ${Number(week.copies ?? 0).toLocaleString("ja-JP")}枚${week.period ? `・${week.period}` : ""}）。`, subjectWorkId: chartWork.work.workId, evidence: [{ ...SALES_EVIDENCE, urls: [week.source?.url].filter(Boolean) }] });
    }
    const record = hot ? chartWork.row.hot100Peak : chartWork.row.billboardSalesPeak;
    const chart = hot ? "Billboard JAPAN Hot 100（総合ソング・チャート）" : "Billboard JAPAN のシングル・セールス・チャート";
    if (!record?.rank) return make("notFound", "salesConditions", { reason: "noData", text: `${label(chartWork.work)}の${chart}の最高位は、アプリに登録されていません。`, evidence });
    return make("answer", "salesConditions", { text: `${label(chartWork.work)}の${chart}の最高位は${record.rank}位です。`, subjectWorkId: chartWork.work.workId, evidence: [{ ...SALES_EVIDENCE, urls: [record.source?.url].filter(Boolean) }] });
  }
  // 【R18】作品の名前・曲の名前でも（「そのシングル（ズルいよ ズルいね）はオリコンで最高何位？」）
  const oriconWork = oricon && /何位|最高位|順位/.test(raw) && !numbered ? rows.find((entry) => entry.work.workId === (parsed.workIds?.[0] ?? SONGS.find((song) => song.id === parsed.songIds?.[0])?.workId)) : null;
  if (oriconWork) {
    if (!peak(oriconWork)) return make("notFound", "salesConditions", { reason: "noData", text: `${label(oriconWork.work)}のオリコン最高位は、アプリに登録されていません。`, evidence });
    return make("answer", "salesConditions", { text: `${label(oriconWork.work)}のオリコン週間シングルランキングの最高位は${peak(oriconWork)}位です。`, subjectWorkId: oriconWork.work.workId, evidence });
  }
  if (numbered && /何位|最高位|順位/.test(raw) && oricon) {
    const work = rows.find((entry) => entry.work.workId === `single-${String(numbered[1]).padStart(2, "0")}`);
    if (!work) return null;
    if (!peak(work)) return make("notFound", "salesConditions", { reason: "noData", text: `${label(work.work)}のオリコン最高位は、アプリに登録されていません。`, evidence });
    return make("answer", "salesConditions", { text: `${label(work.work)}のオリコン週間シングルランキングの最高位は${peak(work)}位です。`, subjectWorkId: work.work.workId, evidence });
  }
  // 連続の記録（「デビューから何作連続でTOP10」「自己最高を何作連続で更新」）
  if (/連続/.test(raw)) {
    if (/自己最高|最高(記録)?を更新|記録を更新/.test(raw) && billboard) {
      let best = -1;
      const flags = rows.map((entry) => { const value = copies(entry); const record = Number.isFinite(value) && value > best; if (Number.isFinite(value)) best = Math.max(best, value); return { entry, record }; });
      let streak = 0;
      for (let index = flags.length - 1; index >= 0 && flags[index].record; index -= 1) streak += 1;
      return make("answer", "salesConditions", { text: `ビルボードの初週売上の自己最高は、最新の${label(rows.at(-1).work)}まで${streak}作連続で更新しています（登録されている${rows.length}作の中で）。`, details: flags.slice(-Math.max(streak + 1, 3)).map(({ entry, record }) => `${label(entry.work)}：${copies(entry)?.toLocaleString("en-US") ?? "記録なし"}枚${record ? "（自己最高）" : ""}`), evidence });
    }
    const top = /TOP\s*(\d+)|トップ\s*(\d+)|(\d+)位以内/i.exec(raw);
    if (top && oricon) {
      const limit = Number(top[1] ?? top[2] ?? top[3]);
      let streak = 0;
      for (const entry of rows) { if (Number.isFinite(peak(entry)) && peak(entry) <= limit) streak += 1; else break; }
      return make("answer", "salesConditions", { text: `デビューシングルから${streak}作連続で、オリコン週間シングルランキングの${limit}位以内に入っています（登録されている${rows.length}作${streak === rows.length ? "すべて" : ""}）。`, details: rows.slice(0, Math.min(rows.length, streak + 1)).map((entry) => `${label(entry.work)}：最高${peak(entry) ?? "?"}位`).slice(-4), evidence });
    }
    return null;
  }
  // しきい値（「初週売上が30万枚以上」）
  const threshold = /([\d,.]+)\s*(万)?枚(以上|以下|未満|超え)/.exec(raw);
  if (threshold && billboard) {
    const value = Number(threshold[1].replace(/,/g, "")) * (threshold[2] ? 10000 : 1);
    const test = { 以上: (v) => v >= value, 以下: (v) => v <= value, 未満: (v) => v < value, 超え: (v) => v > value }[threshold[3]];
    const hits = pool.filter((entry) => Number.isFinite(copies(entry)) && test(copies(entry)));
    const what = `${periodLabel}シングルで、ビルボードの初週売上が${threshold[1]}${threshold[2] ?? ""}枚${threshold[3]}`;
    if (!hits.length) return make("notFound", "salesConditions", { reason: "noData", text: `${what}のものは、登録されていません。`, evidence });
    return make("answer", "salesConditions", { text: `${what}のものは${hits.length}作です：${hits.map((entry) => `「${entry.work.title}」`).join("・")}。`, details: hits.map((entry) => `${label(entry.work)}：${copies(entry).toLocaleString("en-US")}枚`), resultSet: null, evidence });
  }
  // オリコン1位（「2024年以前に出たシングルで、オリコン週間1位になったもの」「オリコン週間1位を取ったシングルは？」）
  if (oricon && /1位|一位|頂点|首位/.test(raw) && !/初めて|最初|何作|何枚|何回|いくつ/.test(raw) && /シングル|作品|曲|もの|どれ/.test(raw)) {
    // 【R27】「1位を逃した」「1位になれなかった」「1位を取れなかった」：1位ではなかったもの（順位が登録されているものだけ）
    const missed = /(1位|一位|頂点|首位)(を|に|は|には)?(逃|取れ(なかった|て(い)?ない)|なれ(なかった|て(い)?ない)|なら(なかった|ない)|届かなかった|じゃない|ではない|以外|取って(い)?ない|獲得して(い)?ない|獲れなかった)/.test(raw);
    if (missed) {
      const misses = pool.filter((entry) => Number.isFinite(peak(entry)) && peak(entry) !== 1);
      if (!misses.length) return make("notFound", "salesConditions", { reason: "noData", text: `${periodLabel}シングルで、オリコン週間1位を逃したものは登録されていません。`, evidence });
      return make("answer", "salesConditions", { handled: ["negation"], text: `${periodLabel}シングルで、オリコン週間1位にならなかった（最高位が2位以下）のは${misses.length}作です：${misses.map((entry) => `「${entry.work.title}」`).join("・")}。`, details: misses.map((entry) => `${label(entry.work)}（${fmt(entry.work.releaseDate)}発売・最高${peak(entry)}位）`), resultSet: makeResultSet("work", `${periodLabel}オリコン週間1位を逃したシングル`, misses.map((entry) => ({ type: "work", id: entry.work.workId, label: `${label(entry.work)}`, date: entry.work.releaseDate, search: normalizeTerm(entry.work.title) })), "asc"), evidence });
    }
    const hits = pool.filter((entry) => peak(entry) === 1);
    if (!hits.length) return make("notFound", "salesConditions", { reason: "noData", text: `${periodLabel}シングルで、オリコン週間1位になったものは登録されていません。`, evidence });
    return make("answer", "salesConditions", { text: `${periodLabel}シングルで、オリコン週間1位になったのは${hits.length}作です：${hits.map((entry) => `「${entry.work.title}」`).join("・")}。`, details: hits.map((entry) => `${label(entry.work)}（${fmt(entry.work.releaseDate)}発売）`), resultSet: makeResultSet("work", `${periodLabel}オリコン週間1位のシングル`, hits.map((entry) => ({ type: "work", id: entry.work.workId, label: `${label(entry.work)}`, date: entry.work.releaseDate, search: `${entry.work.title}` })), "asc"), evidence });
  }
  // 初めて○万枚を超えた（「Billboard JAPANの初週売上が初めて40万枚を超えたシングル」）
  const firstOver = /初めて\s*([\d,.]+)\s*(万)?枚(を)?(超え|突破|以上)/.exec(raw);
  if (billboard && firstOver) {
    const value = Number(firstOver[1].replace(/,/g, "")) * (firstOver[2] ? 10000 : 1);
    const hit = rows.find((entry) => Number.isFinite(copies(entry)) && copies(entry) > value);
    if (!hit) return make("notFound", "salesConditions", { reason: "noData", text: `ビルボードの初週売上が${firstOver[1]}${firstOver[2] ?? ""}枚を超えたシングルは、登録されていません。`, evidence });
    const titleSong = SONGS.find((song) => song.workId === hit.work.workId && song.category === CATEGORY.TITLE_TRACK);
    return make("answer", "salesConditions", { text: `ビルボードの初週売上が初めて${firstOver[1]}${firstOver[2] ?? ""}枚を超えたのは、${label(hit.work)}（${copies(hit).toLocaleString("en-US")}枚）です。`, subjectWorkId: hit.work.workId, answerSongId: titleSong?.id ?? null, evidence });
  }
  // 期間つきの一番多い／少ない（「2020年以降で、初週売上が一番少ない」）。期間が無い「一番少ない」も
  if (billboard && (period || /(一番|いちばん|最も)少な|最少|最低/.test(raw)) && /(一番|いちばん|最も)(少な|多)|最少|最多|最低|最高(?!位)/.test(raw)) {
    const known = pool.filter((entry) => Number.isFinite(copies(entry)));
    if (!known.length) return null;
    const fewest = /少な|最少|最低/.test(raw);
    const pick = known.slice().sort((a, b) => (copies(a) - copies(b)) * (fewest ? 1 : -1))[0];
    return make("answer", "salesConditions", { text: `${periodLabel}シングルで、ビルボードの初週売上が${fewest ? "いちばん少ない" : "いちばん多い"}のは${label(pick.work)}の${copies(pick).toLocaleString("en-US")}枚です（登録されている${known.length}作の中で）。`, subjectWorkId: pick.work.workId, evidence });
  }
  return null;
}
