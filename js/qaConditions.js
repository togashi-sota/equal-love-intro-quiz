// 質問AI：条件を独立して取り出し、組み合わせて探す（2026-12-02新設・R15 本人の依頼「複数条件の質問を最優先で改善」）。DOM に触れない。
//
// 【しくみ】
//   1. 質問から条件を1つずつ取り出す（extractConditions）
//        誰（メンバー・2人だけ）／いつ（年・月・以降・以前）／何（テレビ・曲・センター・表題曲・YouTube・セトリの部分）／
//        メンバーの属性（色・星座・血液型・出身・生まれ年・身長）／並び順（古い順・新しい順）／件数
//   2. その条件の組み合わせを「全部」使える探し方（実行部）だけで探す
//   3. 取り出した条件のうち、使えなかった条件が1つでもあれば、答えを確定しない（一部の条件だけで答えない）
// 戻り値：{ status, intent, text, details, evidence, links } または null（この仕組みの質問ではない＝今までの答え方に任せる）
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { SONGS, CATEGORY } from "./data/songs.js";
import { TV_VARIETY_RECORDS, TV_VARIETY_CHECKED_DATE } from "./data/tvVariety.js";
import { SETLIST_PERFORMANCES, SETLIST_SECTION_LABELS } from "./data/setlists.js";
import { computeAge } from "./memberAge.js";
import { getCalendarSnapshot } from "./calendarData.js";
import { normalizeTerm } from "./qaText.js";
import { makeResultSet, songItems, memberItems, tvItems } from "./qaResultSet.js";
import { matchLiveShows } from "./qaLiveShows.js";
import { describeCenterSongKind } from "./centerChart.js"; // 【v449 center2】「シングルの表題曲」にアルバムのリード曲を入れない

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const nameOf = (id) => MEMBER_BY_ID.get(id)?.name ?? id;
const fmt = (dateText) => {
  const [year, month, day] = String(dateText).split("-").map(Number);
  return day ? `${year}年${month}月${day}日` : month ? `${year}年${month}月` : `${year}年`;
};
const answer = (intent, text, fields = {}) => ({ status: "answer", intent, text, details: [], evidence: [], links: [], ...fields });
const notFound = (intent, text, fields = {}) => ({ status: "notFound", intent, text, details: [], evidence: [], links: [], reason: "noData", ...fields });
const PROFILE_EVIDENCE = { label: "メンバーのプロフィール（公式サイト）", checkedAt: null, urls: [] };
const memberLink = (member) => ({ label: `${member.name}の個人ページ`, target: { kind: member.status === MEMBER_STATUS.GRADUATED ? "membersList" : "member", memberId: member.id } });

// ---- 言葉 ----
const ASK_WHO = /誰|だれ|メンバー|人(たち|達)?(は|って|いる|を|教えて|？|\?|$)|子(は|って|いる|？|\?|$)|どの子|全員|一覧|いる？|いる\?|いますか/;
// 星座（漢字・ひらがな → データの書き方）
const ZODIAC_WORDS = [["おひつじ座", /牡羊座|おひつじ座/], ["おうし座", /牡牛座|おうし座/], ["ふたご座", /双子座|ふたご座/], ["かに座", /蟹座|かに座/], ["しし座", /獅子座|しし座/], ["おとめ座", /乙女座|おとめ座/], ["てんびん座", /天秤座|てんびん座/], ["さそり座", /蠍座|さそり座/], ["いて座", /射手座|いて座/], ["やぎ座", /山羊座|やぎ座/], ["みずがめ座", /水瓶座|みずがめ座/], ["うお座", /魚座|うお座/]];
// 都道府県の言い換え（地名・名物 → 都道府県）。数を絞った小さな表（推測を広げない）
const PLACE_WORDS = [
  [/名古屋|なごや/, ["愛知県"]], [/横浜|よこはま|ハマ/, ["神奈川県"]], [/博多|はかた/, ["福岡県"]], [/もみじ饅頭|もみじまんじゅう/, ["広島県"]],
  [/札幌|さっぽろ/, ["北海道"]], [/仙台|せんだい/, ["宮城県"]], [/宇都宮/, ["栃木県"]], [/水戸/, ["茨城県"]], [/さいたま|浦和|大宮/, ["埼玉県"]],
  [/北関東/, ["茨城県", "栃木県", "群馬県"]], [/(?:^|[^北])関東/, ["東京都", "神奈川県", "埼玉県", "千葉県", "茨城県", "栃木県", "群馬県"]], [/関西|近畿/, ["大阪府", "京都府", "兵庫県", "奈良県", "滋賀県", "和歌山県", "三重県"]], [/中部|東海/, ["愛知県", "岐阜県", "静岡県", "三重県", "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県"]], [/中国地方/, ["広島県", "岡山県", "山口県", "鳥取県", "島根県"]], [/四国/, ["香川県", "徳島県", "愛媛県", "高知県"]], [/九州/, ["福岡県", "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県"]], [/東北/, ["青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県"]],
];
// 「まで」が「今・現在・今日・これ」の後ろではない所にあるか（前は後読み (?<!今|現在|今日|これ)まで。古い iPhone の Safari で
// 読み込めないため、同じことを文字で確かめる。2026-12-03）
const MADE_NOT_AFTER = ["今", "現在", "今日", "これ"];
export function hasMadeNotAfterNow(raw) {
  for (let index = raw.indexOf("まで"); index >= 0; index = raw.indexOf("まで", index + 1)) {
    const before = raw.slice(0, index);
    if (!MADE_NOT_AFTER.some((word) => before.endsWith(word))) return true;
  }
  return false;
}
const PREFECTURES = [...new Set(MEMBERS.map((member) => member.birthplace).filter(Boolean))];
const COLOR_NAMES = [...new Set(MEMBERS.map((member) => member.memberColor?.name).filter(Boolean))].sort((a, b) => b.length - a.length);
// 【R16】ペンライトの色（メンバーカラーとは別の登録。2色のメンバーもいる）
const PENLIGHT_COLOR_NAMES = [...new Set(MEMBERS.flatMap((member) => (member.penlightColors ?? []).map((color) => color.name)))].sort((a, b) => b.length - a.length);

// 期間（年・年月・以降・以前）。相対の言葉は今日（日本時間）から
function extractPeriod(raw, today) {
  const year = Number(today.slice(0, 4));
  const relYear = /一昨年|おととし/.test(raw) ? year - 2 : /今年|ことし/.test(raw) ? year : /去年|昨年/.test(raw) ? year - 1 : /来年/.test(raw) ? year + 1 : null;
  const ym = /(20\d{2})年\s*(\d{1,2})月/.exec(raw);
  const y = ym ? Number(ym[1]) : Number(/(20\d{2})年(?!生まれ|に生まれ)/.exec(raw)?.[1] ?? relYear ?? NaN);
  const monthOnly = !ym ? /(?:^|\D)(\d{1,2})月(?!\d*日)/.exec(raw) : null; // グループ [1] だけを使う（古い iPhone のため後読みを使わない）
  if (!Number.isFinite(y) && !monthOnly) return null;
  // 【R15】年の無い「11月」：今年。もう過ぎた月で、過去の言い方（「出た」「あった」）が無ければ来年
  if (!Number.isFinite(y) && monthOnly) {
    const month = Number(monthOnly[1]);
    if (month < 1 || month > 12) return null;
    const past = /あった|した|出た|出てた|やった|行った|見た|歌った|でした|だった|行われた/.test(raw);
    const guessYear = !past && month < Number(today.slice(5, 7)) ? year + 1 : year;
    const m = String(month).padStart(2, "0");
    // otherYear：年を推し量ったので、もう一方の年（今年／来年）。登録の文を照らすときは両方を見る
    const otherYear = guessYear === year ? year + 1 : year;
    return { from: `${guessYear}-${m}-01`, to: `${guessYear}-${m}-31`, label: `${guessYear}年${month}月`, otherRange: { from: `${otherYear}-${m}-01`, to: `${otherYear}-${m}-31` } };
  }
  let from;
  let to;
  let label;
  if (ym) {
    const m = String(Number(ym[2])).padStart(2, "0");
    from = `${ym[1]}-${m}-01`;
    to = `${ym[1]}-${m}-31`;
    label = `${ym[1]}年${Number(ym[2])}月`;
  } else if (Number.isFinite(y) && monthOnly) {
    const m = String(Number(monthOnly[1])).padStart(2, "0");
    from = `${y}-${m}-01`;
    to = `${y}-${m}-31`;
    label = `${y}年${Number(monthOnly[1])}月`;
  } else if (Number.isFinite(y)) {
    from = `${y}-01-01`;
    to = `${y}-12-31`;
    label = `${y}年`;
  } else return null;
  // 【R16】「2025年から2026年」：その2年の間
  const yearRange = /(20\d{2})年(から|〜|~|－|-)(20\d{2})年/.exec(raw);
  if (yearRange) return { from: `${yearRange[1]}-01-01`, to: `${yearRange[3]}-12-31`, label: `${yearRange[1]}年〜${yearRange[3]}年` };
  // 【R16】「2026年4月から今まで」「4月から」：その月から（「今まで」は今日まで）。「今まで」の「まで」を「〜まで」と読まない
  const sinceMatch = /(年|月)(から|以降|から後|より後|以後)/.exec(raw);
  const untilNow = /今まで|現在まで|今日まで|これまで|現時点/.test(raw);
  if (sinceMatch || /以降|から後|より後|以後/.test(raw)) {
    to = untilNow ? today : "9999-12-31";
    label = `${label}${untilNow ? "から今日まで" : "以降"}`;
  } else if (/以前|より前/.test(raw) || hasMadeNotAfterNow(raw)) {
    from = "0000-01-01";
    label = `${label}まで`;
  }
  return { from, to, label };
}

export const BIRTHPLACE_NOTE = "「生まれ」は、公式プロフィールの「出身地」で調べました（生まれた場所として登録されているわけではありません）。";

// 【R24】出演・活動の記録（始球式・大使・CM など）で人を集める関数（qaEngine.js がつなぐ。記録の文字を探す）
let recordMemberLookup = null;
export function setMemberRecordLookup(fn) {
  recordMemberLookup = typeof fn === "function" ? fn : null;
}
// 【R24】条件の言葉のすぐ後ろが否定（以外・じゃない・ではない・を除く・を抜く）か。「O型の人を除くと」「いて座じゃなくて」
const NEGATION_AFTER = /^(の人|の子|のメンバー|の方|生まれ|出身|の)?(さん)?(は|を|も)?[、,\s]*(以外|じゃな|ではな|でな|じゃ無|では無|除|抜|外し|外す|外した)/;
function negatedAfter(raw, pattern) {
  const m = new RegExp(pattern.source, pattern.flags.replace("g", "")).exec(raw);
  return m ? NEGATION_AFTER.test(raw.slice(m.index + m[0].length)) : false;
}
// 記録の言葉（「始球式をしたことがある」「観光大使を務めている」「CM に出た」）。記録の文字にその言葉がある人
const RECORD_ASK = /([一-龠ァ-ヶーA-Za-z0-9]{2,12}?)(を|が|に|の)?(したことが?ある|やったことが?ある|務めたことが?ある|経験が?ある|経験した|したことのある|やったことのある|務めた|務めている|務めてる|をした|をやった|に選ばれた|に選ばれている|経験者)(の)?(メンバー|人|子)/;

// ---- メンバーの属性の条件 ----
function extractMemberFilters(raw, today = null) {
  const filters = [];
  // 【R16】ペンライトの色を聞いているときは、メンバーカラーではなくペンライトの色で探す（「ペンライトの色に青が入ってる」）
  const penlight = /ペンライト|ペンラ/.test(raw) ? PENLIGHT_COLOR_NAMES.find((name) => raw.includes(name)) ?? null : null;
  // 【R18】「ペンライトの色が白と紫」：書かれた色が全部入っている人（長い色の名前に含まれる短い色の名前は数えない）
  const penlightAll = /ペンライト|ペンラ/.test(raw) ? PENLIGHT_COLOR_NAMES.filter((name) => raw.includes(name) && !PENLIGHT_COLOR_NAMES.some((other) => other !== name && other.includes(name) && raw.includes(other))) : [];
  if (penlightAll.length >= 2) filters.push({ key: "penlight", label: `ペンライトの色に${penlightAll.join("と")}`, test: (m) => penlightAll.every((name) => (m.penlightColors ?? []).some((color) => color.name === name)), value: (m) => `ペンライト ${(m.penlightColors ?? []).map((color) => color.name).join("×")}` });
  else if (penlight) filters.push({ key: "penlight", label: `ペンライトの色に${penlight}`, test: (m) => (m.penlightColors ?? []).some((color) => color.name === penlight), value: (m) => `ペンライト ${(m.penlightColors ?? []).map((color) => color.name).join("×")}` });
  const color = /ペンライト|ペンラ/.test(raw) ? null : COLOR_NAMES.find((name) => raw.includes(name)) ?? null;
  if (color && /カラー|メンカラ|色|担当/.test(raw)) filters.push({ key: "color", label: `メンバーカラーが${color}`, test: (m) => m.memberColor?.name === color, value: (m) => m.memberColor?.name, extra: COLOR_NAMES.filter((name) => name !== color && name.includes(color)) });
  const zodiacEntry = ZODIAC_WORDS.find(([, pattern]) => pattern.test(raw));
  const zodiac = zodiacEntry?.[0];
  // 【R24】「いて座以外」「いて座じゃなくて」：星座の否定
  if (zodiac && negatedAfter(raw, zodiacEntry[1])) filters.push({ key: "zodiacNot", op: "ne", label: `${zodiac}以外`, test: (m) => Boolean(m.zodiacSign) && m.zodiacSign !== zodiac, value: (m) => m.zodiacSign });
  else if (zodiac) filters.push({ key: "zodiac", label: zodiac, test: (m) => m.zodiacSign === zodiac, value: (m) => m.zodiacSign });
  const blood = /(AB|[ABO])型/.exec(raw.replace(/Ａ/g, "A").replace(/Ｂ/g, "B").replace(/Ｏ/g, "O"))?.[1];
  if (blood) filters.push({ key: "bloodType", label: `${blood}型`, test: (m) => m.bloodType === `${blood}型`, value: (m) => m.bloodType });
  // 出身（「東京生まれ」「地元が広島」「名古屋の方の出身」）
  const placeAsked = /出身|生まれ|地元|育ち/.test(raw) && !/(19|20)\d{2}年生まれ|何年生まれ|いつ生まれ|生まれた日|早く生まれ|遅く生まれ/.test(raw);
  if (placeAsked) {
    const mapped = PLACE_WORDS.find(([pattern]) => pattern.test(raw))?.[1];
    const direct = PREFECTURES.filter((pref) => raw.includes(pref) || raw.includes(pref.replace(/[都府県]$/, "")));
    const places = mapped ?? (direct.length ? direct : null);
    const placePattern = places ? new RegExp(`(${places.map((place) => place.replace(/[都府県]$/, "")).join("|")})[都府県]?(出身)?`) : null;
    const placeNot = places && (new RegExp(`${placePattern.source}(以外|じゃない|ではない)`).test(raw) || negatedAfter(raw, placePattern));
    if (places && placeNot) filters.push({ key: "birthplaceNot", op: "ne", label: `${places.join("・")}出身以外`, test: (m) => Boolean(m.birthplace) && !places.includes(m.birthplace), value: (m) => m.birthplace });
    else if (places) filters.push({ key: "birthplace", label: `${places.length > 3 ? /北関東/.test(raw) ? "北関東" : places.join("・") : places.join("・")}出身`, test: (m) => places.includes(m.birthplace), value: (m) => m.birthplace });
  }
  // 【R17】生まれた日の比較（「1998年より前に生まれた」「2000年以降生まれ」「1999年4月以前に生まれた」）：日付を比べる（文字では比べない）
  const birthCompare = /((?:19|20)\d{2})年(?:\s*(\d{1,2})月)?(?:\s*(\d{1,2})日)?\s*(?:生まれ)?\s*(より前|以前|まで|より後|以降|から|より(?:も)?あと)(?:に|の)?\s*(?:生まれ|誕生|の人|のメンバー)/.exec(raw);
  if (birthCompare) {
    const [, y, mo, d, opWord] = birthCompare;
    const pad = (n) => String(n).padStart(2, "0");
    const start = `${y}-${mo ? pad(mo) : "01"}-${d ? pad(d) : "01"}`;
    const end = d ? start : mo ? `${y}-${pad(mo)}-${pad(new Date(Date.UTC(Number(y), Number(mo), 0)).getUTCDate())}` : `${y}-12-31`;
    const op = /より前/.test(opWord) ? "lt" : /以前|まで/.test(opWord) ? "le" : /以降|から/.test(opWord) ? "ge" : "gt";
    const test = { lt: (b) => b < start, le: (b) => b <= end, ge: (b) => b >= start, gt: (b) => b > end }[op];
    const what = `${y}年${mo ? `${Number(mo)}月` : ""}${d ? `${Number(d)}日` : ""}`;
    filters.push({ key: "birthCompare", op, label: `${what}${opWord}に生まれた`, test: (m) => Boolean(m.birthday) && test(m.birthday), value: (m) => (m.birthday ? `${fmt(m.birthday)}生まれ` : null) });
  }
  const birthYear = birthCompare ? null : /((?:19|20)\d{2})年生まれ/.exec(raw)?.[1];
  if (birthYear) filters.push({ key: "birthYear", label: `${birthYear}年生まれ`, test: (m) => String(m.birthday ?? "").startsWith(birthYear), value: (m) => (m.birthday ? fmt(m.birthday) : null) });
  // 【R17】生まれた月（「3月生まれ」）
  // 【R18】「誕生日が1月から6月の人」：月の範囲
  // 【R24】「1月から3月生まれ」「1〜3月生まれ」（月の範囲が前に来る形）も
  const monthRange = !birthCompare && !birthYear ? /(誕生日|生まれ)(が|は|の月が)?(\d{1,2})月(から|〜|~|－|-)(\d{1,2})月/.exec(raw) ?? /()()(\d{1,2})月?(から|〜|~|－|-)(\d{1,2})月(に)?(生まれ|が誕生日|誕生日)/.exec(raw) : null;
  if (monthRange) {
    const from = Number(monthRange[3]);
    const to = Number(monthRange[5]);
    if (from >= 1 && to <= 12 && from <= to) filters.push({ key: "birthMonth", label: `${from}月から${to}月生まれ`, test: (m) => { const month = Number(String(m.birthday ?? "").slice(5, 7)); return month >= from && month <= to; }, value: (m) => (m.birthday ? fmt(m.birthday) : null) });
  }
  // 【R18】「1月か2月生まれ」「1月と2月生まれ」：どちらかの月
  const birthMonths = !birthCompare && !birthYear ? /(?:^|[^\d年])(\d{1,2})月(?:か|と|・|、|または|や)(\d{1,2})月生まれ/.exec(raw) : null;
  if (birthMonths) {
    const months = [Number(birthMonths[1]), Number(birthMonths[2])].filter((n) => n >= 1 && n <= 12);
    if (months.length === 2) filters.push({ key: "birthMonth", label: `${months[0]}月か${months[1]}月生まれ`, test: (m) => months.includes(Number(String(m.birthday ?? "").slice(5, 7))), value: (m) => (m.birthday ? fmt(m.birthday) : null) });
  }
  const birthMonth = !birthCompare && !birthYear && !birthMonths && !monthRange ? /(?:^|[^\d年])(\d{1,2})月生まれ/.exec(raw)?.[1] : null;
  // 【R18】ソロ曲を持っている人（歌唱メンバーが1人の曲の登録）
  if (/ソロ曲(を|が)?(持って|もって|ある|出して|歌って)/.test(raw)) filters.push({ key: "hasSolo", label: "ソロ曲を持っている", test: (m) => SONGS.some((song) => (song.members ?? []).length === 1 && song.members[0] === m.name), value: (m) => SONGS.filter((song) => (song.members ?? []).length === 1 && song.members[0] === m.name).map((song) => `「${song.title}」`).join("・") || null });
  if (birthMonth && Number(birthMonth) >= 1 && Number(birthMonth) <= 12) filters.push({ key: "birthMonth", label: `${Number(birthMonth)}月生まれ`, test: (m) => Number(String(m.birthday ?? "").slice(5, 7)) === Number(birthMonth), value: (m) => (m.birthday ? fmt(m.birthday) : null) });
  // 【R17】年齢の比較（「25歳以上」「20代」）：今日の年齢で比べる
  const ageCompare = /(\d{1,2})歳(以上|以下|未満|より上|より下|超え|より若い)/.exec(raw);
  if (ageCompare && today) {
    const limit = Number(ageCompare[1]);
    const op = { 以上: "ge", 以下: "le", 未満: "lt", より下: "lt", より若い: "lt", より上: "gt", 超え: "gt" }[ageCompare[2]];
    const test = { ge: (a) => a >= limit, le: (a) => a <= limit, lt: (a) => a < limit, gt: (a) => a > limit }[op];
    filters.push({ key: "ageCompare", op, label: `今${limit}歳${ageCompare[2]}`, test: (m) => Number.isInteger(computeAge(m.birthday, today)) && test(computeAge(m.birthday, today)), value: (m) => (Number.isInteger(computeAge(m.birthday, today)) ? `${computeAge(m.birthday, today)}歳` : null) });
  }
  // 【R24】年代（「20代」「十代」）：今日の年齢で比べる
  const decadeMatch = /(?:^|[^\d])([1-4])0代|(十|二十|三十|四十)代/.exec(raw);
  if (decadeMatch && today) {
    const decade = decadeMatch[1] ? Number(decadeMatch[1]) * 10 : { 十: 10, 二十: 20, 三十: 30, 四十: 40 }[decadeMatch[2]];
    const ageOf = (m) => computeAge(m.birthday, today);
    filters.push({ key: "ageRange", label: `今${decade}代`, test: (m) => Number.isInteger(ageOf(m)) && ageOf(m) >= decade && ageOf(m) < decade + 10, value: (m) => (Number.isInteger(ageOf(m)) ? `${ageOf(m)}歳` : null) });
  }
  // 【R24】出演・活動の記録（「始球式をしたことがある」）：記録の文字にその言葉がある人
  const recordAsk = recordMemberLookup ? RECORD_ASK.exec(raw) : null;
  if (recordAsk) {
    const term = recordAsk[1].replace(/^(今まで|これまで|過去に|一度でも|今|現在)/, "");
    // 曲の役割（センター・ソロ）・グループの出来事（卒業・加入）は記録の言葉ではない
    const notRecord = /^(センター|Wセンター|ダブルセンター|リーダー|副リーダー|ソロ|ソロ曲|MV|作詞|振付|振り付け|歌唱|卒業|加入|メンバー)$/.test(term);
    const ids = term.length >= 2 && !notRecord ? recordMemberLookup(term) : null;
    if (ids?.length) filters.push({ key: "record", label: `${term}の記録がある`, test: (m) => ids.includes(m.id), value: () => `${term}の記録あり` });
  }
  // 【R17】血液型・出身の「以外」「じゃない」（否定）
  // 【R24】「O型の人を除く」も否定として読む
  const bloodNormalized = raw.replace(/Ａ/g, "A").replace(/Ｂ/g, "B").replace(/Ｏ/g, "O");
  const notBlood = /(AB|[ABO])型(以外|じゃない|ではない)/.exec(bloodNormalized) ?? (negatedAfter(bloodNormalized, /(AB|[ABO])型/) ? /(AB|[ABO])型/.exec(bloodNormalized) : null);
  if (notBlood) {
    const index = filters.findIndex((filter) => filter.key === "bloodType");
    if (index >= 0) filters.splice(index, 1);
    filters.push({ key: "bloodTypeNot", op: "ne", label: `${notBlood[1]}型以外`, test: (m) => Boolean(m.bloodType) && m.bloodType !== `${notBlood[1]}型`, value: (m) => m.bloodType });
  }
  // 【R17】卒業したメンバー（「卒業したメンバーで〜」「元メンバーの中で」）
  if (/卒業した(メンバー|人|子)|卒業生|元メンバー|卒業メンバー/.test(raw) && !/(卒業した(メンバー|人|子)|卒業生|元メンバー|卒業メンバー)(も|を)?(含め|含む|含み|含んで|入れ|込み|込みで)/.test(raw)) filters.push({ key: "graduated", label: "卒業したメンバー", test: (m) => m.status === MEMBER_STATUS.GRADUATED, value: () => null });
  // 【R17】「ちょうど158cm」「158cmの人」：同じ身長
  const heightExact = /(ちょうど|丁度)\s*(\d{3}(?:\.\d)?)\s*(cm|センチ)|(?:身長(が|は)?)\s*(\d{3}(?:\.\d)?)\s*(cm|センチ)\s*(の|ちょうど)/.exec(raw);
  if (heightExact) {
    const exact = Number(heightExact[2] ?? heightExact[5]);
    filters.push({ key: "heightExact", op: /ちょうど|丁度/.test(heightExact[0]) ? "eq" : undefined, label: `身長${exact}cm`, test: (m) => m.heightCm === exact, value: (m) => (Number.isFinite(m.heightCm) ? `${m.heightCm}cm` : null) });
  }
  const height = heightExact ? null : /(\d{3}(?:\.\d)?)\s*(?:cm|センチ)?\s*(以上|以下|より高い|より低い|未満|超え)/.exec(raw);
  if (height) {
    const limit = Number(height[1]);
    const op = height[2];
    const test = op === "以上" ? (v) => v >= limit : op === "以下" ? (v) => v <= limit : op === "未満" || op === "より低い" ? (v) => v < limit : (v) => v > limit;
    filters.push({ key: "height", op, label: `身長${limit}cm${op}`, test: (m) => Number.isFinite(m.heightCm) && test(m.heightCm), value: (m) => (Number.isFinite(m.heightCm) ? `${m.heightCm}cm` : null) });
  }
  // 【R24】年代だけ・記録だけの質問（「20代のメンバーは何人？」「MC を務めているメンバー」）は、今までの答え方（ageRange・番組・記録）に任せる。
  // ほかの条件（血液型・身長・出身など）と組み合わせたときだけ使う
  if (filters.length && filters.every((filter) => ["ageRange", "record"].includes(filter.key))) return [];
  return filters;
}

// 「一番ちびっこ」「一番早く生まれた」：並べて先頭
function extractMemberRank(raw) {
  if (!/一番|いちばん|最も|もっとも/.test(raw)) return null;
  // 【R16】「一番高い人と低い人の差」「東京ドーム初日の時点で一番年上」は、並べるだけの答えにしない（日付と数の計算で答える）
  if ((/高/.test(raw) && /低|小さ/.test(raw) && /違|差/.test(raw)) || /時点|の日に|当日|になる/.test(raw)) return null;
  // ほかのもの（CM・ライブ・曲・番組）の出演者の中で、は、その出演者の中で比べる答え方に任せる
  if (/CM|コマーシャル|ライブ|公演|番組/i.test(raw)) return null;
  if (/ちびっこ|小さい|低い|小柄|ちっちゃ/.test(raw)) return { label: "一番背が低い", value: (m) => m.heightCm, dir: 1, show: (m) => `${m.heightCm}cm` };
  if (/背が高|大きい|長身|高身長/.test(raw)) return { label: "一番背が高い", value: (m) => m.heightCm, dir: -1, show: (m) => `${m.heightCm}cm` };
  if (/早く生まれ|年上|お姉さん|年長/.test(raw)) return { label: "一番早く生まれた（最年長）", value: (m) => Date.parse(m.birthday), dir: 1, show: (m) => fmt(m.birthday) };
  if (/遅く生まれ|年下|若い|末っ子/.test(raw)) return { label: "一番遅く生まれた（最年少）", value: (m) => Date.parse(m.birthday), dir: -1, show: (m) => fmt(m.birthday) };
  return null;
}

// 質問がさらに聞いている項目（「1998年生まれのメンバーってどこ出身？」の「どこ出身」）
const ASKED_ATTRIBUTES = [
  { pattern: /どこ出身|出身(は|地)|どこの出身/, label: "出身", value: (m) => m.birthplace },
  { pattern: /何型|血液型/, label: "血液型", value: (m) => m.bloodType },
  { pattern: /何色|カラーは/, label: "メンバーカラー", value: (m) => m.memberColor?.name },
  { pattern: /誕生日|いつ生まれ/, label: "誕生日", value: (m) => (m.birthday ? fmt(m.birthday) : null) },
  { pattern: /身長|何センチ/, label: "身長", value: (m) => (Number.isFinite(m.heightCm) ? `${m.heightCm}cm` : null) },
  { pattern: /星座/, label: "星座", value: (m) => m.zodiacSign },
];

// 【R17】比較の言葉（より前・以降・以上・未満・以外 など）の数。メンバーの条件で使った比較の数より多ければ、使っていない条件がある
const COMPARISON_WORDS = /より前|以前|以降|より後|より(?:も)?あと|以上|以下|未満|超え|より上|より下|より若い|より高い|より低い|以外|じゃない|ではない|ちょうど/g;
export function unusedMemberComparisons(raw, filters) {
  const asked = (String(raw ?? "").normalize("NFKC").match(COMPARISON_WORDS) ?? []).length;
  const used = filters.filter((filter) => filter.op).length;
  return asked > used ? asked - used : 0;
}

const PROFILE_FILTER_KEYS = new Set(["ageCompare", "ageRange", "birthCompare", "birthMonth", "birthYear", "birthplace", "birthplaceNot", "bloodType", "bloodTypeNot", "height", "heightExact", "zodiac", "zodiacNot"]);
function answerMemberFilter(raw, filters, today) {
  // 【R17】比較の条件を1つでも使えていなければ、一部の条件だけの答えを出さない
  if (unusedMemberComparisons(raw, filters)) {
    return notFound("memberFilter", `この質問の比べる条件（以前・以降・以上・未満・以外など）の一部を読み取れなかったため、答えを確定しません。`, { reason: "partialCondition", details: [`読み取った条件：${filters.map((filter) => filter.label).join("・") || "なし"}`, "条件を1つずつ聞くと答えられることがあります。"], evidence: [PROFILE_EVIDENCE] });
  }

  // 「今の」「現役」と書かれていれば今のメンバーだけ。書かれていなければ、元メンバーも（元メンバーと書いて）出す
  // 【v448 age】ただし、プロフィールの項目（血液型・出身地・星座・身長・年齢・誕生日）だけの条件は、数値の並べかえ（js/qaMemberMetric.js）と同じく
  //   ふつうは今のメンバー。「卒業メンバーも含めて」「歴代」「元メンバー」と言われたときだけ卒業メンバーも入れる
  //   （卒業メンバー2人の公開プロフィールを 12/14 に登録したため。前は卒業メンバーにこの項目が無く、結果に出ていなかった）
  const profileOnly = filters.length > 0 && filters.every((filter) => PROFILE_FILTER_KEYS.has(filter.key));
  const activeOnly = /今の|現役|今いる|いまの/.test(raw) || (profileOnly && !/卒業|元メンバー|歴代|OB/.test(raw));
  const pool = MEMBERS.filter((m) => !activeOnly || m.status === MEMBER_STATUS.ACTIVE);
  const list = pool.filter((m) => filters.every((filter) => filter.test(m)));
  const condition = filters.map((filter) => filter.label).join("・");
  const asked = ASKED_ATTRIBUTES.filter((entry) => entry.pattern.test(raw) && !filters.some((filter) => filter.label.includes(entry.label)));
  if (!list.length) {
    const extra = filters.flatMap((filter) => filter.extra ?? []);
    return notFound("memberFilter", `${activeOnly ? "今の" : ""}メンバーで「${condition}」に当てはまる人は、登録されている情報ではいません。`, {
      details: [extra.length ? `参考：似た色のメンバーカラー（${extra.join("・")}）は別の色として登録されています。` : null, "公式プロフィールに登録されている項目だけで調べています。"].filter(Boolean),
      evidence: [PROFILE_EVIDENCE],
    });
  }
  return answer("memberFilter", `${activeOnly ? "今の" : ""}メンバーで「${condition}」に当てはまるのは、${list.length}人：${list.map((m) => `${m.name}${m.status === MEMBER_STATUS.GRADUATED ? "（元メンバー）" : ""}`).join("・")}です。`, {
    details: [
      ...list.map((m) => `${m.name}：${[...filters.map((filter) => filter.value(m)), ...asked.map((entry) => `${entry.label} ${entry.value(m) ?? "登録なし"}`)].filter(Boolean).join("・")}`),
      // 【R15】「生まれ」と聞かれても、公式プロフィールにあるのは「出身地」だけ（生まれた場所とは限らない）
      filters.some((filter) => filter.key === "birthplace") && /生まれ/.test(raw) ? BIRTHPLACE_NOTE : null,
    ].filter(Boolean),
    evidence: [PROFILE_EVIDENCE],
    links: list.slice(0, 4).map(memberLink),
    resultSet: makeResultSet("member", `「${condition}」のメンバー`, memberItems(list), "given"),
    checks: filters.map((filter) => `条件：${filter.label}`),
    // 【R17】否定（以外）を条件として使ったときは、点検に「扱った」と伝える
    handled: [filters.some((filter) => filter.key === "penlight") ? "penlight" : null, filters.some((filter) => filter.op === "ne") ? "negation" : null, filters.some((filter) => filter.key === "ageRange") ? "ageRange" : null].filter(Boolean),
  });
}

function answerMemberRank(rank, filters) {
  const pool = MEMBERS.filter((m) => m.status === MEMBER_STATUS.ACTIVE && Number.isFinite(rank.value(m)) && filters.every((filter) => filter.test(m)));
  if (!pool.length) return null;
  const sorted = pool.slice().sort((a, b) => (rank.value(a) - rank.value(b)) * rank.dir);
  const top = sorted.filter((m) => rank.value(m) === rank.value(sorted[0]));
  return answer("memberRank", `今のメンバーで${rank.label}のは、${top.map((m) => m.name).join("・")}（${rank.show(top[0])}）です。`, {
    // 1人に決まれば「その人の〜」で続けて聞けるように
    answerMemberId: top.length === 1 ? top[0].id : null,
    details: sorted[top.length] ? [`次は${sorted[top.length].name}（${rank.show(sorted[top.length])}）です。`] : [],
    evidence: [PROFILE_EVIDENCE],
    links: top.map(memberLink),
  });
}

// 【R17】前の答えのメンバーの一覧を、構造の条件（血液型・出身・身長・生まれ・年齢・以外）と並べ方（一番年上など）で絞る（文字の検索ではない）
// 戻り値：null（条件が無い）／{ list, filters, rank, label }
export function filterMembersByQuestion(ids, raw, today) {
  // 【R24】一覧の中の「最年少」「最年長」は、一番年下・一番年上（一覧の外の質問「最年長と最年少の差」は今までの答え方）
  const text = String(raw ?? "").normalize("NFKC").replace(/最年少/g, "一番年下").replace(/最年長/g, "一番年上");
  const filters = extractMemberFilters(text, today);
  const rank = extractMemberRank(text.replace(/その中で|そのうち|この中で/g, ""));
  const rankOnly = !rank && /一番|いちばん|最も/.test(text) ? null : rank;
  if (!filters.length && !rankOnly) return null;
  if (unusedMemberComparisons(text, filters)) return { list: [], filters, rank: rankOnly, label: "読み取れない比べる条件", partial: true };
  let list = ids.map((id) => MEMBER_BY_ID.get(id)).filter(Boolean).filter((m) => filters.every((filter) => filter.test(m)));
  if (rankOnly) {
    const known = list.filter((m) => Number.isFinite(rankOnly.value(m))).sort((a, b) => (rankOnly.value(a) - rankOnly.value(b)) * rankOnly.dir);
    list = known.filter((m) => rankOnly.value(m) === rankOnly.value(known[0]));
  }
  const label = [...filters.map((filter) => filter.label), rankOnly ? rankOnly.label : null].filter(Boolean).join("・");
  return { list, filters, rank: rankOnly, label, show: (m) => [...filters.map((filter) => filter.value(m)), rankOnly ? rankOnly.show(m) : null].filter(Boolean).join("・") };
}

// ---- 曲：センター × 期間 × 表題曲 × 2人だけ ----
function answerSongFilter(memberIds, period, raw) {
  const names = memberIds.map(nameOf);
  const exact = /2人で|ふたりで|二人で|2人だけ|ふたりだけ|ペアで|コンビで|Wセンター|ダブルセンター/.test(raw) && memberIds.length >= 2;
  // 【R18】「配信限定シングル」：配信だけで出た作品の曲（CD シングルの表題曲ではない）
  const digitalOnly = /配信限定|配信シングル|デジタルシングル/.test(raw);
  const titleOnly = !digitalOnly && (/表題曲|シングル曲|シングルの表題|タイトル曲/.test(raw) || (/シングル/.test(raw) && !/カップリング/.test(raw)));
  // 【R16】「髙松瞳以外がセンター」：その人がセンターに入っていない曲（センターの登録がある曲だけ）
  // 【R26】否定の言葉が、その人の名前・センターのすぐあとにあるときだけ（「ラストノート以外」のように、ほかの言葉の否定は人の否定にしない）
  const negationAt = /以外|じゃない|ではない|を除/.exec(raw);
  const beforeNegation = negationAt ? normalizeTerm(raw.slice(Math.max(0, negationAt.index - 10), negationAt.index)) : "";
  // 否定の言葉のすぐ前が、その人の名前（の終わり）か「センター」のときだけ（「センターの表題曲以外」は人の否定ではない）
  const nameKey = normalizeTerm(names[0] ?? "");
  const excluded = Boolean(negationAt) && names.length === 1 && (/せんたー(が|は)?$/.test(beforeNegation) || beforeNegation.endsWith(nameKey) || (nameKey.length >= 2 && beforeNegation.endsWith(nameKey.slice(-2))) || (/[一-龯]/.test(nameKey.slice(-1)) && beforeNegation.endsWith(nameKey.slice(-1))) || /(さん|ちゃん)$/.test(beforeNegation));
  let list = excluded
    ? SONGS.filter((song) => (song.center ?? []).length && !song.center.includes(names[0]) && song.category !== CATEGORY.SPECIAL)
    : SONGS.filter((song) => names.every((name) => (song.center ?? []).includes(name)));
  if (exact) list = list.filter((song) => song.center.length === names.length);
  // 【v449 center2】見出しは「シングルの表題曲」なので、アルバムのリード曲（桜の咲く音がした）は入れない（本人の数え方：リード曲は別の区分。
  //   個人ページ・歴代センター・質問AIのセンターの答えの「表題曲」と同じ数になる）
  if (titleOnly) list = list.filter((song) => song.category === CATEGORY.TITLE_TRACK && describeCenterSongKind(song).kind !== "albumLead");
  if (digitalOnly) list = list.filter((song) => String(song.workId ?? "").startsWith("digital-"));
  if (period) list = list.filter((song) => song.releaseDate >= period.from && song.releaseDate <= period.to);
  list.sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)));
  const conditions = [excluded ? `${names[0]}以外がセンター（${names[0]}がセンターに入っていない）` : `${names.join("と")}${exact ? "の2人" : ""}がセンター`, titleOnly ? "シングルの表題曲" : null, digitalOnly ? "配信限定シングル" : null, period ? period.label : null].filter(Boolean).join("・");
  if (!list.length) return notFound("songFilter", `「${conditions}」に当てはまる曲は、アプリに登録されていません。`, { details: ["センターは、アプリの楽曲データ（公式の情報から登録）で調べています。"] });
  return answer("songFilter", `「${conditions}」に当てはまる曲は、登録上${list.length}曲です${list.length <= 5 ? `：${list.map((song) => `「${song.title}」`).join("・")}` : ""}。`, {
    handled: [excluded ? "negation" : null, exact ? "pairCenter" : null].filter(Boolean),
    resultSet: makeResultSet("song", conditions, songItems(list), "asc"),
    checks: conditions.split("・").map((entry) => `条件：${entry}`),
    details: list.map((song) => `${fmt(song.releaseDate)}：「${song.title}」（${song.single}・センター ${song.center.join("・")}）`),
    evidence: [{ label: "楽曲データ（作品・発売日・センター）", checkedAt: null, urls: [] }],
  });
}

// 【R16】歌唱メンバーの登録（ユニット曲の members）で、その人たちが歌う曲。「2人の」「だけ」なら、ちょうどその人たちの曲
function answerUnitSongs(memberIds, raw, period = null) {
  const names = memberIds.map(nameOf);
  // 何人の曲か：ソロ＝1人・2人組＝2人。名前が2人以上で「2人の」「だけ」なら、ちょうどその人たち
  const size = /ソロ/.test(raw) ? 1 : /2人組|二人組|ふたり組|2人の|ふたりの|二人の|2人で|ふたりで|二人で|2人きり|ふたりきり|二人きり/.test(raw) ? 2 : /3人組|三人組/.test(raw) ? 3 : null;
  const exact = names.length >= 2 && (size === names.length || /だけ|きり|のみで/.test(raw));
  // 【v450 decide・本人の判断】「ユニット曲」「参加ユニット」と聞かれたら、ソロ曲（1人の曲）は含めない（個人ページの「参加ユニット曲数」と同じ数）。
  // 「〇〇が歌う曲」のようにユニットと言っていないときは、今までどおりソロ曲も含める
  const unitOnly = size !== 1 && /ユニット/.test(raw);
  const matched = SONGS.filter((song) => (song.members ?? []).length && names.every((name) => song.members.includes(name)) && (!size || song.members.length === size) && (!exact || song.members.length === names.length) && (!period || (song.releaseDate >= period.from && song.releaseDate <= period.to))).sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
  const list = unitOnly ? matched.filter((song) => song.members.length >= 2) : matched;
  const soloLeftOut = unitOnly ? matched.filter((song) => song.members.length === 1) : [];
  const who = `${period ? `${period.label}の` : ""}${names.join("と")}${exact ? `の${names.length}人` : ""}${size && !exact && size > 1 ? `が入った${size}人組` : ""}`;
  if (!list.length && soloLeftOut.length) return notFound("unitSongs", `${who}の参加ユニット曲（2人以上で歌う曲）は、アプリに登録されていません。ソロ曲は${soloLeftOut.map((song) => `「${song.title}」`).join("・")}です。`, { reason: "noData", details: ["ユニット曲の歌唱メンバーの登録で調べています。ソロ曲はユニット曲に数えません。"] });
  if (!list.length) return notFound("unitSongs", `${who}が歌う曲（歌唱メンバーの登録）は、アプリに登録されていません。`, { reason: "noData", details: ["ユニット曲の歌唱メンバーの登録で調べています。"] });
  // 【v449 center2】「ユニット数」と聞かれても、数えているのはユニットの数ではなく曲の数（個人ページの「参加ユニット曲数」と同じ）
  const unitCountNote = /ユニット(の)?数/.test(raw) && !/ユニット曲(の)?数/.test(raw) ? "ユニットの数ではなく、参加ユニット曲の数（ソロ曲は含めない。個人ページの「参加ユニット曲数」と同じ）で答えています。" : null;
  const soloNote = soloLeftOut.length ? `ソロ曲の${soloLeftOut.map((song) => `「${song.title}」`).join("・")}は、ユニット曲に数えていません（個人ページでは「ソロ曲数」に別に数えます）。` : null;
  return answer("unitSongs", `${who}${size === 1 ? "のソロ曲（歌唱メンバーが1人の曲）" : unitOnly ? "の参加ユニット曲" : "が歌う曲"}は、登録上${list.length}曲です：${list.map((song) => `「${song.title}」`).join("・")}。${soloNote ? soloNote.replace(/（個人ページでは.*）/, "") : ""}`, {
    details: [...(unitCountNote ? [unitCountNote] : []), ...(soloNote ? [soloNote] : []), ...list.map((song) => `${fmt(song.releaseDate)}：「${song.title}」（${song.single}・歌唱 ${song.members.join("・")}）`)],
    answerSongId: list.length === 1 ? list[0].id : null,
    resultSet: makeResultSet("song", `${who}の曲`, songItems(list), "asc"),
    coversAllMembers: true,
    evidence: [{ label: "楽曲データ（ユニット曲の歌唱メンバー）", checkedAt: null, urls: [] }],
  });
}

// 期間の曲で、センターが登録されているもの（「全員」の曲も1曲と数える）。メンバーごとの内訳も
function answerCenterSongsInPeriod(period) {
  const list = SONGS.filter((song) => (song.center ?? []).length && song.releaseDate >= period.from && song.releaseDate <= period.to).sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
  if (!list.length) return notFound("centerSongsInPeriod", `${period.label}に出た曲で、センターが登録されている曲はありません。`);
  const counts = new Map();
  list.forEach((song) => song.center.forEach((name) => counts.set(name, (counts.get(name) ?? 0) + 1)));
  const breakdown = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => `${name} ${count}曲`);
  return answer("centerSongsInPeriod", `${period.label}に出た曲で、センターが登録されている曲は${list.length}曲です（どのメンバーかを決めずに数えました）。`, {
    details: [`メンバーごと（Wセンターは両方に数える）：${breakdown.join("・")}`, ...list.slice(0, 6).map((song) => `${fmt(song.releaseDate)}：「${song.title}」（センター ${song.center.join("・")}）`)],
    resultSet: makeResultSet("song", `${period.label}のセンター曲`, songItems(list), "asc"),
    evidence: [{ label: "楽曲データ（作品・発売日・センター）", checkedAt: null, urls: [] }],
  });
}

// ---- テレビ：メンバー × 期間（過去の出演の記録） ----
// 番組の名前の比べ方（「※出演者」や局の名前の書き方の違いで別の番組にしない）
function programKey(name) {
  return String(name ?? "").replace(/※.*$/, "").replace(/^[^「『]*[「『]/, "").replace(/[」』].*$/, "").replace(/\s+/g, "");
}

// 質問の中の、テレビ出演の記録の番組名（4文字以上。長いものから。「夜明けのラヴィット！」と「ラヴィット！」は別の番組）
let programNames = null;
function programInQuestion(raw) {
  programNames ??= [...new Set(TV_VARIETY_RECORDS.map((record) => record.program))].sort((a, b) => b.length - a.length);
  const norm = normalizeTerm(raw);
  return programNames.find((name) => normalizeTerm(name).length >= 4 && norm.includes(normalizeTerm(name))) ?? null;
}

function answerTvFilter(memberIds, period, raw, today, program = null) {
  const names = memberIds.map(nameOf).join("と");
  const together = memberIds.length >= 2;
  const records = TV_VARIETY_RECORDS.filter((record) => memberIds.every((id) => (record.memberIds ?? []).includes(id)) && record.date >= period.from && record.date <= period.to && (!program || record.program === program)).map((record) => ({ date: record.date, program: record.program, station: record.station }));
  // 記録の確認日より後は、カレンダー（公式 SCHEDULE）のテレビの予定（出演者にそのメンバーがいるもの）
  const calendarFrom = period.from > TV_VARIETY_CHECKED_DATE ? period.from : TV_VARIETY_CHECKED_DATE.replace(/\d{2}$/, (d) => String(Number(d) + 1).padStart(2, "0"));
  const fromCalendar = period.to > TV_VARIETY_CHECKED_DATE ? (getCalendarSnapshot()?.events ?? []).filter((event) => event.category === "tv" && !event.missing && memberIds.every((id) => (event.memberIds ?? []).includes(id)) && (!program || normalizeTerm(event.title).includes(normalizeTerm(program)))).flatMap((event) => event.dates.filter((date) => date >= calendarFrom && date <= period.to).map((date) => ({ date, program: event.title, station: "公式スケジュール" }))) : [];
  // 【R15】同じ日・同じ番組は1回（記録と予定は確認日で期間を分けているので重ならないが、予定の中の重なりも除く）。今日より後は「予定」として分けて数える
  const seen = new Set();
  const all = [...records, ...fromCalendar].filter((row) => {
    const key = `${row.date}|${programKey(row.program)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => (/新しい順|最近/.test(raw) ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  const list = all.filter((row) => row.date <= today);
  const upcoming = all.filter((row) => row.date > today);
  const coverage = `テレビ出演は、${fmt(TV_VARIETY_CHECKED_DATE)}までは確かめた出演の記録、その後は公式スケジュールの予定から数えています（＝LOVE 名義だけの出演・音楽番組は含みません。同じ日の同じ番組は1回と数えます）。`;
  const upcomingLines = upcoming.slice(0, 4).map((row) => `${fmt(row.date)}（予定）：「${row.program}」`);
  if (!list.length && !upcoming.length) return notFound("tvFilter", `${period.label}に${names}${together ? "がそろって" : "が"}出演したテレビ番組は、アプリの記録にはありません。`, { details: [coverage] });
  if (!list.length) return answer("tvFilter", `${period.label}に${names}${together ? "がそろって" : "が"}出演したテレビ番組は、まだありません。これからの予定は${upcoming.length}件です。`, { details: [...upcomingLines, coverage] });
  const programs = [...new Set(list.map((record) => programKey(record.program)))];
  return answer("tvFilter", `${period.label}に${names}${together ? "がそろって" : "が"}${program ? `「${program}」に` : ""}出演したテレビ番組は、記録で${list.length}回（${programs.length}番組）です${upcoming.length ? `。このほか、これからの予定が${upcoming.length}件あります（回数には入れていません）` : ""}。`, {
    resultSet: makeResultSet("tv", `${period.label}の${names}のテレビ出演`, tvItems(list), /新しい順|最近/.test(raw) ? "desc" : "asc"),
    details: [...list.slice(0, 8).map((record) => `${fmt(record.date)}：「${record.program}」（${record.station}）`), ...(list.length > 8 ? [`ほか${list.length - 8}回`] : []), ...upcomingLines, coverage],
    evidence: [{ label: "テレビ出演の記録（＝LOVE 公式サイトのスケジュール）", checkedAt: TV_VARIETY_CHECKED_DATE, urls: [] }],
    links: [{ label: "テレビ出演のページで見る", target: { kind: "tvVariety", memberId: memberIds[0] } }],
  });
}

// ---- ラジオ：メンバー × 期間（公式 SCHEDULE のラジオの予定） ----
function answerRadioFilter(memberIds, period, raw, today) {
  const names = memberIds.map(nameOf).join("と");
  // 同じ日・同じ番組は1回。今日より後は予定として、回数に入れない
  const seen = new Set();
  const allRows = (getCalendarSnapshot()?.events ?? []).filter((event) => event.category === "radio" && !event.missing && memberIds.every((id) => (event.memberIds ?? []).includes(id)))
    .flatMap((event) => event.dates.filter((date) => date >= period.from && date <= period.to).map((date) => ({ date, title: event.title })))
    .filter((row) => {
      const key = `${row.date}|${programKey(row.title)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  const rows = allRows.filter((row) => row.date <= today);
  if (!rows.length && allRows.length) return answer("radioFilter", `${period.label}に${names}が出演したラジオ番組は、まだありません。これからの予定は${allRows.length}件です。`, { details: allRows.slice(0, 4).map((row) => `${fmt(row.date)}（予定）：${row.title}`) });
  if (!rows.length) return notFound("radioFilter", `${period.label}に${names}が出演したラジオ番組は、公式スケジュールの記録にはありません。`, { details: ["公式スケジュールでラジオに分類された予定から探しています（＝LOVE 名義だけの出演は含みません）。"] });
  const programs = [...new Set(rows.map((row) => row.title.replace(/※.*$/, "").trim()))];
  const upcomingCount = allRows.length - rows.length;
  return answer("radioFilter", `${period.label}に${names}が出演したラジオ番組は、公式スケジュールの記録で${programs.length}番組（${rows.length}回）です${upcomingCount ? `。このほか、これからの予定が${upcomingCount}件あります（回数には入れていません）` : ""}。`, {
    details: [...programs.slice(0, 6).map((program) => `番組：${program}`), `最初：${fmt(rows[0].date)}・最後：${fmt(rows.at(-1).date)}`, "同じ日の同じ番組は1回と数えます。"],
    evidence: [{ label: "＝LOVE 公式サイトの SCHEDULE（ラジオ）", checkedAt: null, urls: ["https://equal-love.jp/schedule/"] }],
  });
}

// ---- セトリ：期間 × 部分（アンコールなど）：その期間の公演それぞれの、その部分の曲 ----
function answerSetlistSectionInPeriod(period, raw) {
  const section = /Wアンコール|ダブルアンコール/.test(raw) ? "double-encore" : /アンコール/.test(raw) ? "encore" : /オープニング/.test(raw) ? "opening" : null;
  // 【R15】「2021年のライブで1曲目」「最後の曲」：その期間の公演ごとの、その曲順の曲
  const order = /(\d+)曲目/.exec(raw)?.[1] ?? (/一曲目|最初の曲|一発目|1発目/.test(raw) ? "1" : null);
  const last = /最後の曲|ラストの曲|ラストソング|最後に(歌|やっ|披露)/.test(raw);
  if (!section && (order || last)) {
    const perfs = SETLIST_PERFORMANCES.filter((perf) => perf.date >= period.from && perf.date <= period.to).sort((a, b) => a.date.localeCompare(b.date));
    const rows = perfs.map((perf) => ({ perf, item: last ? perf.items.filter((item) => item.order > 0).at(-1) : perf.items.find((item) => item.order === Number(order)) })).filter((row) => row.item);
    if (!rows.length) return notFound("setlistPositionInPeriod", `${period.label}の公演で、曲順が登録されているものはありません。`, { details: [`曲順は、公式・報道で確かめられた${SETLIST_PERFORMANCES.length}公演だけを登録しています。`] });
    return answer("setlistPositionInPeriod", `${period.label}の公演の${last ? "最後の曲" : `${order}曲目`}です（曲順が登録されている${rows.length}公演）。`, {
      details: rows.map(({ perf, item }) => `${fmt(perf.date)} ${perf.title}${perf.dayLabel ? `（${perf.dayLabel}）` : ""}：「${item.title}」`),
      evidence: [{ label: "ライブのセットリスト（公式・報道で曲順を確かめた公演）", checkedAt: null, urls: [] }],
    });
  }
  if (!section) return null;
  const perfs = SETLIST_PERFORMANCES.filter((perf) => perf.date >= period.from && perf.date <= period.to).sort((a, b) => a.date.localeCompare(b.date));
  const rows = perfs.map((perf) => ({ perf, items: perf.items.filter((item) => item.section === section && item.order > 0 && !item.referenceOnly) })).filter((row) => row.items.length);
  const label = SETLIST_SECTION_LABELS[section];
  if (!rows.length) return notFound("setlistSectionInPeriod", `${period.label}の公演で、${label}の曲順が登録されているものはありません。`, { details: [`曲順は、公式・報道で確かめられた${SETLIST_PERFORMANCES.length}公演だけを登録しています。`] });
  return answer("setlistSectionInPeriod", `${period.label}の公演で、${label}に歌った曲です（曲順が登録されている${rows.length}公演）。`, {
    details: rows.map(({ perf, items }) => `${fmt(perf.date)} ${perf.title}${perf.dayLabel ? `（${perf.dayLabel}）` : ""}：${items.map((item) => `「${item.title}」`).join("・")}`),
    evidence: [{ label: "ライブのセットリスト（公式・報道で曲順を確かめた公演）", checkedAt: null, urls: [] }],
  });
}

// ---- 入口 ----
// parsed：js/qaEngine.js の parseQuestion の結果。memberIds はメンバーの名前・愛称・「リーダー」から
export function answerByConditions(parsed, today) {
  const raw = parsed.raw.normalize("NFKC");
  const memberIds = parsed.memberIds;
  const period = extractPeriod(raw, today);
  const hasSong = parsed.songIds.length > 0 || parsed.workIds.length > 0;

  // 1. メンバーを属性で探す（名前の無い「誰？」の質問）
  if (!memberIds.length && !hasSong) {
    const filters = extractMemberFilters(raw, today);
    const rank = extractMemberRank(raw);
    if (rank) {
      const ranked = answerMemberRank(rank, filters);
      // 【R18】「一番若いのは誰？何歳？」：選んだ人の今の年齢も書く
      if (ranked && /何歳|なんさい|年齢/.test(raw) && ranked.answerMemberId && today) {
        const member = MEMBER_BY_ID.get(ranked.answerMemberId);
        const age = member?.birthday ? computeAge(member.birthday, today) : null;
        if (Number.isInteger(age)) return { ...ranked, text: `${ranked.text}今${age}歳です。`, handled: [...(ranked.handled ?? []), "age"] };
      }
      if (ranked) return ranked;
    }
    if (filters.length && (ASK_WHO.test(raw) || filters.length >= 2 || /どこ出身|何型/.test(raw))) return answerMemberFilter(raw, filters, today);
  }
  // 2. センターの曲 × 期間・表題曲・2人だけ
  if (memberIds.length && !hasSong && /センター|真ん中/.test(raw) && (period || /表題曲|シングル|2人で|ふたりで|二人で|2人だけ|ふたりだけ|ペアで|コンビで|Wセンター|ダブルセンター|以外/.test(raw)) && !/ライブ|公演|コンサート|フェス|ツアー|歌った|日目|DAY/i.test(raw) && !/初めて|はじめて|最初に|初センター/.test(raw)) {
    return answerSongFilter(memberIds, period, raw);
  }
  // 2a. ユニット曲・ソロ曲（「佐々木舞香と野口衣織の2人のユニット曲ってある？」「いおりのソロ曲」「野口衣織が歌ってる2人組のユニット曲」）：歌唱メンバーの登録で
  // 【v449 center2】「参加ユニット数」「ユニット数」も（個人ページの「参加ユニット曲数」と同じ数で答える）
  const unitAsked = /ソロ曲|ソロの曲|ソロで歌|ユニット曲|ユニットの曲|参加ユニット|ユニット(の)?数|2人組|二人組|ふたり組|3人組|三人組/.test(raw) || (memberIds.length >= 2 && /ユニット|(2人|ふたり|二人)(きり|だけ)?で歌|で歌ってる曲|が歌ってる曲/.test(raw));
  // 【R27】「AかBが歌ってる」「どちらか」は和（集合の読み方に任せる。両方が歌う曲にしない）
  const orMembers = memberIds.length >= 2 && (/どちらか|どっちか|いずれか/.test(raw) || MEMBERS.some((member) => memberIds.includes(member.id) && new RegExp(`${member.name}(さん|ちゃん)?か[、,\s]`).test(raw)) || /[^\s、,]か[、,\s]*[^\s、,]+(が|の)(歌|参加|入って)/.test(raw) && !/と/.test(raw.split(/が|の/)[0] ?? ""));
  if (memberIds.length >= 1 && !hasSong && unitAsked && !orMembers && !/センター|ライブ|公演|コンサート|セトリ/.test(raw)) return answerUnitSongs(memberIds, raw, period);
  // 2c. 期間 × Wセンター（「今年出た曲でWセンターなのはどれ？」）
  if (!memberIds.length && !hasSong && period && /Wセンター|ダブルセンター|センターが(2人|二人|ふたり)/.test(raw)) {
    const list = SONGS.filter((song) => (song.center ?? []).length === 2 && song.releaseDate >= period.from && song.releaseDate <= period.to).sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
    if (!list.length) return notFound("songFilter", `${period.label}に出た曲で、Wセンターの曲は登録されていません。`, { reason: "noData", handled: ["pairCenter"] });
    return answer("songFilter", `${period.label}に出た曲で、Wセンターの曲は${list.length}曲です：${list.map((song) => `「${song.title}」（${song.center.join("・")}）`).join("・")}。`, { handled: ["pairCenter"], resultSet: makeResultSet("song", `${period.label}のWセンターの曲`, songItems(list), "asc"), evidence: [{ label: "楽曲データ（作品・発売日・センター）", checkedAt: null, urls: [] }] });
  }
  // 2b. メンバーの名前の無いセンター曲 × 期間（「2024年以降のセンター曲は何曲？」）
  if (!memberIds.length && !hasSong && period && /センター/.test(raw) && /曲/.test(raw)) return answerCenterSongsInPeriod(period);
  // 3a. メンバー × 番組名 × 期間（「2025年に佐々木舞香がラヴィット！に出た日」）：テレビ出演の記録を番組名でも絞る
  const program = memberIds.length && period ? programInQuestion(raw) : null;
  if (program) return answerTvFilter(memberIds, period, raw, today, program);
  // 3. テレビ × メンバー × 過去の期間
  if (memberIds.length && period && /ラジオ/.test(raw) && period.from <= today) return answerRadioFilter(memberIds, period, raw, today);
  if (memberIds.length && period && /テレビ|番組|TV/.test(raw) && !/ラジオ|CM|コマーシャル|声|アニメ|声優/i.test(raw) && period.from <= today && !/予定|今後|これから|来月|来週/.test(raw)) {
    return answerTvFilter(memberIds, period, raw, today);
  }
  // 4. セトリの部分 × 期間（「2023年のセットリストでアンコールに歌った曲」）
  if (period && !memberIds.length && /セトリ|セットリスト|歌った|やった曲|披露|曲目|最後の曲|一発目|1発目/.test(raw) && /アンコール|オープニング|\d+曲目|一曲目|最初の曲|最後の曲|ラストの曲|一発目|1発目/.test(raw) && !/DAY|日目|最終日|初日|周年|ツアー|ドーム|アリーナ|スタジアム|ホール|武道館|国立|フェス/.test(raw) && !matchLiveShows(raw).terms.length) {
    // 【R26】ライブの名前・会場で1つのライブに決まる質問（「夏祭り（パシフィコ横浜・2023年）の5番目」）は、期間の質問にしない
    return answerSetlistSectionInPeriod(period, raw);
  }
  return null;
}

export { extractPeriod as extractQaPeriod };
