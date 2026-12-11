// 質問AI R30：前の答えの一覧（人・曲・作品）の中で、値を比べて選ぶ（2026-12-07 v442 qa-r30 新設）。DOM に触れない。
//
// 例：「その3人のうち身長がいちばん高いのは誰？」「その2人だと、生まれたのが早いのはどっち？」「その2曲で先に世に出たのはどっち？」
//     「そのうち誕生日があとなのは？」「その中でいちばん最近出た曲は？」
// 使うとき：質問が前の一覧を指していて（その中・そのうち・その2人・どっち）、比べる値（身長・生まれ・加入・発売）と向き（高い・早い・新しい…）を読めて、
//           今までの答え方が一覧の中から1つ（同点なら全部）を選べなかったとき（js/qaEngine.js の answerQuestion が呼ぶ）。
// 値はデータの欄だけ（members の heightCm・birthday・joinDate、songs の releaseDate、作品の発売日）。値が無い項目があれば答えない。
import { MEMBERS } from "./data/members.js";
import { SONGS } from "./data/songs.js";
import { makeResultSet } from "./qaResultSet.js";

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const POINTS = /その(\d+|[二三四五六七八九])(人|曲|作|つ|枚)|その中|そのなか|そのうち|この中|このうち|その(人|子|曲)たち|(その|この)?(2|二)人(で|だと|の中|のうち)|どっち|どちら/;
const formatDate = (iso) => {
  const [y, m, d] = String(iso ?? "").split("-").map(Number);
  return y && m && d ? `${y}年${m}月${d}日` : String(iso ?? "");
};

// 比べる値と向き。max：大きい値（新しい日付・高い身長）を選ぶか
const MEMBER_RULES = [
  { re: /(身長|背)(が|の)?.{0,6}(高|大き|いちばん上)|いちばん(背が)?高い|のっぽ/, key: "heightCm", max: true, label: "身長がいちばん高い", show: (m) => `${m.heightCm}cm` },
  { re: /(身長|背)(が|の)?.{0,6}(低|小さ)|いちばん(背が)?低い|小柄/, key: "heightCm", max: false, label: "身長がいちばん低い", show: (m) => `${m.heightCm}cm` },
  { re: /年上|年長|最年長|(生まれ|誕生日|生年月日)(が|た|の)?(の|が)?.{0,4}(早|先|前|古)|(年齢|歳)が(上|高)/, key: "birthday", max: false, label: "生まれがいちばん早い（年上）", show: (m) => `${formatDate(m.birthday)}生まれ` },
  { re: /年下|最年少|若い|(生まれ|誕生日|生年月日)(が|た|の)?(の|が)?.{0,4}(遅|あと|後|新し)|(年齢|歳)が(下|低)/, key: "birthday", max: true, label: "生まれがいちばん遅い（年下）", show: (m) => `${formatDate(m.birthday)}生まれ` },
  { re: /加入(が|した|の)?.{0,4}(早|先|前)/, key: "joinDate", max: false, label: "加入がいちばん早い", show: (m) => `${formatDate(m.joinDate)}加入` },
  { re: /加入(が|した|の)?.{0,4}(遅|あと|後)/, key: "joinDate", max: true, label: "加入がいちばん遅い", show: (m) => `${formatDate(m.joinDate)}加入` },
];
const EXTRA_ASK = /並べ|順(に|番|で)|より(前|後|あと)|以降|以前|から(あと|後)|年(から|まで|より|以降|以前)|だけ|何番目|何歳|離れ|差|出身|歌って|歌う|センター|ロケ地|撮影|公式|推定|収録|[「『]/;
const RELEASE_WORD = /(発売|リリース|配信|世に出|出た|出され|発表|出し)/;
const SONG_RULES = [
  { re: /(先に|早く|最初に|いちばん古|一番古|古い|前に|先|早)/, max: false, label: "いちばん先に出た" },
  { re: /(あとに|後に|遅く|いちばん新し|一番新し|新しい|最近|最後に|後)/, max: true, label: "いちばん新しく出た" },
];

// 前の一覧（resultSet か、前の答えの人）。{ type: "member"|"song", ids }
function listOf(prevSet, prevMemberIds) {
  if (prevSet?.items?.length >= 2) {
    // 【v445 qa】作品（CD）の一覧は、一覧の日付（発売日）で比べる
    if (prevSet.type === "work") return prevSet.items.every((item) => /^\d{4}-\d{2}-\d{2}$/.test(String(item.date ?? ""))) ? { type: "work", ids: prevSet.items.map((item) => item.id), items: prevSet.items } : null;
    const type = prevSet.type === "member" ? "member" : prevSet.type === "song" ? "song" : null;
    if (!type) return null;
    const ids = prevSet.items.map((item) => item.songId ?? item.id).filter((id) => (type === "member" ? MEMBER_BY_ID.has(id) : SONG_BY_ID.has(id)));
    return ids.length === prevSet.items.length ? { type, ids } : null;
  }
  if ((prevMemberIds ?? []).length >= 2) return { type: "member", ids: prevMemberIds.filter((id) => MEMBER_BY_ID.has(id)) };
  return null;
}

function pick(ids, valueOf, max) {
  const values = ids.map((id) => ({ id, value: valueOf(id) }));
  if (values.some((row) => row.value == null || row.value === "")) return null;
  const best = values.reduce((acc, row) => (acc == null || (max ? row.value > acc : row.value < acc) ? row.value : acc), null);
  return values.filter((row) => row.value === best).map((row) => row.id);
}

const EVIDENCE_MEMBER = { label: "メンバーのプロフィール（公式サイト）", checkedAt: null, urls: [] };
const EVIDENCE_SONG = { label: "楽曲データ（作品・発売日）", checkedAt: null, urls: [] };

// prevSet：前の答えの一覧（conversation.lastResultSet を、今の質問を答える前に取っておいたもの）
export function answerListCompare(rawText, { prevSet = null, prevMemberIds = [] } = {}) {
  const text = String(rawText ?? "").normalize("NFKC");
  if (!POINTS.test(text)) return null;
  const list = listOf(prevSet, prevMemberIds);
  if (!list || list.ids.length < 2 || list.ids.length > 15) return null;
  // 「その3人」の数が一覧の数と違えば、指している一覧が違う
  const counted = /その(\d+|[二三四五六七八九])(人|曲|作|つ|枚)/.exec(text);
  const KANJI = { 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  if (counted && (Number(counted[1]) || KANJI[counted[1]]) !== list.ids.length) return null;
  // 一覧の種類と、質問が指す種類（「2曲のうち」なのに前の一覧が人、など）が違えば答えない
  if (list.type === "member" && /曲|シングル|アルバム|作品/.test(text)) return null;
  if (list.type === "song" && /(人|子|メンバー)(の|で|のうち|の中)|誰|だれ/.test(text)) return null;
  // 1つを選ぶだけの質問に限る（並べる・期間で絞る・選んだあとにさらに聞く・別の名前を足す質問は、今までの答え方に任せる）
  if (EXTRA_ASK.test(text)) return null;
  if (list.type === "member") {
    const rule = MEMBER_RULES.find((entry) => entry.re.test(text));
    if (!rule) return null;
    const ids = pick(list.ids, (id) => MEMBER_BY_ID.get(id)?.[rule.key], rule.max);
    if (!ids) return null;
    const names = ids.map((id) => MEMBER_BY_ID.get(id).name);
    return {
      status: "answer",
      intent: "listCompare",
      text: `前の答えの${list.ids.length}人のうち、${rule.label}のは${names.join("と")}です（${ids.map((id) => rule.show(MEMBER_BY_ID.get(id))).join("・")}）。`,
      details: [`前の答えの${list.ids.length}人の${rule.key === "heightCm" ? "身長" : rule.key === "birthday" ? "生年月日" : "加入日"}を比べました（メンバーのデータ）。`],
      evidence: [EVIDENCE_MEMBER],
      answerMemberIds: ids,
      answerMemberId: ids.length === 1 ? ids[0] : null,
      resultSet: ids.length >= 2 ? makeResultSet("member", rule.label, ids.map((id) => ({ type: "member", id, label: MEMBER_BY_ID.get(id).name })), "given") : null,
      sources: ids.map((id) => ({ file: "js/data/members.js", key: id })),
      links: [],
      candidates: [],
      related: [],
      note: null,
    };
  }
  if (!RELEASE_WORD.test(text)) return null;
  const rule = SONG_RULES.find((entry) => entry.re.test(text.replace(RELEASE_WORD, "")) || entry.re.test(text));
  if (!rule) return null;
  if (list.type === "work") {
    if (/(人|子|メンバー)(の|で|のうち|の中)|誰|だれ/.test(text)) return null;
    const byId = new Map(list.items.map((item) => [item.id, item]));
    const ids = pick(list.ids, (id) => byId.get(id)?.date, rule.max);
    if (!ids) return null;
    return {
      status: "answer",
      intent: "listCompare",
      text: `前の答えの${list.ids.length}作品のうち、${list.ids.length === 2 ? rule.label.replace(/^いちばん/, "") : rule.label}のは${ids.map((id) => byId.get(id).label).join("と")}です（${formatDate(byId.get(ids[0]).date)}）。`,
      details: [`前の答えの${list.ids.length}作品の発売日を比べました。`],
      evidence: [{ label: "CD のデータ（作品・発売日）", checkedAt: null, urls: [] }],
      subjectWorkId: ids.length === 1 ? ids[0] : null,
      resultSet: ids.length >= 2 ? makeResultSet("work", rule.label, ids.map((id) => byId.get(id)), "given") : null,
      links: [],
      candidates: [],
      related: [],
      note: null,
    };
  }
  const ids = pick(list.ids, (id) => SONG_BY_ID.get(id)?.releaseDate, rule.max);
  if (!ids) return null;
  const titles = ids.map((id) => `「${SONG_BY_ID.get(id).title}」`);
  return {
    status: "answer",
    intent: "listCompare",
    text: `前の答えの${list.ids.length}曲のうち、${rule.label}のは${titles.join("と")}です（${formatDate(SONG_BY_ID.get(ids[0]).releaseDate)}）。`,
    details: [`前の答えの${list.ids.length}曲の発売日（楽曲データ）を比べました。`],
    evidence: [EVIDENCE_SONG],
    answerSongId: ids.length === 1 ? ids[0] : null,
    resultSet: ids.length >= 2 ? makeResultSet("song", rule.label, ids.map((id) => ({ type: "song", id, songId: id, label: SONG_BY_ID.get(id).title })), "given") : null,
    sources: ids.map((id) => ({ file: "js/data/songs.js", key: id })),
    links: [],
    candidates: [],
    related: [],
    note: null,
  };
}

// 今までの答えが、一覧の中から選べていない答えか（置きかえてよいか）
export function listCompareReplaceable(base, result) {
  if (!base || base.status !== "answer") return true;
  if (/^(unknown|resultFilter|ambiguousReference|unresolvedReference|memberAttributes|memberBirthday|memberHeight|memberUnknownAttribute)$/.test(base.intent ?? "")) return true;
  // 選んだ人・曲が違う答え
  if (result.answerMemberIds && base.answerMemberIds?.length) return base.answerMemberIds.join() !== result.answerMemberIds.join();
  return false;
}
