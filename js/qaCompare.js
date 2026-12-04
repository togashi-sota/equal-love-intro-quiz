// 【2026-12-03新設・R20、R21 で R20 のブランチから持ってきた（卒業の前後・CD の新しい方を足した）】質問AI：名前を挙げた2つ（人・曲・CD）を、聞かれた性質で比べて1つを選ぶ。DOM に触れない。
//   「とくべチュとラブソングに襲われるってどっちが先に出た？」「ひとみんとしょこってどっちが年上？」
//   「山本杏奈と佐々木舞香ってどっちが背高いの」「呪って呪ってと劇薬中毒、テレビでいっぱい歌ってるのどっち」
//   「その2枚で、オリコン初週の売上が多かったのはどっち？」（前の答えの一覧の2つ。呼ぶ側が ids を渡す）
//
// 【しくみ】比べる性質の表（COMPARE_ATTRIBUTES）：性質ごとに「その性質を表す言葉」「何の種類を比べるか」「値の取り方」「大きい方・小さい方」を書く。
//   質問から、比べる2つ（同じ種類がちょうど2つ）と性質（表の1行）が決まったときだけ答える。決まらなければ null（今までの答え方に任せる）。
//   値が片方でも無ければ、選ばずに「記録が無い」と答える。同じ値なら「同じ」と答える（どちらかに決めない）。
// 【答えの形】本文は選んだ1つとその値だけ（「佐々木舞香のほうが年上です（2000年1月21日生まれ）。」）。比べた値は答えの注（contextNote）に両方書く（根拠が見えるように）。
import { MEMBERS } from "./data/members.js";
import { SONGS } from "./data/songs.js";
import { CD_BONUS_WORKS } from "./data/cdBonus.js";
import { TV_APPEARANCES } from "./data/tvAppearances.js";
import { SETLIST_PERFORMANCES } from "./data/setlists.js";
import { CD_SALES_SINGLES, CD_SALES_ALBUMS } from "./data/cdSales.js";
import { mvPublishedAt } from "./qaMv.js";

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const WORK_BY_ID = new Map(CD_BONUS_WORKS.map((work) => [work.workId, work]));
const SALES_BY_WORK = new Map([...CD_SALES_SINGLES, ...CD_SALES_ALBUMS].map((entry) => [entry.workId, entry]));
// 【R22】オリコン週間の最高順位の言い方（「最高順位がいい」「順位が高い」）。値は小さいほど上
// 【R24】「上の順位まで行けた」「1位になった（のはどっち）」も最高順位の比べ
const PEAK_WORDS = /(最高(順)?位|順位|ランキング).{0,8}(いい|良い|良かった|よかった|高い|高かった|上)|上の順位|(オリコン|ランキング|週間).{0,16}(1位|一位|首位)(に|を)?(なった|取った|獲得|になれた)/;
function titleTrackPeak(songId) {
  const song = SONG_BY_ID.get(songId);
  const work = song ? WORK_BY_ID.get(song.workId) : null;
  if (!work || String(work.title).normalize("NFKC") !== String(song.title).normalize("NFKC")) return null;
  return SALES_BY_WORK.get(work.workId)?.oriconPeak?.rank ?? null;
}
// 【R22】表題曲（曲名と CD の名前が同じ）のときだけ、その CD のオリコン初週売上（カップリング曲に CD の売上を当てない）
function titleTrackSales(songId) {
  const song = SONG_BY_ID.get(songId);
  const work = song ? WORK_BY_ID.get(song.workId) : null;
  if (!work || String(work.title).normalize("NFKC") !== String(song.title).normalize("NFKC")) return null;
  return SALES_BY_WORK.get(work.workId)?.oriconFirstWeek?.manCopies ?? null;
}
const make = (status, intent, fields = {}) => ({ status, intent, text: "", details: [], evidence: [], links: [], candidates: [], related: [], ...fields });
const dateText = (iso) => {
  const [y, m, d] = String(iso ?? "").split("-").map(Number);
  return d ? `${y}年${m}月${d}日` : "";
};
// 曲がテレビ（音楽番組）で歌われた回数・ライブ（曲順の記録）で歌われた公演の数
const tvCount = (songId) => TV_APPEARANCES.filter((record) => record.publish !== false && (record.songs ?? []).some((entry) => entry.songId === songId)).length;
const liveCount = (songId) => SETLIST_PERFORMANCES.filter((perf) => (perf.items ?? []).some((item) => item.songId === songId)).length;
// 次の誕生日（今日を含む）
function nextBirthday(birthday, today) {
  if (!birthday || !today) return null;
  const [, m, d] = birthday.split("-");
  const year = Number(today.slice(0, 4));
  const thisYear = `${year}-${m}-${d}`;
  return thisYear >= today ? thisYear : `${year + 1}-${m}-${d}`;
}

// ---- 比べる性質の表 ----
// kind：比べる種類（member・song・work）。words：性質の言葉。value(id, today)：値（無ければ null）。pick：大きい方（max）か小さい方（min）か。
// word：答えの言い方（「〇〇のほうが年上です」）。label：比べた値の名前。show(value)：値の書き方
const COMPARE_ATTRIBUTES = [
  { key: "older", word: "年上", kind: "member", words: /年上|お姉さん|早く生まれ|先に生まれ|生まれ(たの)?が早い|年齢が上/, value: (id) => MEMBER_BY_ID.get(id)?.birthday ?? null, pick: "min", label: "生年月日", show: (v) => `${dateText(v)}生まれ` },
  { key: "younger", word: "年下", kind: "member", words: /年下|若い|遅く生まれ|あとに生まれ|後に生まれ|生まれ(たの)?が遅い|年齢が下/, value: (id) => MEMBER_BY_ID.get(id)?.birthday ?? null, pick: "max", label: "生年月日", show: (v) => `${dateText(v)}生まれ` },
  { key: "taller", word: "背が高い", kind: "member", words: /背が高|背の高|身長が高|背高/, value: (id) => MEMBER_BY_ID.get(id)?.heightCm ?? null, pick: "max", label: "身長", show: (v) => `${v}cm` },
  { key: "shorter", word: "背が低い", kind: "member", words: /背が低|背の低|身長が低|背低/, value: (id) => MEMBER_BY_ID.get(id)?.heightCm ?? null, pick: "min", label: "身長", show: (v) => `${v}cm` },
  // 【R24】「誕生日が早いのはどっち」：1年の中で誕生日（月日）が早いほう（生まれた年は比べない。「次の誕生日」は別の性質）
  { key: "birthdayEarlierInYear", word: "1年の中で誕生日が早い", kind: "member", words: /(^|[^の])誕生日(が|の方が|のほうが)(早い|先)(?!に来)|(生まれた)?月日(が|の方が|のほうが)早い/, value: (id) => (MEMBER_BY_ID.get(id)?.birthday ? MEMBER_BY_ID.get(id).birthday.slice(5) : null), pick: "min", label: "誕生日（月日）", show: (v) => `${Number(v.slice(0, 2))}月${Number(v.slice(3, 5))}日` },
  // 【R24】ソロ曲（歌唱メンバーが1人の曲）の数
  { key: "moreSolo", word: "ソロ曲が多い", kind: "member", words: /ソロ(曲)?.{0,10}(たくさん|多く|多い|いっぱい)/, value: (id) => SONGS.filter((song) => (song.members ?? []).length === 1 && song.members[0] === MEMBER_BY_ID.get(id)?.name).length, pick: "max", label: "ソロ曲の数（歌唱メンバーの登録）", show: (v) => `${v}曲` },
  { key: "joinedFirst", word: "先に加入", kind: "member", words: /先に(加入|入っ|入り)|加入(したの)?が早/, value: (id) => MEMBER_BY_ID.get(id)?.joinDate ?? null, pick: "min", label: "加入日", show: (v) => `${dateText(v)}加入` },
  // 【R21】卒業の前後（卒業していない人は値なし＝比べない）
  { key: "graduatedFirst", word: "先の卒業", kind: "member", words: /先に卒業|早く卒業|最初に卒業|前に卒業/, value: (id) => MEMBER_BY_ID.get(id)?.graduationDate ?? null, pick: "min", label: "卒業日", show: (v) => `${dateText(v)}卒業` },
  { key: "graduatedLater", word: "あとの卒業", kind: "member", words: /(あと|後)に卒業|遅く卒業|最近卒業/, value: (id) => MEMBER_BY_ID.get(id)?.graduationDate ?? null, pick: "max", label: "卒業日", show: (v) => `${dateText(v)}卒業` },
  { key: "birthdaySoon", word: "次の誕生日が先", kind: "member", words: /(次の)?誕生日が(先|早く|近)|次の誕生日が早い|誕生日(が)?先に来/, value: (id, today) => nextBirthday(MEMBER_BY_ID.get(id)?.birthday, today), pick: "min", label: "次の誕生日", show: (v) => dateText(v) },
  // 【R22】曲の MV の公開日（公式 YouTube。js/qaMv.js）：発売の前後より先に読む（「MV が先に出たのは」を発売日で答えない）
  { key: "mvFirst", word: "MV の公開が先", kind: "song", words: /(MV|PV|ミュージックビデオ).{0,16}(先|早|古|前に)|(先|早く)に?(公開|解禁|アップ)/i, value: (id) => mvPublishedAt(id), pick: "min", label: "MV の公開日", show: (v) => `${dateText(v)}に MV 公開` },
  { key: "mvLater", word: "MV の公開があと", kind: "song", words: /(MV|PV|ミュージックビデオ).{0,16}(新しい|あと|後|最近|遅)|(あと|後)に?(公開|解禁|アップ)/i, value: (id) => mvPublishedAt(id), pick: "max", label: "MV の公開日", show: (v) => `${dateText(v)}に MV 公開` },
  // 【R22】「よりヒットしたのは」「売れたのは」（表題曲だけ）：その曲が表題曲の CD のオリコン初週売上で比べる
  { key: "hitMore", word: "オリコン初週売上（表題曲の CD）が多い", kind: "song", words: /^(?!.*(ビルボード|Billboard)).*(ヒット|売れ(た|て|る)|売上|売り上げ|セールス)/i, value: (id) => titleTrackSales(id), pick: "max", label: "表題曲の CD のオリコン初週売上", show: (v) => `${v}万枚` },
  // 曲：テレビ・ライブで歌った回数（「いっぱい」「多く」）は、発売の前後より先に読む
  { key: "tvMore", word: "音楽番組で歌った回数が多い", kind: "song", words: /(テレビ|TV|音楽番組|歌番組|地上波).{0,12}(いっぱい|たくさん|多く|多い|よく)|(テレビ|TV|音楽番組|歌番組|地上波).{0,8}(回数|披露).{0,40}(多|少|上)/i, value: (id) => tvCount(id), pick: "max", label: "音楽番組で歌った回数（登録上）", show: (v) => `${v}回` },
  { key: "liveMore", word: "ライブで歌った回数が多い", kind: "song", words: /(ライブ|公演|コンサート|セトリ).{0,40}(いっぱい|たくさん|多く|多い|よく)/, value: (id) => liveCount(id), pick: "max", label: "曲順の記録がある公演で歌った数", show: (v) => `${v}公演` },
  { key: "peakBetter", word: "オリコン週間の最高順位（表題曲の CD）が上", kind: "song", words: PEAK_WORDS, value: (id) => titleTrackPeak(id), pick: "min", label: "表題曲の CD のオリコン週間の最高順位", show: (v) => `${v}位` },
  { key: "releasedFirst", word: "先", kind: "song", words: /(発売|リリース|配信)(日)?(が|の方が|のほうが)(早|先)|早い(ほう|方)|^早い$|先に(出|発売|リリース|配信)|早く(出|発売)|前に(出|発売)|古い|出たのが早/, value: (id) => SONG_BY_ID.get(id)?.releaseDate ?? null, pick: "min", label: "発売日", show: (v) => `${dateText(v)}発売` },
  { key: "releasedLater", word: "新しい", kind: "song", words: /(発売|リリース|配信)(日)?(が|の方が|のほうが)(遅|あと|後)|あとに(出|発売)|後に(出|発売)|新しい|最近/, value: (id) => SONG_BY_ID.get(id)?.releaseDate ?? null, pick: "max", label: "発売日", show: (v) => `${dateText(v)}発売` },
  // CD：初週の売上（オリコン・ビルボード）・発売日
  { key: "oriconFirstWeekMore", word: "オリコン初週売上が多い", kind: "work", words: /^(?!.*(ビルボード|Billboard)).*((オリコン).{0,10}(初週|売上|売り上げ|枚数).{0,8}(多|上)|初週.{0,8}(多|上))/i, value: (id) => SALES_BY_WORK.get(id)?.oriconFirstWeek?.manCopies ?? null, pick: "max", label: "オリコン初週売上", show: (v) => `${v}万枚` },
  { key: "billboardFirstWeekMore", word: "ビルボード初週売上が多い", kind: "work", words: /(ビルボード|Billboard).{0,10}(初週|売上|売り上げ|枚数|セールス).{0,60}(多|上)/i, value: (id) => SALES_BY_WORK.get(id)?.billboardFirstWeek?.copies ?? null, pick: "max", label: "ビルボード初週売上", show: (v) => `${v.toLocaleString("en-US")}枚` },
  { key: "workPeakBetter", word: "オリコン週間の最高順位が上", kind: "work", words: PEAK_WORDS, value: (id) => SALES_BY_WORK.get(id)?.oriconPeak?.rank ?? null, pick: "min", label: "オリコン週間の最高順位", show: (v) => `${v}位` },
  { key: "workReleasedFirst", word: "先", kind: "work", words: /(発売|リリース)(日)?(が|の方が|のほうが)(早|先)|先に(出|発売|リリース)|古い|前に(出|発売)/, value: (id) => WORK_BY_ID.get(id)?.releaseDate ?? null, pick: "min", label: "発売日", show: (v) => `${dateText(v)}発売` },
  // 【R21】CD の新しい方（「後から出た方」）
  { key: "workReleasedLater", word: "新しい", kind: "work", words: /(あと|後)(から|に)(出|発売)|新しい|最近/, value: (id) => WORK_BY_ID.get(id)?.releaseDate ?? null, pick: "max", label: "発売日", show: (v) => `${dateText(v)}発売` },
];

// 「どっち」「どちら」で2つから選ぶ質問か
const CHOICE_WORDS = /どっち|どちら|どっちの方|どちらの方|比べ(て|ると|たら)/;
const nameOfItem = (kind, id) => (kind === "member" ? MEMBER_BY_ID.get(id)?.name : kind === "song" ? `「${SONG_BY_ID.get(id)?.title}」` : `「${WORK_BY_ID.get(id)?.title}」`);

// 性質の行を決める（比べる種類が分かっていれば、その種類の行だけ）
export function readCompareAttribute(rawText, kind = null) {
  const raw = String(rawText ?? "").normalize("NFKC");
  return COMPARE_ATTRIBUTES.find((entry) => (!kind || entry.kind === kind) && entry.words.test(raw)) ?? null;
}

// 2つ（ids）を性質で比べて選ぶ。kind：member・song・work。note：前の答えから選んだときの説明
export function compareTwo(kind, ids, rawText, today, note = null) {
  const attribute = readCompareAttribute(rawText, kind);
  if (!attribute || ids.length !== 2 || ids[0] === ids[1]) return null;
  const values = ids.map((id) => attribute.value(id, today));
  const names = ids.map((id) => nameOfItem(kind, id));
  // 【R24】「誕生日が早いのはどっち」：生まれた年が違い、「年上」と「1年の中で月日が早い」で答えが変わるときは、どちらの意味か確かめる
  if (attribute.key === "birthdayEarlierInYear" && !/月日|生まれ(年|た年)が同じ|同い年|同じ年/.test(String(rawText ?? "").normalize("NFKC"))) {
    const births = ids.map((id) => MEMBER_BY_ID.get(id)?.birthday ?? null);
    if (births.every(Boolean) && births[0].slice(0, 4) !== births[1].slice(0, 4)) {
      const older = births[0] < births[1] ? 0 : 1;
      const earlierInYear = values[0] < values[1] ? 0 : 1;
      if (older !== earlierInYear) {
        const pair = `${names[0]}と${names[1]}`;
        return make("candidates", "compareClarify", { text: `「誕生日が早い」は、年上（早く生まれた）のことですか？ それとも1年の中で誕生日（月日）が早いほうのことですか？（${pair}は、どちらの意味かで答えが変わります）`, candidates: [{ label: "年上のほう（早く生まれた）", question: `${pair}、年上なのはどっち？` }, { label: "1年の中で誕生日（月日）が早いほう", question: `${pair}、生まれた月日が早いのはどっち？` }], details: [], evidence: [{ label: "メンバーのデータ", checkedAt: null, urls: [] }], handled: ["compare"] });
      }
    }
  }
  // 比べた値（両方）は、答えの注（contextNote）に書く。答えの本文・詳細は選んだ1つだけ（もう一方の名前を答えのように見せない）
  const reference = `比べた${attribute.label}：${ids.map((id, index) => `${names[index]} ${values[index] === null ? "記録なし" : attribute.show(values[index])}`).join("／")}。`;
  const base = { evidence: [{ label: kind === "member" ? "メンバーのデータ" : kind === "work" ? "CD の売上・発売のデータ" : "曲のデータ・出演の記録", checkedAt: null, urls: [] }], contextNote: `${note ?? ""}${reference}`, handled: ["compare"] };
  if (values.some((value) => value === null)) {
    return make("notFound", "compareTwo", { ...base, reason: "noData", text: `${names.join("と")}の${attribute.label}が両方そろっていないため、比べられません。` });
  }
  if (values[0] === values[1]) {
    return make("answer", "compareTwo", { ...base, text: `${names.join("と")}は、${attribute.label}が同じです（${attribute.show(values[0])}）。`, details: [] });
  }
  const better = attribute.pick === "max" ? (values[0] > values[1] ? 0 : 1) : (values[0] < values[1] ? 0 : 1);
  const id = ids[better];
  // 【R21】比べた2人は、会話の状態に「話の中の人」として残す（次の「お姉さんのほうが〜」で、もう一度2人から選べるように）
  const fields = kind === "member" ? { answerMemberIds: [id], answerMemberId: id, contextMemberIds: ids.filter((other) => other !== id) } : kind === "song" ? { answerSongId: id } : { subjectWorkId: id };
  // 詳細の「参考」：選んだ方と、もう一方の値（もう一方の名前は注に書く。答えの本文・詳細に並べて、どちらが答えか紛らわしくしない）
  const other = values[1 - better];
  return make("answer", "compareTwo", { ...base, ...fields, text: `${names[better]}のほうが${attribute.word}です（${attribute.show(values[better])}）。`, details: [`参考：比べた${attribute.label}は、${names[better]}が${attribute.show(values[better])}、もう一方が${attribute.show(other)}です。`] });
}

// 質問に名前が書かれた2つを比べる（parsed：parseQuestion の結果）。当てはまらなければ null
// 【R23】「AとB、先に卒業したのは」：2つを挙げて「〜のは」で終わる（「どっち」が無い）質問も、2つから選ぶ質問
const PICK_ENDING = /(と|、|,)[^、,]{0,40}(のは|のって|ほうは|方は|のほう|の方)[？?]?$/;
// 【R23】「5thシングルと6thシングル」「20枚目と21枚目のシングル」：シングルの番号2つ
function singlesByNumberIn(raw) {
  const numbers = [...raw.matchAll(/(\d{1,2})(?:th|st|nd|rd|枚目)/gi)].map((match) => Number(match[1]));
  if (numbers.length !== 2 || !/シングル/.test(raw)) return [];
  const ids = numbers.map((number) => CD_BONUS_WORKS.find((work) => work.kind === "single" && work.number === number)?.workId ?? `single-${String(number).padStart(2, "0")}`);
  return ids.every((id) => WORK_BY_ID.has(id)) && ids[0] !== ids[1] ? ids : [];
}
// 【R23】名前を挙げた3人以上の中で一番（「諸橋沙夏・山本杏奈・大谷映美里の3人の中で一番若いのは？」）：性質の表で選ぶ（値がそろうときだけ）
function answerSuperlativeNamed(memberIds, raw, today) {
  if (memberIds.length < 3 || !/(の中で|のうち|の中から|で|だと|では|なら)[、,\s]*(一番|いちばん|最も)/.test(raw)) return null;
  const attribute = readCompareAttribute(raw, "member");
  if (!attribute) return null;
  const values = memberIds.map((id) => ({ id, value: attribute.value(id, today) }));
  if (values.some((entry) => entry.value === null)) return null;
  const sorted = values.slice().sort((a, b) => (a.value < b.value ? -1 : a.value > b.value ? 1 : 0));
  const best = attribute.pick === "max" ? sorted[sorted.length - 1] : sorted[0];
  if (values.filter((entry) => entry.value === best.value).length > 1) return null;
  const name = MEMBER_BY_ID.get(best.id)?.name;
  return make("answer", "compareTwo", { text: `${memberIds.length}人の中で一番${attribute.word}${/い$/.test(attribute.word) ? "" : "な"}のは、${name}です（${attribute.show(best.value)}）。`, details: [], answerMemberIds: [best.id], answerMemberId: best.id, contextMemberIds: memberIds.filter((id) => id !== best.id), contextNote: `比べた${attribute.label}：${values.map((entry) => `${MEMBER_BY_ID.get(entry.id)?.name} ${attribute.show(entry.value)}`).join("／")}。`, evidence: [{ label: "メンバーのデータ", checkedAt: null, urls: [] }], handled: ["compare"] });
}
export function answerCompareNamed(parsed, today) {
  const raw = String(parsed.raw ?? "").normalize("NFKC");
  const memberIds = [...new Set(parsed.memberIds ?? [])];
  const superlative = answerSuperlativeNamed(memberIds, raw, today);
  if (superlative) return superlative;
  const songIds = [...new Set(parsed.songIds ?? [])];
  const numbered = !songIds.length && !memberIds.length ? singlesByNumberIn(raw) : [];
  const workIds = numbered.length ? numbered : [...new Set(parsed.workIds ?? [])];
  const twoNamed = memberIds.length === 2 || songIds.length === 2 || workIds.length === 2;
  if (!CHOICE_WORDS.test(raw) && !(twoNamed && PICK_ENDING.test(raw) && readCompareAttribute(raw))) return null;
  if (memberIds.length === 2 && !songIds.length) return compareTwo("member", memberIds, raw, today);
  if (songIds.length === 2 && !memberIds.length) {
    // 曲の性質が無く、CD の性質（初週の売上）なら、曲の入っている CD で比べる
    if (!readCompareAttribute(raw, "song") && readCompareAttribute(raw, "work")) {
      const works = [...new Set(songIds.map((id) => SONG_BY_ID.get(id)?.workId).filter(Boolean))];
      return works.length === 2 ? compareTwo("work", works, raw, today) : null;
    }
    return compareTwo("song", songIds, raw, today);
  }
  if (workIds.length === 2 && !memberIds.length && !songIds.length) return compareTwo("work", workIds, raw, today);
  return null;
}

// ---- 【R20】「（一覧の質問）を、（性質）の順に並べて」：一覧の質問と並べ方に分ける ----
// 例：「その2曲のセンターを、年上の人から順に並べて」→ 質問「その2曲のセンターは？」＋ 並べ方（年上）。
// 前が一覧を指す言葉だけ（「その2人を、背の高い順に」）のときは分けない（前の答えの人を並べる、今までの決まりに任せる）
const SORT_TAIL = /^(.{2,}?)[をは][、,\s]*(.{1,12}?)(人|ほう|方|曲|もの)?(から)?(の)?(順番|順)(に|で)?(並べて|ならべて|教えて|して|並べると|すると)?[？?。]?$/;
export function splitSortClause(rawText) {
  const text = String(rawText ?? "").normalize("NFKC").trim();
  const match = SORT_TAIL.exec(text);
  if (!match) return null;
  const attribute = COMPARE_ATTRIBUTES.find((entry) => entry.kind === "member" && entry.words.test(match[2]));
  if (!attribute || !["older", "younger", "taller", "shorter"].includes(attribute.key)) return null;
  const head = match[1].replace(/[、,\s]+$/, "");
  // 前の答えの一覧を指す言葉（「その2曲の〜」「それぞれの〜」）で始まり、その後ろに聞くこと（「センター」）がある質問だけ分ける
  // （「現役メンバーを年上の順に」は、今までの並べる答え方に任せる）
  const listLead = /^(じゃあ|では)?[、,\s]*(その|この|それぞれ)(\d|[二三四五六])?(人|曲|つ)?(たち)?/.exec(head);
  const content = listLead ? head.slice(listLead[0].length) : "";
  if (!listLead || content.replace(/^の/, "").length < 2) return null;
  return { question: `${head}は？`, attribute };
}

// 人の一覧を、性質の順に並べる（値の無い人は後ろ）
export function sortMembersByAttribute(memberIds, attribute, today) {
  const rows = memberIds.map((id) => ({ id, value: attribute.value(id, today) }));
  const known = rows.filter((row) => row.value !== null).sort((a, b) => (attribute.pick === "max" ? (a.value < b.value ? 1 : a.value > b.value ? -1 : 0) : (a.value < b.value ? -1 : a.value > b.value ? 1 : 0)));
  const ordered = [...known, ...rows.filter((row) => row.value === null)];
  return {
    ids: ordered.map((row) => row.id),
    text: `${attribute.word.replace(/^次の/, "")}の順に並べると、${ordered.map((row) => `${MEMBER_BY_ID.get(row.id)?.name}（${row.value === null ? "記録なし" : attribute.show(row.value)}）`).join("→")}です。`,
  };
}
