// 質問AI：質問を「目的・対象・条件・期間」の式に読み、関係の表（js/qaGraph.js）をたどって答える（R29・2026-12-06 新設）。DOM に触れない
// 【しくみ】
//  1. 今の解析（parseQuestion）の結果（曲・人・作品の名前とその位置）に、ライブ・都道府県の名前、関係の言葉（センター・歌っている・出身・MV の撮影地・
//     収録・セトリ・初披露・会場・誕生日・公開日 など）、条件（表題曲・年・現役・血液型・公式に確認済み など）、選び方（最初・一番新しい・年下 など）、
//     聞いていること（誰・どこ・いつ・何県・何曲）を、文の中の位置の順に並べる（語の表。特定の問題集の言い回しではなく、関係の名前の言葉）
//  2. 位置の順に「今の集まり」（型と id の一覧）を作り変える：名前→集まり、関係の言葉→型に合う向きに1段たどる、条件→絞る、選び方→1つ選ぶ。
//     名前のあとに関係の言葉が続き、今の集まりと型が違うときは、名前から作った集まりと今の集まりを（型をそろえて）重ねる（「〜の県で、8周年ツアーをやった会場」）
//  3. 次のときは答えない（null を返し、今のエンジンに任せる＝今より悪くしない）：
//     読めない言葉が残る／型が合わない／2段以上たどらず条件も足りない（1段の質問は今のエンジンの方が強い）／答えが空／答えの型が聞いていること（誰・どこ・いつ）と合わない
//  4. 答えには、たどった記録（どの曲・人・場所を通ったか）を根拠として付ける
// 【会話】「その人」「その曲」「そこ」で始まる質問は、前の答え（人・曲・一覧・この部品が前に答えた場所や県）から始める
import { getQaGraph } from "./qaGraph.js";
import { matchLiveShows } from "./qaLiveShows.js";
import { normalizeTerm } from "./qaText.js";
import { songItems, memberItems, makeResultSet } from "./qaResultSet.js";
import { MEMBERS } from "./data/members.js";
import { getSongById } from "./data/songs.js";
import { BIRTHPLACE_NOTE } from "./qaConditions.js";

const TYPE_LABEL = { brand: "CM・広告のブランド", member: "メンバー", song: "曲", work: "作品", show: "ライブ", perf: "公演", spot: "場所", pref: "都道府県", date: "日付" };
const fmtDate = (iso) => {
  const [y, m, d] = String(iso ?? "").split("-").map(Number);
  return d ? `${y}年${m}月${d}日` : String(iso ?? "");
};

// 根拠の行に出す、関係・条件・選び方の名前
const STEP_LABEL = {
  center: "センター", solo: "ソロ曲", sing: "歌っている", pair: "歌っている人", birthplace: "出身", mvSpot: "MV の撮影地", mvDate: "MV の公開日", release: "発売日", birthday: "誕生日",
  color: "メンバーカラー", sameMonth: "同じ月に発売", sameYear: "同じ年に発売", work: "収録の CD", firstPerf: "初披露", position: "曲順", cm: "CM・広告に出た",
  double: "Wセンター", title: "表題曲", notTitle: "表題曲以外", unit: "ユニット曲", soloSong: "ソロ曲", allSong: "全員曲", since: "発売", until: "発売", inYear: "その年に発売",
  performed: "ライブで披露", hasSpot: "撮影地の記録がある", mvAfter: "MV が発売より後", mvBefore: "MV が発売より前", noSolo: "ソロ曲が無い", hasSolo: "ソロ曲がある", bornBefore: "生まれた年",
  active: "現役", blood: "血液型", bornYear: "生まれた年", confirmed: "公式に確認済み", estimated: "推定", first: "最初", newest: "一番新しい", oldest: "一番古い", youngest: "年下", eldest: "年上",
};
// 根拠の行の名前：年の条件は、以降・より前などの向きまで書く（どの条件を当てたかが答えから分かるように）
const YEAR_SIDE = { since: "以降", until: "まで", bornBefore: "より前" };
const stepName = (token) => {
  const name = token.def?.name;
  const base = STEP_LABEL[name] ?? name ?? "";
  if (name === "position" && token.m) return `${base}（${token.m[0]}）`;
  const year = token.m ? /\d{4}/.exec(token.m[0]) : null;
  return year ? `${base}（${year[0]}年${YEAR_SIDE[name] ?? ""}）` : base;
};

// ---- 語の表（loose：ひらがな・小文字・記号なしの形で書く） ----
// 関係：edges＝入力の型 → [たどる関係の名前]。言葉のあとの「を・が・して・やった」などは同じ言葉に含める（別の関係と読まないため）
const RELATIONS = [
  { name: "center", re: /(単独|ひとりで|1人で)?せんたー(曲)?/g, edges: { song: "centerOf", member: "centerSongs" } },
  { name: "solo", re: /そろ(曲|きょく|の曲)/g, edges: { member: "soloSongs" } },
  { name: "sing", re: /(歌って(る|いる|た)|歌う|歌った|うたって(る|いる|た)|歌われた|披露(した|された|して(る|いた)?))/g, edges: { song: "singers", member: "singSongs", show: "setlist", perf: "setlist" } },
  { name: "pair", re: /([2-9])人/g, edges: { song: "singers", member: "sameCount" } },
  { name: "birthplace", re: /(出身地|出身|地元|生まれ(?!た年|た月|た日|年|月))/g, edges: { member: "birthplace", pref: "bornIn" } },
  { name: "mvSpot", re: /((mv|みゅーじっくびでお)(の|を|が|で)?)?(ろけ地|撮影地|撮影場所|撮った場所|撮った|撮影(された|した)|ろけ)/g, edges: { song: "mvSpots", spot: "mvSongs", pref: "mvSongsInPref" } },
  { name: "mvDate", re: /mv(が|の)?(公開(日|された(の|日)?)|出た(の|日))/g, edges: { song: "mvDate" } },
  { name: "release", re: /(発売日|りりーす日|発売された日)/g, edges: { song: "releaseDate" } },
  { name: "birthday", re: /誕生日/g, edges: { member: "birthday" } },
  { name: "color", re: /めんばーからー/g, edges: { member: "memberColor" } },
  { name: "sameMonth", re: /同じ月に(発売された|発売|りりーすされた|出た)/g, edges: { date: "songsSameMonth", song: "songsSameMonthOfSong" } },
  { name: "sameYear", re: /同じ年に(発売された|発売|りりーすされた|出た)/g, edges: { date: "songsSameYear", song: "songsSameYearOfSong" } },
  // 曲順の位置（区切り〈本編・アンコール・Wアンコール〉＋位置〈最初・N曲目・最後〉）。位置が無ければ、その区切りの全部の曲
  { name: "position", re: /((本編|ほんぺん|だぶるあんこーる|wあんこーる|あんこーる)(の|で)?)?(最初|1曲目|一曲目|頭|最後|らすと|([2-9]|[1-9]\d)曲目)(に|の|で)?(歌った|歌われた|やった|披露した|披露された)?(曲)?|(だぶるあんこーる|wあんこーる|あんこーる)(に|で)?(歌われた|歌った|披露した|披露された)?(曲)?/g, edges: { show: "position", perf: "position" } },
  // CM・広告に出た（ブランド⇔人）。「個人で」「グループ名義は除いて」は、グループ名義の記録を数えない
  { name: "cm", re: /(cm|こまーしゃる|広告|きゃんぺーんきゃら(くたー)?|webcm|pr動画)(に|で)?(個人で|ひとりで)?(出(た|て(る|いる|た))(こと(が|の)?ある)?|出演(した|して(る|いる)))?/g, edges: { brand: "cmCast", member: "cmBrands" } },
  { name: "work", re: /(入って(る|いる)|収録されて(る|いる)|収録の|収録)?(しんぐる|あるばむ)/g, edges: { song: "workOf" } },
  { name: "firstPerf", re: /初披露(された|した)?|(初めて|はじめて)(披露|歌)(した|された|った|われた)/g, edges: { song: "firstPerf", show: "debutSongs", perf: "debutSongs" } },
];
// 条件（今の集まりを絞る）：on＝絞る型
const FILTERS = [
  { name: "double", re: /(w|だぶる)せんたー/g, on: "song", test: (g, s) => s.centerIds.length === 2 },
  { name: "title", re: /表題曲/g, on: "song", test: (g, s) => s.category === "表題曲" },
  { name: "notTitle", re: /(表題曲じゃない|表題曲ではない|表題曲以外|かっぷりんぐ)/g, on: "song", test: (g, s) => s.category !== "表題曲" && s.category !== "特別収録曲" },
  { name: "unit", re: /ゆにっと曲/g, on: "song", test: (g, s) => s.category === "ユニット曲" },
  { name: "soloSong", re: /そろ曲/g, on: "song", test: (g, s) => s.singerIds.length === 1 },
  { name: "allSong", re: /全員曲/g, on: "song", test: (g, s) => s.category === "全員曲" },
  { name: "since", re: /(20\d{2})年(以降|以後|から)(に)?(発売|出た|出て|りりーす)?(された|して)?/g, on: "song", test: (g, s, m) => Boolean(s.date) && s.date.slice(0, 4) >= m[1] },
  { name: "until", re: /(20\d{2})年(以前|まで)(に)?(発売|出た|出て)?(された)?/g, on: "song", test: (g, s, m) => Boolean(s.date) && s.date.slice(0, 4) <= m[1] },
  { name: "inYear", re: /(20\d{2})年(に|の)?(発売|出た|出て|りりーす)(された|して)?/g, on: "song", test: (g, s, m) => Boolean(s.date) && s.date.startsWith(m[1]) },
  { name: "performed", re: /(らいぶ|せとり)(の)?(に|で)?(も)?(入って(る|いる)|やった|やって(る|た)|歌った|歌われた|披露された)(こと(が|の)?ある)?/g, on: "song", test: (g, s) => s.perfIds.length > 0 },
  { name: "hasSpot", re: /(mvの)?(ろけ地|撮影地)(が|も)?(聖地)?(でーた)?(に)?(載って(る|いる)|ある|わかって(る|いる)|分かって(る|いる)|登録されて(る|いる))/g, on: "song", test: (g, s) => s.spots.length > 0 },
  // MV の公開日と発売日の比べ（「MV が発売日より後に公開」「発売日より40日以上前に MV」）
  { name: "mvAfter", re: /(mv(のほう)?(が|は)?(cd|しんぐる|あるばむ)?(の)?発売日?より(後|あと)に?(公開(された|されて(る|いる))?)?|(cd|しんぐる|あるばむ)?(の)?発売日?より(後|あと)にmv(が)?公開(された|されて(る|いる))?)/g, on: "song", test: (g, s) => Boolean(s.mvDate && s.date) && s.mvDate > s.date },
  { name: "mvBefore", re: /(mv(のほう)?(が|は)?(cd|しんぐる|あるばむ)?(の)?発売日?より(\d+)?(日以上)?(も)?前に?(公開(された|されて(る|いる))?)?(て(た|いた))?|(cd|しんぐる|あるばむ)?(の)?発売日?より(\d+)?(日以上)?(も)?前にmv(が)?公開(された|されて(る|いる))?)/g, on: "song", test: (g, s, m) => {
    if (!(s.mvDate && s.date) || !(s.mvDate < s.date)) return false;
    const days = Number(m[6] ?? m[16] ?? 0);
    return !days || (Date.parse(s.date) - Date.parse(s.mvDate)) / 86400000 >= days;
  } },
  // 人の性質の否定（「ソロ曲をまだ持ってない」「センターを一度もやったことがない」）
  { name: "noSolo", re: /そろ曲(を|が)?(まだ|1曲も|一曲も|1つも|ひとつも)?(持って(い)?ない|ない)/g, on: "member", test: (g, m) => !(g.singerSongsOf.get(m.id) ?? []).some((id) => g.songs.get(id).singerIds.length === 1) },
  { name: "hasSolo", re: /(自分の)?そろ曲(を|が)?(持って(る|いる)|ある)/g, on: "member", test: (g, m) => (g.singerSongsOf.get(m.id) ?? []).some((id) => g.songs.get(id).singerIds.length === 1) },
  { name: "color", re: /めんばーからー(に|が)?(紫|赤|青|黄|緑|白|黒|ぴんく|おれんじ|水色)(が|を)?(入って(る|いる)|含まれて(る|いる)|の)/g, on: "member", test: (g, m, mm) => normalizeTerm(m.color ?? "").includes(normalizeTerm(mm[2])) },
  { name: "bornBefore", re: /(19\d{2}|20\d{2})年(より)?(前|以前)に生まれ(て(い)?(る|て))?/g, on: "member", test: (g, m, mm) => Boolean(m.birthday) && (/以前/.test(mm[0]) ? m.birthday.slice(0, 4) <= mm[1] : m.birthday.slice(0, 4) < mm[1]) },
  { name: "active", re: /(現役|今の)(めんばー)?/g, on: "member", test: (g, m) => m.active },
  { name: "blood", re: /(ab|a|b|o)型/g, on: "member", test: (g, m, mm) => normalizeTerm(m.blood ?? "") === `${mm[1]}型` },
  { name: "bornYear", re: /(19\d{2}|20\d{2})年生まれ/g, on: "member", test: (g, m, mm) => String(m.birthday ?? "").startsWith(mm[1]) },
  { name: "confirmed", re: /(公式に|公式で)?(確認済み|確認されて(る|いる)|確定して(る|いる)|確定)/g, on: "spot", test: (g, sp, m, ctx) => ctx.spotStatus(sp.id) === "confirmed" },
  { name: "estimated", re: /(推定|ふぁんの調査)/g, on: "spot", test: (g, sp, m, ctx) => ctx.spotStatus(sp.id) === "fan-probable" },
];
// 選び方（1つに決める）
const PICKS = [
  { name: "first", re: /(一番|いちばん)?(最初|初めて|はじめて|初の)/g, on: ["song", "perf", "work"], pick: "minDate" },
  { name: "newest", re: /(一番|いちばん|最も)?(新しい|最新)(もの)?/g, on: ["song", "perf", "work"], pick: "maxDate" },
  { name: "oldest", re: /(一番|いちばん|最も)古い(もの)?/g, on: ["song", "perf", "work"], pick: "minDate" },
  { name: "youngest", re: /(年下|一番若い|いちばん若い|最年少)(の)?(ほう|方)?/g, on: ["member"], pick: "maxBirthday" },
  { name: "eldest", re: /(年上|最年長)(の)?(ほう|方)?/g, on: ["member"], pick: "minBirthday" },
];
// 型の名詞（その型の集まりに移る・その型の全体から始める）
const NOUNS = [
  { re: /会場/g, type: "spot", venue: true },
  { re: /(場所|ところ)/g, type: "spot" },
  { re: /(都道府県|何県|県)/g, type: "pref" },
  { re: /(曲|楽曲)/g, type: "song" },
  { re: /(公演|らいぶ|こんさーと|すてーじ)/g, type: "perf" },
  { re: /ふぇす/g, type: "show" },
  { re: /(めんばー|子|人)/g, type: "member" },
];
// 聞いていること（答えの型）
const ASKS = [
  { re: /(誰|だれ)/g, want: ["member"], strong: true },
  { re: /(何県|どこの県|都道府県)/g, want: ["pref"], strong: true },
  { re: /どこ/g, want: ["spot", "pref", "show"], strong: true },
  { re: /(いつ|何日|何月何日|日付|日にち)/g, want: ["date"], strong: true },
  { re: /(何曲|何人|いくつ|何個|何か所)/g, want: ["count"], strong: true },
  { re: /(何色|なにいろ)/g, want: ["value"], strong: true },
  { re: /(どれ|どの曲|何|なに|なん)/g, want: ["song", "member", "spot", "show", "work", "pref"] },
];
// 残ってもよい言葉（つなぎ・聞き方）。これを外して、まだ言葉が残れば読めていない
const FILLER = /(一番|いちばん|出たことがある|出たことある|出てる|出ている|入って(た|る|いる|いた)(?!な)|入ってた|その|それ|そこ|この|をやった|をやって(る|いる|た)?|をした|をして(る|いる|た)?|を務めて(る|いる|た)?|を務めた|をつとめて(る|た)?|になった|をとった|を取った|して(る|いる|た)?|した|として|やった|やって(る|いる|た)?|ってある|ってどこ|ってだれ|って誰|って何|ってなに|ってなん|ってどれ|ってある|って|あります|ありますか|ある|いる|いますか|ですか|ですか|でしょうか|でした|だった|だっけ|なんだっけ|かな|ですか|です|教えて|おしえて|知りたい|しりたい|全部|ぜんぶ|すべて|あげて|挙げて|のうち|うち|の中で|の中から|のなかで|中で|中から|ほう|方|それぞれ|しかも|さらに|そのうち|その中で|で|の|は|が|を|に|と|も|か|や|へ|ね|よ|な|けど|なのに|あと|じゃあ|では|ちなみに|ねえ|さ)/g;

// 都道府県の名前（「愛知」「群馬県」）
let prefPattern = null;
function prefRegex() {
  if (prefPattern) return prefPattern;
  const g = getQaGraph();
  const names = [...new Set([...g.spots.values()].map((spot) => spot.pref).concat([...g.members.values()].map((member) => member.pref)).filter(Boolean))];
  const stems = names.map((name) => ({ name, stem: name === "北海道" ? "北海道" : name.replace(/[都府県]$/, "") })).filter((entry) => entry.stem.length >= 2);
  prefPattern = { stems, re: new RegExp(`(${stems.map((entry) => entry.stem).sort((a, b) => b.length - a.length).join("|")})(都|府|県)?(の|で|に|出身)?`, "g") };
  return prefPattern;
}

// ---- 2つ（以上）の名前の組み合わせ方：両方（積）・どちらか（和）・片方だけ・Aにあって B に無い（差） ----
const SET_BOTH = /両方|どっち(の|で)?(日|せとり|すてーじ|ふぇす)?(にも|でも|も)|どちら(の|で)?(日|せとり|すてーじ|ふぇす)?(にも|でも|も)|2人とも|ふたりとも|2日とも|両日とも|2日間とも|ともに/g;
const SET_ANY = /(どっちか|どちらか|いずれか)(片方|一方|1つ)?(に|で)?(でも)?|片方にでも/g;
const SET_XOR = /(どっちか|どちらか)?(片方|一方)(の)?(すてーじ|日|公演)?(だけ|でしか)/g;
const SET_DIFF_NEG = /(では|には|で|に)?(は)?(歌わなかった|やらなかった|歌ってない|歌っていない|入ってない|入っていない|入らなかった|外れた|いない|参加してない|参加していない)/g;
function readSetMode(loose) {
  if (new RegExp(SET_XOR.source).test(loose)) return "xor";
  if (/(のに|けど|けれど)/.test(loose) && new RegExp(SET_DIFF_NEG.source).test(loose)) return "diff";
  if (/には.+(参加して|入って)(て|いて|る).+には(入ってない|入っていない|いない)/.test(loose)) return "diff";
  if (new RegExp(SET_BOTH.source).test(loose) || /でも.+でも/.test(loose)) return "both";
  if (new RegExp(SET_ANY.source).test(loose)) return "any";
  return null;
}

// ---- 文を語に分ける ----
function scan(loose, parsed, raw) {
  const tokens = [];
  const taken = [];
  const overlaps = (start, end) => taken.some((span) => start < span.end && span.start < end);
  const take = (token) => {
    if (token.end <= token.start || overlaps(token.start, token.end)) return false;
    taken.push({ start: token.start, end: token.end });
    tokens.push(token);
    return true;
  };
  // 1. 名前（曲・人・作品）：今の解析の結果。位置の無い名前（0:0）は、名前の言葉を文の中で探す
  for (const entity of parsed.entities ?? []) {
    if (!["member", "song", "work"].includes(entity.kind) || !(entity.ids ?? []).length) continue;
    let start = entity.start;
    let end = entity.end;
    if (!(end > start) && entity.term) {
      start = loose.indexOf(entity.term);
      end = start + entity.term.length;
    }
    if (start < 0 || !(end > start)) return null;
    // 2人以上に当たる名前（「さいとう」）は、どちらか決められないので式にしない
    if (entity.kind === "member" && entity.ids.length > 1) return null;
    if (entity.kind === "song" && entity.ids.length > 1) return null;
    const ok = take({ kind: "anchor", type: entity.kind, ids: entity.ids.slice(), start, end, label: entity.term });
    if (!ok) return null;
  }
  if ((parsed.ambiguousSongs ?? []).length || (parsed.ambiguousMembers ?? []).length) return null;
  // 2. ライブの名前（今のライブの探し方を使う）。2つのライブを比べる質問（「AとB、どっちのセトリにも」）は、区切りごとに探す
  const setMode = readSetMode(loose);
  if (setMode && /周年|つあー|らいぶ|公演|こんさーと|ふぇす|すてーじ|day\d|日目|tif|ろっきん|ろっく/.test(loose)) {
    const memberNames = (parsed.memberIds ?? []).map((id) => getQaGraph().members.get(id)?.name).filter(Boolean);
    let at = 0;
    for (const chunk of loose.split(/(?:と|か|では|でも|のに|けど|には)/)) {
      const chunkAt = loose.indexOf(chunk, at);
      at = chunkAt + chunk.length;
      if (chunk.length < 3) continue;
      const found = matchLiveShows(chunk, { memberNames });
      let shows = (found?.shows ?? []).filter((show) => getQaGraph().shows.has(show.key));
      // 区切りの中の年（「TIF2024」）で絞る
      const year = /(20\d{2})/.exec(chunk)?.[1];
      if (year && shows.some((show) => String(show.startDate).startsWith(year))) shows = shows.filter((show) => String(show.startDate).startsWith(year));
      if (!shows.length || shows.length > 2) continue;
      const words = (found.terms ?? []).concat(/(\d{1,2})周年/.exec(chunk)?.[0] ?? []).filter((word) => word && chunk.includes(word));
      let start;
      let end;
      if (words.length) {
        start = chunkAt + Math.min(...words.map((word) => chunk.indexOf(word)));
        end = chunkAt + Math.max(...words.map((word) => chunk.indexOf(word) + word.length));
      } else if (/^[a-z0-9ぁ-んー一-龯々]{3,14}$/.test(chunk) && !/(曲|めんばー|誰|どこ|いつ)/.test(chunk)) {
        // 探した言葉が別の書き方（「TIF」→ TOKYO IDOL FESTIVAL）：短い区切りなら区切り全体をライブの名前にする
        start = chunkAt;
        end = chunkAt + chunk.length;
      } else continue;
      // 前の「〜の」（「Kアリーナの7周年」）がライブの記録にある言葉なら、名前に含める
      const before = /([a-z0-9ぁ-んー一-龯々]{2,12}?)の$/.exec(loose.slice(chunkAt, start));
      if (before && shows.every((show) => (show.search ?? "").includes(before[1]))) start = chunkAt + before.index;
      const day = /(?:day|でい)(\d)|(\d)日目|(初日)|(最終日)/.exec(chunk);
      take({ kind: "anchor", type: "show", ids: shows.map((show) => show.key), start, end, label: loose.slice(start, end), day: day ? (day[3] ? 1 : day[4] ? -1 : Number(day[1] ?? day[2])) : null });
    }
  }
  if (!tokens.some((token) => token.type === "show") && /周年|つあー|らいぶ|公演|こんさーと|ふぇす|すてーじ|day\d|日目/.test(loose)) {
    const memberNames = (parsed.memberIds ?? []).map((id) => getQaGraph().members.get(id)?.name).filter(Boolean);
    const found = matchLiveShows(raw, { memberNames });
    const shows = (found?.shows ?? []).filter((show) => getQaGraph().shows.has(show.key));
    if (shows.length) {
      const words = [...(found.terms ?? [])];
      const anniversary = /(\d{1,2})周年/.exec(loose);
      if (anniversary) words.push(anniversary[0]);
      const spans = words.map((word) => ({ start: loose.indexOf(word), end: loose.indexOf(word) + word.length })).filter((span) => span.start >= 0 && !overlaps(span.start, span.end));
      if (spans.length) {
        let start = Math.min(...spans.map((span) => span.start));
        let end = Math.max(...spans.map((span) => span.end));
        // 名前の後ろの種類の言葉（ツアー・コンサート・公演・ファイナル・何日目）も同じ名前に含める
        const tail = /^(の(?=ぷれみあむ|全国|ありーな|つあー|こんさーと|らいぶ|公演|ふぇす|すてーじ|ふぁいなる|day|でい|\d日目|初日|最終日))?(ぷれみあむ)?(全国)?(ありーな)?(つあー|こんさーと|らいぶ|公演|ふぇす|すてーじ)?(ふぁいなる)?(の(?=day|でい|\d日目|初日|最終日))?(day\d|でい\d|\d日目|初日|最終日)?(公演)?/.exec(loose.slice(end));
        if (tail) end += tail[0].length;
        const day = /(?:day|でい)(\d)|(\d)日目|(初日)|(最終日)/.exec(loose.slice(start, end));
        if (!overlaps(start, end)) take({ kind: "anchor", type: "show", ids: shows.map((show) => show.key), start, end, label: loose.slice(start, end), day: day ? (day[3] ? 1 : day[4] ? -1 : Number(day[1] ?? day[2])) : null });
      }
    }
  }
  // 2b. CD の番号（「13thシングル」「2枚目のアルバム」）
  for (const m of loose.matchAll(/(\d{1,2})(st|nd|rd|th|枚目)(の)?(しんぐる|あるばむ)/g)) {
    const id = `${m[4] === "あるばむ" ? "album" : "single"}-${String(Number(m[1])).padStart(2, "0")}`;
    if (getQaGraph().songsOfWork.has(id)) take({ kind: "anchor", type: "work", ids: [id], start: m.index, end: m.index + m[0].length, label: m[0] });
  }
  // 2c. CM・広告のブランド（「ソフトバンク」「マクドナルド」）
  for (const brand of [...getQaGraph().brands.values()].sort((a, b) => b.key.length - a.key.length)) {
    if (brand.key.length < 3) continue;
    let index = loose.indexOf(brand.key);
    while (index >= 0) {
      take({ kind: "anchor", type: "brand", ids: [brand.key], start: index, end: index + brand.key.length, label: brand.key });
      index = loose.indexOf(brand.key, index + brand.key.length);
    }
  }
  // 3. 都道府県
  const prefs = prefRegex();
  for (const m of loose.matchAll(prefs.re)) {
    const entry = prefs.stems.find((item) => item.stem === m[1]);
    if (entry) take({ kind: "anchor", type: "pref", ids: [entry.name], start: m.index, end: m.index + m[0].length, label: entry.name });
  }
  // 4. 関係・条件・選び方（長い言葉から）
  const defs = [
    ...FILTERS.map((def) => ({ kind: "filter", def })),
    ...RELATIONS.map((def) => ({ kind: "rel", def })),
    ...PICKS.map((def) => ({ kind: "pick", def })),
  ];
  const hits = [];
  defs.forEach(({ kind, def }) => {
    for (const m of loose.matchAll(def.re)) if (m[0].length) hits.push({ kind, def, m, start: m.index, end: m.index + m[0].length });
  });
  hits.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start);
  hits.forEach((hit) => take({ kind: hit.kind, def: hit.def, m: hit.m, start: hit.start, end: hit.end }));
  // 4b. グループ名義を除く言い方（CM・広告）
  for (const m of loose.matchAll(/(ぐるーぷ(名義)?(の(案件|もの|cm|広告))?(は|を)?(除いて|除く|抜きで|じゃなく(て)?|以外で)|個人で|ひとりで)/g)) take({ kind: "mod", name: "soloOnly", start: m.index, end: m.index + m[0].length });
  // 5. 聞いていること（数・県・誰・いつ・どこ）・型の名詞・そのほかの聞き方
  ASKS.filter((def) => def.strong).forEach((def) => {
    for (const m of loose.matchAll(def.re)) take({ kind: "ask", def, start: m.index, end: m.index + m[0].length });
  });
  NOUNS.forEach((def) => {
    for (const m of loose.matchAll(def.re)) take({ kind: "noun", def, start: m.index, end: m.index + m[0].length });
  });
  ASKS.filter((def) => !def.strong).forEach((def) => {
    for (const m of loose.matchAll(def.re)) take({ kind: "ask", def, start: m.index, end: m.index + m[0].length });
  });
  tokens.sort((a, b) => a.start - b.start);
  // 5a. 同じものを2回書いた名前（「1stアルバム全部、内緒。」）は1つにする
  for (let i = tokens.length - 1; i > 0; i -= 1) {
    const a = tokens[i - 1];
    const b = tokens[i];
    if (a.kind === "anchor" && b.kind === "anchor" && a.type === b.type && a.ids.join() === b.ids.join() && /^(の|は|って)?$/.test(loose.slice(a.end, b.start))) {
      tokens.splice(i, 1);
      a.end = b.end;
    }
  }
  // 5b. 組み合わせの言葉（両方・どちらか・片方だけ・のに〜ない）があれば、同じ型の名前を1つの「組」にまとめる
  if (setMode) {
    const cue = setMode === "xor" ? SET_XOR : setMode === "any" ? SET_ANY : setMode === "diff" ? SET_DIFF_NEG : SET_BOTH;
    for (const m of loose.matchAll(cue)) if (m[0].length && !overlaps(m.index, m.index + m[0].length)) {
      taken.push({ start: m.index, end: m.index + m[0].length });
      tokens.push({ kind: "setop", start: m.index, end: m.index + m[0].length });
    }
    if (setMode === "diff") for (const m of loose.matchAll(/のに|けど|けれど/g)) if (!overlaps(m.index, m.index + m[0].length)) taken.push({ start: m.index, end: m.index + m[0].length });
    tokens.sort((a, b) => a.start - b.start);
    const anchors = tokens.filter((token) => token.kind === "anchor");
    for (const type of ["show", "member", "song", "work", "brand"]) {
      const same = anchors.filter((token) => token.type === type);
      if (same.length >= 2) {
        const merged = { ...same[0], ids: uniq(same.flatMap((token) => token.ids)), parts: same.map((token) => token.ids.slice()), mode: setMode, label: same.map((token) => token.label).join("・"), end: same[same.length - 1].end };
        same.slice(1).forEach((token) => tokens.splice(tokens.indexOf(token), 1));
        tokens[tokens.indexOf(same[0])] = merged;
        break;
      }
    }
    if (!tokens.some((token) => token.parts)) {
      const single = tokens.find((token) => token.kind === "anchor" && token.type === "show" && token.ids.length === 1);
      if (!single) return null;
      // 日の言葉（初日・2日目・DAY1・最終日）を文の順に読み、その順に組にする（無ければ全部の日）
      const days = [...loose.matchAll(/(?:day|でい)(\d)|(\d)日目|(初日)|(最終日)/g)].map((m) => (m[3] ? 1 : m[4] ? -1 : Number(m[1] ?? m[2])));
      single.splitPerfs = setMode;
      single.dayOrder = days.length >= 2 ? days : null;
      single.day = null;
      for (const m of loose.matchAll(/(?:day|でい)(\d)|(\d)日目|(初日)|(最終日)/g)) if (!overlaps(m.index, m.index + m[0].length)) taken.push({ start: m.index, end: m.index + m[0].length });
    }
  }
  // 6. 残り：語にならなかった言葉。つなぎの言葉を外して、まだ残れば読めていない
  let rest = "";
  let cursor = 0;
  [...taken].sort((a, b) => a.start - b.start).forEach((span) => {
    rest += `${loose.slice(cursor, span.start)} `;
    cursor = Math.max(cursor, span.end);
  });
  rest += loose.slice(cursor);
  const leftover = rest.replace(FILLER, " ").split(/\s+/).filter(Boolean);
  return { tokens, leftover };
}

// ---- たどる関係 ----
function makeContext(g, today) {
  const spotStatusMemo = new Map();
  return {
    today,
    // 場所の確かさ：MV の記録の確かさ（今の流れでたどってきた曲の記録があれば、その記録）
    spotStatus(spotId) {
      return spotStatusMemo.get(spotId) ?? null;
    },
    rememberSpotStatus(spotId, status) {
      const before = spotStatusMemo.get(spotId);
      // 同じ場所に確かさの違う記録が2つあれば、確認済みを優先しない（どちらとも言えない）
      if (before && before !== status) spotStatusMemo.set(spotId, "mixed");
      else spotStatusMemo.set(spotId, status);
    },
  };
}

const uniq = (list) => [...new Set(list)];
// 1つの値を引く関係（出身・誕生日・公開日・発売日）：2つ以上から引く・値の無い記録があるときは、式で答えない（どれのことか確かめる・無いと言うのは今の答え方）
const SINGLE_VALUE_EDGES = new Set(["birthplace", "birthday", "mvDate", "releaseDate"]);
function follow(edge, set, g, ctx, token) {
  if (SINGLE_VALUE_EDGES.has(edge) && set.ids.length !== 1) return null;
  const out = followEdge(edge, set, g, ctx, token);
  if (out && SINGLE_VALUE_EDGES.has(edge) && !out.ids.length) return null;
  return out;
}
function followEdge(edge, set, g, ctx, token) {
  const ids = set.ids;
  const songsOf = (list) => list.map((id) => g.songs.get(id)).filter(Boolean);
  switch (edge) {
    case "centerOf": return { type: "member", ids: uniq(songsOf(ids).flatMap((song) => song.centerIds)) };
    case "centerSongs": {
      // 「ひとりで・単独で」センター：センターが1人の曲だけ
      const single = Boolean(token?.m?.[1]);
      return { type: "song", ids: uniq(ids.flatMap((id) => g.centerSongsOf.get(id) ?? [])).filter((songId) => !single || g.songs.get(songId).centerIds.length === 1) };
    }
    case "soloSongs": return { type: "song", ids: uniq(ids.flatMap((id) => g.singerSongsOf.get(id) ?? []).filter((songId) => g.songs.get(songId).singerIds.length === 1)) };
    case "singers": {
      const songs = songsOf(ids);
      // 歌う人の記録が無い曲（全員の曲）は、誰が歌ったかを式では決めない
      if (songs.some((song) => !song.singerIds.length)) return null;
      return { type: "member", ids: uniq(songs.flatMap((song) => song.singerIds)) };
    }
    case "singSongs": return { type: "song", ids: uniq(ids.flatMap((id) => g.singerSongsOf.get(id) ?? [])) };
    case "birthplace": return { type: "pref", ids: uniq(ids.map((id) => g.members.get(id)?.pref).filter(Boolean)) };
    case "bornIn": return { type: "member", ids: uniq(ids.flatMap((pref) => g.membersOfPref.get(pref) ?? [])) };
    case "mvSpots": {
      const out = [];
      songsOf(ids).forEach((song) => song.spots.forEach((entry) => {
        ctx.rememberSpotStatus(entry.spotId, entry.status);
        out.push(entry.spotId);
      }));
      return { type: "spot", ids: uniq(out) };
    }
    case "mvSongs": return { type: "song", ids: uniq(ids.flatMap((id) => g.spots.get(id)?.mvSongIds ?? [])) };
    case "mvSongsInPref": return { type: "song", ids: uniq(ids.flatMap((pref) => g.spotsOfPref.get(pref) ?? []).flatMap((id) => g.spots.get(id)?.mvSongIds ?? [])) };
    case "mvDate": return dateSet(songsOf(ids).map((song) => song.mvDate && { date: song.mvDate, of: `「${song.title}」の MV の公開日` }));
    case "releaseDate": return dateSet(songsOf(ids).map((song) => song.date && { date: song.date, of: `「${song.title}」の発売日` }));
    case "memberColor": {
      const values = ids.map((id) => g.members.get(id)).filter((member) => member?.color).map((member) => ({ value: member.color, of: `${member.name}のメンバーカラー` }));
      return values.length === ids.length && values.length ? { type: "value", ids: values.map((value) => value.value), values } : null;
    }
    case "birthday": return dateSet(ids.map((id) => g.members.get(id)).map((member) => member?.birthday && { date: member.birthday, of: `${member.name}の誕生日`, birthday: true }));
    case "songsSameMonth": return { type: "song", ids: [...g.songs.values()].filter((song) => song.date && set.values.some((value) => song.date.slice(5, 7) === value.date.slice(5, 7) && (value.birthday || song.date.slice(0, 4) === value.date.slice(0, 4)))).map((song) => song.id) };
    case "songsSameMonthOfSong": return { type: "song", ids: [...g.songs.values()].filter((song) => song.date && songsOf(ids).some((base) => base.date && base.id !== song.id && base.date.slice(0, 7) === song.date.slice(0, 7))).map((song) => song.id), exclude: ids };
    case "songsSameYear": return { type: "song", ids: [...g.songs.values()].filter((song) => song.date && set.values.some((value) => song.date.slice(0, 4) === value.date.slice(0, 4))).map((song) => song.id) };
    case "songsSameYearOfSong": return { type: "song", ids: [...g.songs.values()].filter((song) => song.date && songsOf(ids).some((base) => base.date && base.id !== song.id && base.date.slice(0, 4) === song.date.slice(0, 4))).map((song) => song.id), exclude: ids };
    case "workOf": return { type: "work", ids: uniq(songsOf(ids).map((song) => song.workId).filter(Boolean)) };
    case "workSongs": return { type: "song", ids: uniq(ids.flatMap((id) => g.songsOfWork.get(id) ?? [])) };
    // 初披露：曲順の記録の注記に「初披露」とある公演だけ（登録された公演の中で一番早い公演を初披露とは読まない）
    case "firstPerf": return { type: "perf", ids: uniq(songsOf(ids).flatMap((song) => song.debutPerfIds)) };
    case "debutSongs": {
      const perfIds = perfsOf(set, g, token);
      if (perfIds === null) return null;
      if (perfIds.length !== 1) return null;
      return { type: "song", ids: uniq(perfIds.flatMap((id) => g.perfs.get(id).items.filter((item) => item.debut).map((item) => item.songId))) };
    }
    case "setlist": {
      // 曲順の中の「最初に・初めて」（日付の順ではない）は、この関係では読まない
      if (ctx.pendingOrderPick) return null;
      const perfIds = perfsOf(set, g, token);
      // 2日以上の公演の全部の曲は、どの日のことか決めない（何日目と言われたときだけ。曲の位置〈最後・1曲目〉は、全部の日で同じときだけ答える）
      if (perfIds === null || perfIds.length !== 1) return null;
      return { type: "song", ids: uniq(perfIds.flatMap((id) => g.perfs.get(id).items.filter((item) => item.form !== "other").map((item) => item.songId))) };
    }
    case "position": {
      const perfIds = perfsOf(set, g, token);
      if (perfIds === null || !perfIds.length) return null;
      const m = token.m;
      const sectionWord = m[2] ?? m[9] ?? null;
      const section = !sectionWord ? null : /本編|ほんぺん/.test(sectionWord) ? "main" : /だぶる|w/.test(sectionWord) ? "double-encore" : "encore";
      const where = m[4] ?? null;
      const pickIn = (perfId) => {
        const items = g.perfs.get(perfId).items.filter((item) => item.form !== "other" && (!section || item.section === section));
        if (!where) return items.map((item) => item.songId);
        if (/最後|らすと/.test(where)) return items.length ? [items[items.length - 1].songId] : [];
        const n = /^(最初|1曲目|一曲目|頭)$/.test(where) ? 1 : Number(m[5]);
        // 区切りの無い「N曲目」は、曲順の番号（Overture の 0 は数えない）
        if (!section && m[5]) return g.perfs.get(perfId).items.filter((item) => item.order === n).map((item) => item.songId);
        return items[n - 1] ? [items[n - 1].songId] : [];
      };
      const lists = perfIds.map(pickIn);
      if (lists.some((list) => !list.length)) return null;
      // 2つ以上の公演（どの日か決まっていない）：位置の答えが全部の日で同じときだけ（全部の曲は、組〈両方・差〉のときだけ）
      if (lists.length > 1) {
        if (!where) return null;
        const first = lists[0].join();
        if (!lists.every((list) => list.join() === first)) return null;
      }
      return { type: "song", ids: uniq(lists.flat()) };
    }
    // ---- 型の名詞で移る（決まった1つの関係があるときだけ） ----
    // 「（CM の）5人」：人数が合うときだけ、そのまま
    case "sameCount": return ids.length === Number(token?.m?.[1]) ? { type: "member", ids: ids.slice() } : null;
    case "cmCast": {
      const soloOnly = ctx.cmSoloOnly || /個人|ひとり/.test(token?.m?.[0] ?? "");
      const list = ids.map((name) => g.brands.get(name)).filter(Boolean);
      // グループ名義で出演者の記録が無い CM がある：個人だけを聞かれていなければ、誰が出たか決めない
      if (!soloOnly && list.some((brand) => brand.hasGroup && !brand.groupMemberIds.length)) return null;
      return { type: "member", ids: uniq(list.flatMap((brand) => (soloOnly ? brand.memberIds : brand.memberIds.concat(brand.groupMemberIds)))) };
    }
    case "cmBrands": return { type: "brand", ids: [...g.brands.values()].filter((brand) => ids.some((id) => brand.memberIds.includes(id) || brand.groupMemberIds.includes(id))).map((brand) => brand.name) };
    case "songPerfs": return { type: "perf", ids: uniq(songsOf(ids).flatMap((song) => song.perfIds)) };
    case "showPerfs": return { type: "perf", ids: uniq(ids.flatMap((key) => g.perfsOfShow(key))) };
    case "perfPref": return { type: "pref", ids: uniq(ids.map((id) => g.spots.get(g.perfs.get(id)?.spotId)?.pref).filter(Boolean)) };
    case "spotPref": return { type: "pref", ids: uniq(ids.map((id) => g.spots.get(id)?.pref).filter(Boolean)) };
    case "prefSpots": return { type: "spot", ids: uniq(ids.flatMap((pref) => g.spotsOfPref.get(pref) ?? [])) };
    case "showVenues": return { type: "spot", ids: uniq(ids.flatMap((key) => g.shows.get(key)?.venueIds ?? [])) };
    case "perfVenues": return { type: "spot", ids: uniq(ids.map((id) => g.perfs.get(id)?.spotId).filter(Boolean)) };
    default: return null;
  }
}
// 組（2つ以上の名前）から1段たどる：名前ごとにたどって、組み合わせ方（両方・どちらか・差・片方だけ）でまとめる
function followParts(edge, source, g, ctx, token) {
  const outs = source.parts.map((part) => follow(edge, { type: source.type, ids: part, day: source.day ?? null }, g, ctx, token));
  if (outs.some((out) => !out) || outs.some((out) => out.type !== outs[0].type) || outs[0].type === "date" || outs[0].type === "value") return null;
  const lists = outs.map((out) => out.ids);
  let ids;
  if (source.mode === "both") ids = lists[0].filter((id) => lists.every((list) => list.includes(id)));
  else if (source.mode === "any") ids = uniq(lists.flat());
  else if (source.mode === "diff") ids = lists[0].filter((id) => !lists.slice(1).some((list) => list.includes(id)));
  else if (source.mode === "xor") ids = uniq(lists.flat()).filter((id) => lists.filter((list) => list.includes(id)).length === 1);
  else return null;
  return { type: outs[0].type, ids };
}
function dateSet(values) {
  const list = values.filter(Boolean);
  return list.length ? { type: "date", ids: list.map((value) => value.date), values: list } : null;
}
// ライブ（まとまり）の公演：何日目と聞かれたら、その日だけ。2つ以上のライブに当たるとき（「パシフィコのライブ」）は、どれか決めない（null）
function perfsOf(set, g, token) {
  if (set.type === "perf") return set.ids.filter((id) => g.perfs.has(id));
  if (set.ids.length !== 1) return null;
  const day = set.day ?? null;
  return set.ids.flatMap((key) => {
    const perfIds = g.shows.get(key)?.perfIds ?? [];
    if (!day) return perfIds;
    const index = day === -1 ? perfIds.length - 1 : day - 1;
    return perfIds[index] ? [perfIds[index]] : [];
  });
}
// 型の名詞で移るときの決まった関係（無ければ移れない）
const BRIDGES = {
  "spot>pref": "spotPref",
  "pref>spot": "prefSpots",
  "show>spot": "showVenues",
  "perf>spot": "perfVenues",
  "work>song": "workSongs",
  "show>song": "setlist",
  "song>perf": "songPerfs",
  "show>perf": "showPerfs",
  "perf>pref": "perfPref",
  "perf>song": "setlist",
};
function bridge(set, toType, g, ctx, token) {
  if (set.type === toType) return set;
  const edge = BRIDGES[`${set.type}>${toType}`];
  return edge ? follow(edge, set, g, ctx, token) : null;
}
function intersect(a, b) {
  const keep = new Set(b.ids);
  return { ...a, ids: a.ids.filter((id) => keep.has(id)), values: a.values?.filter((value) => keep.has(value.date)) };
}
function dateOf(type, id, g) {
  if (type === "song") return g.songs.get(id)?.date ?? null;
  if (type === "perf") return g.perfs.get(id)?.date ?? null;
  if (type === "show") return g.shows.get(id)?.startDate ?? null;
  if (type === "work") return [...(g.songsOfWork.get(id) ?? [])].map((songId) => g.songs.get(songId)?.date).filter(Boolean).sort()[0] ?? null;
  return null;
}
function applyPick(def, set, g) {
  if (!def.on.includes(set.type) || !set.ids.length) return null;
  let key;
  if (def.pick === "minBirthday" || def.pick === "maxBirthday") key = (id) => g.members.get(id)?.birthday ?? null;
  else key = (id) => dateOf(set.type, id, g);
  const dated = set.ids.map((id) => ({ id, value: key(id) })).filter((entry) => entry.value);
  if (dated.length !== set.ids.length) return null;
  dated.sort((a, b) => String(a.value).localeCompare(String(b.value)));
  const want = def.pick === "maxDate" || def.pick === "maxBirthday" ? dated[dated.length - 1].value : dated[0].value;
  return { ...set, ids: dated.filter((entry) => entry.value === want).map((entry) => entry.id) };
}
function applyFilter(def, set, g, ctx, token) {
  const table = { song: g.songs, member: g.members, spot: g.spots }[def.on];
  if (!table) return null;
  return { ...set, ids: set.ids.filter((id) => table.has(id) && def.test(g, table.get(id), token.m, ctx)) };
}

// ---- 式を組み立てて、たどる ----
function run(tokens, g, ctx, seed) {
  let cur = seed ? { ...seed } : null;
  let pendingAnchor = null;
  const deferredFilters = [];
  const deferredPicks = [];
  const anchorIds = new Map();
  const steps = [];
  let relations = 0;
  let conditions = 0;
  let combos = 0;
  let picks = 0;
  let asked = null;
  let exclude = [];
  const settle = () => {
    if (!cur) return;
    for (let i = deferredFilters.length - 1; i >= 0; i -= 1) {
      if (deferredFilters[i].def.on !== cur.type) continue;
      const [token] = deferredFilters.splice(i, 1);
      cur = applyFilter(token.def, cur, g, ctx, token);
      steps.push({ what: `条件：${stepName(token)}`, set: cur });
    }
    for (let i = 0; i < deferredPicks.length; i += 1) {
      if (!deferredPicks[i].def.on.includes(cur.type)) continue;
      const [token] = deferredPicks.splice(i, 1);
      i -= 1;
      const picked = applyPick(token.def, cur, g);
      if (!picked) return false;
      cur = picked;
      steps.push({ what: `選ぶ：${stepName(token)}`, set: cur });
    }
    return true;
  };
  for (const token of tokens) {
    if (token.kind === "anchor") {
      let set = { type: token.type, ids: token.ids.slice(), day: token.day ?? null, parts: token.parts ?? null, mode: token.mode ?? null };
      // 1つのライブの日ごと（「2日間、どっちの日も」「初日はやったのに2日目では」）：日ごとの公演を組にする
      if (token.splitPerfs && token.type === "show" && token.ids.length === 1) {
        const all = g.perfsOfShow(token.ids[0]);
        const perfIds = token.dayOrder ? token.dayOrder.map((day) => all[day === -1 ? all.length - 1 : day - 1]) : all;
        if (perfIds.length < 2 || perfIds.some((id) => !id) || new Set(perfIds).size !== perfIds.length) return null;
        set = { type: "perf", ids: perfIds.slice(), parts: perfIds.map((id) => [id]), mode: token.splitPerfs };
      }
      anchorIds.set(token.type, [...(anchorIds.get(token.type) ?? []), ...token.ids]);
      // 組み合わせ（両方・どちらか・差）は条件の1つ
      if (set.parts) {
        conditions += 1;
        combos += 1;
      }
      if (!cur) {
        cur = set;
        steps.push({ what: "名前", set: cur, anchor: true });
        if (settle() === false) return null;
      } else if (pendingAnchor) return null;
      else pendingAnchor = { set, token };
      continue;
    }
    if (token.kind === "rel") {
      let source = pendingAnchor?.set ?? cur;
      // 名前の無い質問で、前に条件（「表題曲の」「A型で」）があれば、その型の全体を条件で絞ったところから始める
      if (!source) {
        const typed = deferredFilters.find((entry) => token.def.edges[entry.def.on]);
        if (!typed) return null;
        cur = universe(typed.def.on, g);
        steps.push({ what: `${TYPE_LABEL[cur.type]}の全体`, set: cur, universe: true });
        if (settle() === false) return null;
        source = cur;
      }
      let edge = token.def.edges[source.type];
      if (!edge) {
        // 型が合わないときは、決まった関係で型をそろえてからたどる（「13thシングルに入ってる曲を歌ってる子」：作品→曲→人）
        const viaType = Object.keys(token.def.edges).find((type) => BRIDGES[`${source.type}>${type}`]);
        const moved = viaType ? bridge(source, viaType, g, ctx, token) : null;
        if (!moved || source.parts) return null;
        if (pendingAnchor) pendingAnchor.set = moved;
        else cur = moved;
        if (settle() === false) return null;
        source = pendingAnchor?.set ?? cur;
        edge = token.def.edges[source.type];
        if (!edge) return null;
      }
      ctx.pendingOrderPick = deferredPicks.some((entry) => ["first", "oldest", "newest"].includes(entry.def.name));
      const out = source.parts ? followParts(edge, source, g, ctx, token) : follow(edge, source, g, ctx, token);
      if (!out) return null;
      if (out.exclude) exclude = exclude.concat(out.exclude);
      relations += 1;
      // 関係の言葉の中の条件（「個人で出た」）
      if (/個人|ひとりで/.test(token.m?.[0] ?? "") && token.def.name === "cm") conditions += 1;
      if (pendingAnchor) {
        // 名前から作った集まりと、今の集まりを重ねる（型が違えば、決まった関係で型をそろえる）
        const aligned = bridge(cur, out.type, g, ctx, token);
        if (!aligned) return null;
        cur = intersect(aligned, out);
        steps.push({ what: `${describeSet(pendingAnchor.set, g)}の${stepName(token)}`, set: cur, rel: token.def.name });
        pendingAnchor = null;
      } else {
        cur = out;
        steps.push({ what: stepName(token), set: cur, rel: token.def.name });
      }
      if (settle() === false) return null;
      continue;
    }
    if (token.kind === "filter") {
      conditions += 1;
      if (cur && cur.type === token.def.on && !pendingAnchor) {
        cur = applyFilter(token.def, cur, g, ctx, token);
        steps.push({ what: `条件：${stepName(token)}`, set: cur });
      } else deferredFilters.push(token);
      continue;
    }
    if (token.kind === "pick") {
      conditions += 1;
      picks += 1;
      if (cur && token.def.on.includes(cur.type) && !pendingAnchor) {
        const picked = applyPick(token.def, cur, g);
        if (!picked) return null;
        cur = picked;
        steps.push({ what: `選ぶ：${stepName(token)}`, set: cur });
      } else deferredPicks.push(token);
      continue;
    }
    if (token.kind === "noun") {
      const type = token.def.type;
      if (pendingAnchor) {
        // 名前のすぐ後ろの名詞（「8周年ツアーの会場」）：名前の集まりを名詞の型にそろえてから、今の集まりと重ねる
        const fromAnchor = bridge(pendingAnchor.set, type, g, ctx, token);
        const aligned = cur ? bridge(cur, type, g, ctx, token) : null;
        if (!fromAnchor || !aligned) return null;
        cur = intersect(aligned, fromAnchor);
        relations += 1;
        steps.push({ what: `${describeSet(pendingAnchor.set, g)}の${TYPE_LABEL[type]}`, set: cur });
        pendingAnchor = null;
      } else if (!cur) {
        // その型の全体から始める（条件で絞る質問）
        cur = universe(type, g, token);
        if (!cur) return null;
        steps.push({ what: `${TYPE_LABEL[type]}の全体`, set: cur, universe: true });
      } else if (cur.type !== type) {
        const edgeName = BRIDGES[`${cur.type}>${type}`];
        const moved = cur.parts ? (edgeName ? followParts(edgeName, cur, g, ctx, token) : null) : bridge(cur, type, g, ctx, token);
        if (!moved) {
          // 人の集まりのあとの「曲」・曲の集まりのあとの「人」は関係の言葉が要る（どの関係か決まらない）
          return null;
        }
        // 型の名詞で移るだけ（「〜の公演の会場」）は、1段とは数えない（今のエンジンが得意な言い方）
        cur = moved;
        steps.push({ what: TYPE_LABEL[type], set: cur });
      }
      if (token.def.venue && cur?.type === "spot") cur = { ...cur, ids: cur.ids.filter((id) => g.spots.get(id)?.venue) };
      if (settle() === false) return null;
      continue;
    }
    if (token.kind === "ask") {
      asked = asked ?? token.def.want;
    }
    if (token.kind === "mod") {
      ctx.cmSoloOnly = true;
      conditions += 1;
    }
  }
  if (pendingAnchor) return null;
  // 名詞の無い質問（「ソロ曲をまだ持ってない現役メンバーは誰？」）：条件が全部同じ型なら、その型の全体を条件で絞る
  if (!cur && deferredFilters.length && deferredFilters.every((token) => token.def.on === deferredFilters[0].def.on)) {
    cur = universe(deferredFilters[0].def.on, g);
    if (cur) steps.push({ what: `${TYPE_LABEL[cur.type]}の全体`, set: cur, universe: true });
  }
  if (settle() === false || deferredFilters.length || deferredPicks.length) return null;
  if (!cur) return null;
  // 聞いていることの型へ、決まった関係で移る（公演→会場→県：「その会場って何県？」）
  if (asked && !asked.includes(cur.type) && !asked.includes("count")) {
    for (const want of asked) {
      let moved = cur.type === "perf" && want === "pref" ? follow("perfPref", cur, g, ctx, null) : bridge(cur, want, g, ctx, null);
      if (moved && moved.type === want) {
        cur = moved;
        steps.push({ what: TYPE_LABEL[want], set: cur });
        break;
      }
    }
  }
  // 「ほかに」「同じ年に出たほかの曲」：始めの名前（同じ型）を答えから除く
  if (exclude.length) cur = { ...cur, ids: cur.ids.filter((id) => !exclude.includes(id)) };
  return { cur, steps, relations, conditions, combos, picks, asked, anchorIds };
}
function universe(type, g) {
  if (type === "song") return { type, ids: [...g.songs.keys()] };
  if (type === "member") return { type, ids: [...g.members.keys()] };
  return null;
}

// ---- 答えの文 ----
function labelOf(type, id, g) {
  if (type === "member") return g.members.get(id)?.name ?? id;
  if (type === "song") return `「${g.songs.get(id)?.title ?? id}」`;
  if (type === "spot") return g.spots.get(id)?.name ?? id;
  if (type === "pref") return id;
  if (type === "show") return g.shows.get(id)?.title ?? id;
  if (type === "perf") {
    const perf = g.perfs.get(id);
    return perf ? `${g.shows.get(perf.showKey)?.title ?? ""}（${fmtDate(perf.date)}・${perf.venue ?? ""}）` : id;
  }
  if (type === "work") {
    const m = /^(single|album)-(\d+)$/.exec(id);
    const titleSong = (g.songsOfWork.get(id) ?? []).map((songId) => g.songs.get(songId)).find((song) => song?.category === "表題曲");
    return m ? `${Number(m[2])}枚目の${m[1] === "album" ? "アルバム" : "シングル"}${titleSong ? `「${titleSong.title}」` : ""}` : id;
  }
  return id;
}
function describeSet(set, g, limit = 4) {
  if (set.type === "date") return set.values.map((value) => `${value.of}：${fmtDate(value.date)}`).join("・");
  const labels = set.ids.map((id) => labelOf(set.type, id, g));
  return labels.length > limit ? `${TYPE_LABEL[set.type]}${labels.length}件` : labels.join("・");
}

// 会話の始めの指す言葉（「その人の」「その曲の」「そこ」）→ 前の答え
const POINTER = /^(じゃあ|では|で)?(その|この|さっきの)(曲|歌|人|子|めんばー|場所|県|会場|らいぶ|公演)(の|で|が|は|って|を|に)?|^(じゃあ|では|で)?(そこ|それ)(の|で|が|は|って|を|に)?/;
function seedFromConversation(loose, conversation, g) {
  const m = POINTER.exec(loose);
  if (!m || !conversation) return null;
  const noun = m[3] ?? null;
  const last = conversation.formulaLast ?? null;
  // 前の答えの人・曲。無ければ会話の話題（名前で聞いた人・曲）
  const subject = conversation.subject ?? null;
  let memberIds = conversation.lastAnswerMemberIds?.length ? conversation.lastAnswerMemberIds : [conversation.lastAnswerMemberId].filter(Boolean);
  if (!memberIds.length && subject?.kind === "member") memberIds = subject.ids ?? [];
  let songIds = conversation.lastAnswerSongId ? [conversation.lastAnswerSongId] : conversation.lastResultSet?.type === "song" ? conversation.lastResultSet.items.map((item) => item.songId ?? item.id) : [];
  if (!songIds.length && subject?.kind === "song") songIds = subject.ids ?? [];
  let set = null;
  // 「その人」「その曲」は1人・1曲のときだけ（2人以上・2曲以上の答えのあとは、どれを指すか決めない）
  if (/人|子|めんばー/.test(noun ?? "")) set = memberIds.length === 1 ? { type: "member", ids: memberIds } : null;
  else if (/曲|歌/.test(noun ?? "")) set = songIds.length === 1 ? { type: "song", ids: songIds } : null;
  else if (/場所|会場/.test(noun ?? "")) set = last?.type === "spot" ? last : null;
  else if (noun === "県") set = last?.type === "pref" ? last : null;
  else if (!noun) set = last && ["spot", "pref"].includes(last.type) ? last : null;
  if (!set || !set.ids.length) return null;
  return { set: { type: set.type, ids: set.ids.filter((id) => (set.type === "song" ? g.songs.has(id) : set.type === "member" ? g.members.has(id) : true)) }, length: m[0].length };
}

// テスト・調べる道具用：文を語に分けた結果（語の種類と、読めなかった言葉）
export function scanFormulaForTest(parsed, raw = "") {
  const scanned = scan(parsed.loose ?? "", parsed, raw);
  return scanned ? { tokens: scanned.tokens.map((token) => ({ kind: token.kind, name: token.def?.name ?? token.type ?? token.def?.type ?? null, ids: token.ids ?? null })), leftover: scanned.leftover } : null;
}

// ---- 入口 ----
// 返り値：null（式に読めない・答えない）／ { answer:{…今のエンジンの答えと同じ形の欄}, shape }
export function answerByFormula(parsed, { today = null, conversation = null, raw = "" } = {}) {
  const g = getQaGraph();
  let loose = parsed.loose ?? "";
  const seed = seedFromConversation(loose, conversation, g);
  // 指す言葉で始まるのに、前の答えから1つに決められないときは答えない（全体から始めない）
  if (!seed && (POINTER.test(loose) || /^(じゃあ|では|で)?(その|この|あの|それ|これ|そこ|さっき)/.test(loose))) return null;
  // 「そのうち〜」「その中で〜」は前の一覧から選ぶ質問。一覧を持っているときは、今のエンジンの一覧の続きに任せる
  if (conversation?.lastResultSet && /^(そのうち|その中|そのなか|この中|このなか|そこから|その一覧)/.test(loose)) return null;
  // 指す言葉の部分は、名前の代わりに前の答えを使う（その部分は読んだことにする）
  const offset = seed ? seed.length : 0;
  const scanned = scan(loose, parsed, raw);
  if (!scanned) return null;
  const tokens = scanned.tokens.filter((token) => token.start >= offset);
  if (scanned.tokens.some((token) => token.start < offset && token.end > offset)) return null;
  // 前の指す言葉の中の言葉（「その人」の「人」）は数えない
  const leftover = scanned.leftover.filter((word) => !(offset && loose.slice(0, offset).includes(word) && !loose.slice(offset).includes(word)));
  if (leftover.length) return null;
  // 条件の言葉で終わる質問（「公式に確認されてる？」「ライブで歌われたことある？」）は、当てはまるかを聞く質問（一覧を聞いていない）
  const contentTokens = tokens.filter((token) => token.kind !== "ask");
  const lastToken = contentTokens[contentTokens.length - 1];
  if (lastToken?.kind === "filter" && !tokens.some((token) => token.kind === "ask" && token.start > lastToken.start) && !/^(の|もの|曲|人)?(は|って|を|全部|ぜんぶ|教えて|挙げて|あげて|だけ)/.test(loose.slice(lastToken.end))) return null;
  const ctx = makeContext(g, today);
  // 「個人で」などは、どこに書いてあっても CM の関係に使う（関係より後ろに書かれることがある）
  if (tokens.some((token) => token.kind === "mod")) ctx.cmSoloOnly = true;
  const out = run(tokens, g, ctx, seed?.set ?? null);
  if (!out) return null;
  const { cur, steps, relations, conditions, combos, picks } = out;
  // 1段だけの質問・条件だけの質問は、今のエンジンに任せる（今のエンジンの方が言い方に強い）
  // 前の答えから始める質問（「その曲のセンターは？」）は、今のエンジンの続きの読み方が強いので、前の答え＋1段だけなら任せる
  const hops = relations + combos;
  if (!(hops >= 2 || (hops >= 1 && conditions >= 1) || conditions >= 2)) return null;
  // 曲を条件だけで絞る質問（「2025年以降に出た表題曲は？」）は、今のエンジンの条件の読み方に任せる（関係・選び方・組み合わせが無いとき）
  if (!hops && !picks && cur.type === "song") return null;
  if (!cur.ids.length) return null;
  // 作品（CD）・ブランドで終わる答えは、今のエンジンの方が続きの答え（表題曲・売上・CM の一覧）を持っているので任せる
  if (cur.type === "work" || cur.type === "brand") return null;
  // 答えの型と、聞いていること
  const asked = out.asked;
  if (asked) {
    if (asked.includes("count")) {
      if (!["song", "member", "spot", "show", "perf"].includes(cur.type)) return null;
    } else if (!asked.includes(cur.type) && !(asked.includes("spot") && cur.type === "perf")) return null;
  } else if ((cur.type === "date" || cur.type === "value") && !(lastToken?.kind === "rel" && ["mvDate", "release", "birthday", "color"].includes(lastToken.def.name))) return null;
  return { answer: buildAnswer(cur, steps, g, asked, loose), shape: `${steps.length}:${cur.type}`, program: { tokens, seed: seed?.set ?? null } };
}

// ---- 会話：前の式を使い直す（R29） ----
// 前のターンを式で答えたあと、次の質問が
//  A) 条件・選び方だけ（「じゃあ2023年以降だけ」「年上のほうは？」「その中で表題曲は？」）→ 前の式に足して（同じ種類の選び方は入れかえて）たどり直す
//  B) 名前を1つだけ言いかえる（「野口衣織だったら？」「じゃあ劇薬中毒は？」）→ 前の式の同じ型の名前を入れかえて、たどり直す
// のどちらかなら答える。どちらでもなければ null（今の続きの読み方に任せる）
const FOLLOW_FILLER = /(たら|ら$|^ら|じゃあ|じゃ|では|それなら|なら|だったら|の場合|にしたら|に変えたら|に変えて|でも|は|って|の方|のほう|ほう|だけ|だと|その中で|そのうち|その中から|そこから|さらに|に絞って|絞って|だけにして|にして|教えて|は何|はどう|どう|ですか|\?|？)/g;
const PICK_GROUP = { first: "date", newest: "date", oldest: "date", youngest: "age", eldest: "age" };
export function answerFormulaFollowUp(parsed, program, { today = null, raw = "" } = {}) {
  if (!program?.tokens?.length) return null;
  const g = getQaGraph();
  const loose = parsed.loose ?? "";
  const scanned = scan(loose, parsed, raw);
  if (!scanned || !scanned.tokens.length) return null;
  const leftover = scanned.leftover.map((word) => word.replace(FOLLOW_FILLER, "")).filter(Boolean);
  if (leftover.length) return null;
  const fresh = scanned.tokens.filter((token) => token.kind !== "ask");
  if (!fresh.length) return null;
  let tokens = program.tokens.slice();
  let note;
  if (fresh.every((token) => token.kind === "filter" || token.kind === "pick")) {
    // A：条件・選び方を足す（同じ種類の選び方・同じ条件は入れかえる）
    fresh.forEach((token) => {
      if (token.kind === "pick") tokens = tokens.filter((old) => !(old.kind === "pick" && PICK_GROUP[old.def.name] === PICK_GROUP[token.def.name]));
      else tokens = tokens.filter((old) => !(old.kind === "filter" && old.def.name === token.def.name));
    });
    const end = Math.max(...tokens.map((token) => token.end)) + 1;
    tokens = tokens.concat(fresh.map((token, index) => ({ ...token, start: end + index, end: end + index + 1 })));
    note = "前の質問の式に、条件を足して（入れかえて）たどり直しました。";
  } else if (fresh.length === 1 && fresh[0].kind === "anchor" && !fresh[0].parts) {
    // B：名前を1つ言いかえる
    const same = tokens.filter((token) => token.kind === "anchor" && token.type === fresh[0].type);
    if (same.length !== 1) return null;
    tokens = tokens.map((token) => (token === same[0] ? { ...token, ids: fresh[0].ids.slice(), label: fresh[0].label, day: fresh[0].day ?? null } : token));
    note = "前の質問の式の名前を入れかえて、たどり直しました。";
  } else return null;
  const ctx = makeContext(g, today);
  const out = run(tokens, g, ctx, program.seed ?? null);
  if (!out || !out.cur.ids.length) return null;
  const asked = scanned.tokens.find((token) => token.kind === "ask")?.def.want ?? out.asked;
  if (asked && !asked.includes("count") && !asked.includes(out.cur.type)) return null;
  const answer = buildAnswer(out.cur, out.steps, g, asked, loose);
  return { answer: { ...answer, contextNote: note }, shape: `follow:${out.steps.length}:${out.cur.type}`, program: { tokens, seed: program.seed ?? null } };
}

function buildAnswer(cur, steps, g, asked, loose = "") {
  // 途中の集まりが2つ以上のときは数だけ書く（条件で外れた名前を、答えの文に混ぜない）
  const shown = steps.filter((step) => !step.universe);
  const path = shown.map((step, index) => `${step.what}→${index < shown.length - 1 && (step.set.ids ?? []).length > 1 ? `${TYPE_LABEL[step.set.type]}${step.set.ids.length}件` : describeSet(step.set, g)}`).join("／");
  const evidenceLabels = new Set(["関係の表（曲・人・公演・聖地の記録を id でつないだもの）"]);
  const count = asked?.includes("count");
  let text;
  const fields = {};
  if (cur.type === "value") {
    text = `${cur.values.map((value) => `${value.of}は${value.value}`).join("、")}です。`;
  } else if (cur.type === "date") {
    const dates = uniq(cur.values.map((value) => value.date));
    text = dates.length === 1 ? `${fmtDate(dates[0])}です（${cur.values.map((value) => value.of).join("・")}）。` : `${cur.values.map((value) => `${value.of}は${fmtDate(value.date)}`).join("、")}です。`;
    fields.answerDate = dates[0];
  } else {
    const labels = cur.ids.map((id) => labelOf(cur.type, id, g));
    const lastStep = steps[steps.length - 1];
    const before = steps[steps.length - 2]?.set;
    // 1人の出身（「〜でセンターだった人って、どこの出身？」）は、誰の出身かを文に書く
    const whose = cur.type === "pref" && lastStep?.rel === "birthplace" && before?.type === "member" && before.ids.length === 1 && !count ? labelOf("member", before.ids[0], g) : null;
    text = whose ? `${whose}の出身は${labels.join("・")}です。` : count ? `${labels.length}${cur.type === "member" ? "人" : cur.type === "song" ? "曲" : "件"}です：${labels.join("・")}。` : `${labels.join("・")}です。`;
    if (cur.type === "member") {
      fields.answerMemberIds = cur.ids.slice();
      if (cur.ids.length === 1) fields.answerMemberId = cur.ids[0];
      // 一覧として残す（「その中で年上は？」「その人たちの出身は？」で使えるように）
      if (cur.ids.length > 1) fields.resultSet = makeResultSet("member", "式でたどったメンバー", memberItems(cur.ids.map((id) => MEMBERS.find((member) => member.id === id)).filter(Boolean)), "given");
    }
    if (cur.type === "song") {
      const items = songItems(cur.ids.map((id) => getSongById(id)).filter(Boolean)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
      fields.resultSet = makeResultSet("song", "式でたどった曲", items, "asc");
      if (cur.ids.length === 1) fields.answerSongId = cur.ids[0];
    }
    if (cur.type === "work" && cur.ids.length === 1) fields.subjectWorkId = cur.ids[0];
    if (cur.type === "spot") evidenceLabels.add("聖地巡礼のデータ（場所・MV の場面）");
    if (cur.type === "perf" || cur.type === "show") evidenceLabels.add("ライブの記録・セットリスト");
  }
  if (steps.some((step) => step.set.type === "spot")) evidenceLabels.add("聖地巡礼のデータ（場所・MV の場面）");
  if (steps.some((step) => ["show", "perf"].includes(step.set.type))) evidenceLabels.add("ライブの記録・セットリスト");
  // 答えの種類（画面の案内・会話の続きが、ほかの答えと同じに扱えるように）
  const viaMv = steps.some((step) => step.rel === "mvSpot");
  const intent = cur.type === "spot" ? (viaMv ? "mvPlace" : "seichiFormula") : cur.type === "member" ? "memberFormula" : cur.type === "song" ? "songFormula" : cur.type === "date" ? (steps.some((step) => step.rel === "mvDate") ? "mvDateFormula" : steps.some((step) => step.rel === "birthday") ? "memberBirthdayFormula" : "releaseFormula") : cur.type === "pref" ? "memberBirthplaceFormula" : cur.type === "show" || cur.type === "perf" ? "liveFormula" : cur.type === "value" ? "memberValueFormula" : "workFormula";
  return {
    status: "answer",
    intent,
    text,
    details: [`参考：たどった記録　${path}`, ...(/うまれ|生まれ/.test(loose) && steps.some((step) => step.rel === "birthplace") ? [BIRTHPLACE_NOTE] : [])],
    // 根拠の欄：答えに当てた条件・たどった関係（名前・全体の行は除く）
    checks: steps.filter((step) => !step.anchor && !step.universe).map((step) => step.what),
    evidence: [...evidenceLabels].map((label) => ({ label, checkedAt: null, urls: [] })),
    formulaResult: { type: cur.type, ids: cur.ids.slice() },
    guarded: true,
    ...fields,
  };
}
