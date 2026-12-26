// 質問AI：メンバーのセンターの歴史（初センター・初単独センター・初表題曲センター・単独／W・相手・曲数）の答え方（2026-12-14 v448 center 係）。
// 計算は js/centerChart.js の summarizeMemberCenters（songs.js の center・centerType と centerSources.js の根拠）だけを使い、答えを丸暗記しない。
// 例の質問を丸ごと覚えず、「人」「初」「単独・W・複数」「表題曲」「誰と」「曲数・多い」「全員の」「卒業も含めて」の言葉の組み合わせで読む。
// 当てはまらなければ null（今までの答え方へ）。センターの数え方（W を含むか・ソロを含むか・表題曲だけか）は、答えの文に必ず書く。
import { SONGS } from "./data/songs.js";
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { CENTER_SOURCES } from "./data/centerSources.js";
import { summarizeMemberCenters, centerRowTags, centerSongTags, centerNamesLine, memberCenterCountingNote, CENTER_SHAPE_LABELS, CENTER_ESTIMATE_MARK } from "./centerChart.js";
import { quoteTitle } from "./titleQuote.js";

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const MEMBER_ID_BY_NAME = new Map(MEMBERS.map((member) => [member.name, member.id]));

const CENTER = /センター/;
const FIRST = /初めて|はじめて|最初|初(?=(単独|ソロ|W|ダブル|表題|シングル|センター|の))/;
const SINGLE = /単独|ひとりで|一人で|1人で|ソロセンター/;
const MULTI = /W|ダブル|ふたりで|二人で|2人で|複数|一緒に|いっしょに|共同/;
const TITLE = /表題曲|表題|タイトル曲|シングル曲/;
const WITH_WHOM = /誰と|だれと|相手|どの(人|メンバー)と/;
const COUNT = /何曲|曲数|いくつ|何回|回数|多い|少ない|順|ランキング|数/;
const ALL_MEMBERS = /全員|みんな|メンバーごと|それぞれ|各メンバー|歴代(の)?メンバー|一覧/;
const GRADUATE = /卒業|元メンバー|歴代|OG|辞めた|やめた/;
const LIST = /曲|一覧|教えて|どれ|何[？?]?$|は[？?]?$|って[？?]?$|並べ|リスト|全部|だけ|のみ/;
// ライブの立ち位置・交代の経緯・予想は、発売当時のセンターの答え方では答えない（今までの答え方へ）
const NOT_MINE = /(この|その|あの|どの)曲|ライブで|公演で|セトリ|交代|降り|辞め|理由|なぜ|どうして|経緯|思う|予想|次の(シングル|表題曲|曲)|誕生日|出身|身長|何歳|年齢|曲名|作詞|作曲|MV|撮影|会場|コンサート|ツアー|出身|年[、,の]|(とき|時|頃)[、,の]/;

const nameOf = (memberId) => MEMBER_BY_ID.get(memberId)?.name ?? memberId;
const year = (iso) => String(iso ?? "").slice(0, 4);
const jpDate = (iso) => {
  const [y, m, d] = String(iso ?? "").split("-").map(Number);
  return y && m && d ? `${y}年${m}月${d}日` : "";
};

// 質問の言葉から、どの数え方で聞いているか（all／single／multi／title）
function readFilter(raw) {
  if (TITLE.test(raw) && !/表題曲(以外|じゃない|でない|を除)/.test(raw)) return "title";
  if (SINGLE.test(raw)) return "single";
  if (MULTI.test(raw.replace(/WEB|Web|web/g, ""))) return "multi";
  return "all";
}
const FILTER_LABELS = { all: "センター曲", single: "単独センター曲", multi: "W・複数センター曲", title: "表題曲のセンター曲" };
const filterRows = (rows, filter) => rows.filter((row) => filter === "all" || (filter === "single" ? row.shape === "single" : filter === "multi" ? row.shape !== "single" : row.kindKey === "title"));
// 数え方の説明（答えの文の終わりに1回だけ）
const RULE = {
  all: "数え方：発売当時のセンター（Wセンター・複数センターを含む。ソロ曲と「全員」の曲は含めません）",
  single: "数え方：発売当時、センターが1人だった曲（Wセンター・ソロ曲は含めません）",
  multi: "数え方：発売当時、センターが2人以上だった曲（Wセンター・複数センター）",
  title: "数え方：シングルの表題曲で、発売当時のセンター（Wセンターを含む。アルバムのリード曲は含めません。両A面の18thは2曲と数えます）",
};

// 曲1行の表示（B-7）：曲名・発売日・「1st・カップリング」・小さな札・「センター：〜」
function rowDisplay(row) {
  return {
    name: quoteTitle(row.song.title),
    songId: row.song.id,
    note: `${jpDate(row.song.releaseDate)}・${row.place}`,
    tags: centerRowTags(row),
    // 【v447 統合】本人の例のとおり、単独センターでも「センター：野口衣織」を出す（W・複数は全員）
    sub: centerNamesLine(row.song),
    groups: [row.shape === "single" ? "single" : "multi", ...(row.kindKey === "title" ? ["title"] : [])],
  };
}

// センターの歴史の短い行（初センター・初単独センター・初表題曲センター）
function historyLines(summary) {
  const describe = (row) => (row ? `${quoteTitle(row.song.title)}（${year(row.song.releaseDate)}年${row.shape === "single" ? "" : `・${CENTER_SHAPE_LABELS[row.shape]}`}）` : "まだありません");
  return [
    { label: "初センター", value: describe(summary.firstCenter) },
    { label: "初単独センター", value: describe(summary.firstSingleCenter) },
    { label: "初表題曲センター", value: describe(summary.firstTitleCenter) },
  ];
}

function evidenceOf(rows) {
  const urls = [...new Set(rows.map((row) => CENTER_SOURCES[row.song.id]?.url).filter(Boolean))];
  return [{ label: "楽曲データ（センター・発売日）と、センターの根拠（js/data/centerSources.js）", checkedAt: null, urls: urls.slice(0, 4) }];
}

const estimatedNote = (rows) => {
  const estimated = rows.filter((row) => row.status !== "confirmed");
  return estimated.length ? `［推定］の${estimated.length}曲（${estimated.map((row) => quoteTitle(row.song.title)).join("・")}）は、公式・報道でセンターを確かめられていない曲です。` : "";
};

// 【v449 center2】本人の数え方との違い（例：諸橋沙夏はソロ曲もセンター曲と書いている）。当てはまらない人は空
const countingNote = (name) => memberCenterCountingNote(name)?.text ?? "";
const countingEvidence = (name) => {
  const note = memberCenterCountingNote(name);
  return note ? [{ label: note.label, checkedAt: "2026-12-14", urls: [note.url] }] : [];
};

const centersLink = { label: "歴代センターを見る", target: { kind: "feature", action: { type: "click", selector: '[data-home-action="centers"]' } } };
const memberLink = (memberId) => ({ label: `${nameOf(memberId)}の個人ページ`, target: { kind: MEMBER_BY_ID.get(memberId)?.status === MEMBER_STATUS.GRADUATED ? "membersList" : "member", memberId } });

// 1人のセンター曲の一覧（切り替え［すべて］［単独センター］［W・複数センター］［表題曲］つき）
function answerMemberList(memberId, filter) {
  const name = nameOf(memberId);
  const summary = summarizeMemberCenters(name, SONGS);
  const rows = filterRows(summary.rows, filter);
  if (!summary.total) {
    return { status: "notFound", intent: "centerFactsNone", text: `${name}がセンター（発売当時）の曲は、アプリに登録されていません。`, details: [RULE.all], links: [memberLink(memberId), centersLink] };
  }
  const counts = `単独センター${summary.singleCount}曲・W・複数センター${summary.multiCount}曲`;
  const first = `初センターは${historyLines(summary)[0].value}`;
  const text = filter === "all"
    ? `${name}のセンター曲は、登録上${summary.total}曲です（${counts}）。${first}です。`
    : rows.length
      ? `${name}の${FILTER_LABELS[filter]}は、登録上${rows.length}曲です。`
      : `${name}の${FILTER_LABELS[filter]}は、登録されていません（センター曲は全部で${summary.total}曲）。`;
  const display = {
    type: "list",
    title: `${name}の${FILTER_LABELS[filter]}`,
    lead: text,
    history: historyLines(summary),
    filters: [
      { key: "all", label: "すべて", count: summary.total },
      { key: "single", label: "単独センター", count: summary.singleCount },
      { key: "multi", label: "W・複数センター", count: summary.multiCount },
      { key: "title", label: "表題曲", count: summary.titleCount },
    ].filter((entry) => entry.key === "all" || entry.count > 0),
    filter,
    rows: summary.rows.map(rowDisplay),
    note: [RULE[filter], estimatedNote(summary.rows), filter === "multi" ? "" : countingNote(name)].filter(Boolean).join(" "),
  };
  return {
    status: rows.length ? "answer" : "notFound",
    intent: `centerFactsList`,
    text,
    details: [RULE[filter], estimatedNote(rows), filter === "multi" ? "" : countingNote(name)].filter(Boolean),
    display: rows.length ? display : undefined,
    resultSongs: rows.map((row) => row.song),
    listLabel: `${name}の${FILTER_LABELS[filter]}`,
    releaseOrdered: true,
    evidence: [...evidenceOf(rows), ...(filter === "multi" ? [] : countingEvidence(name))],
    links: [memberLink(memberId), centersLink],
  };
}

// 初センター・初単独センター・初表題曲センター（区別して答える）
function answerMemberFirst(memberId, filter) {
  const name = nameOf(memberId);
  const summary = summarizeMemberCenters(name, SONGS);
  const key = filter === "single" ? "firstSingleCenter" : filter === "title" ? "firstTitleCenter" : filter === "multi" ? null : "firstCenter";
  const row = key ? summary[key] : summary.rows.find((entry) => entry.shape !== "single") ?? null;
  const what = filter === "single" ? "初単独センター" : filter === "title" ? "初表題曲センター" : filter === "multi" ? "初めてのW・複数センター" : "初センター";
  if (!row) {
    return { status: "notFound", intent: "centerFactsFirst", text: `${name}の${what}の曲は、アプリに登録されていません（${filter === "title" ? "シングルの表題曲でセンターの曲が登録されていない" : "当てはまる曲が登録されていない"}）。`, details: [RULE[filter === "multi" ? "multi" : filter]], links: [memberLink(memberId), centersLink] };
  }
  const partner = row.shape === "single" ? "" : `、${row.partners.join("・")}との${CENTER_SHAPE_LABELS[row.shape]}`;
  const others = historyLines(summary).filter((line) => line.label !== what).map((line) => `${line.label}：${line.value}`);
  const text = `${name}の${what}は${quoteTitle(row.song.title)}です（${jpDate(row.song.releaseDate)}発売・${row.place}${partner}）。`;
  return {
    status: "answer",
    intent: "centerFactsFirst",
    text,
    details: [...(filter === "multi" ? [] : others), row.status !== "confirmed" ? `この曲のセンターは［${CENTER_ESTIMATE_MARK}］です（公式・報道で確かめられていません）。` : null, "発売当時のセンターで数えています（ライブで後から変わった立ち位置は含めません）。", filter === "multi" ? null : countingNote(name) || null].filter(Boolean),
    answerSongId: row.song.id,
    evidence: [...evidenceOf([row]), ...(filter === "multi" ? [] : countingEvidence(name))],
    links: [memberLink(memberId), centersLink],
  };
}

// 誰と W（複数）センターを務めたか
function answerPartners(memberId) {
  const name = nameOf(memberId);
  const summary = summarizeMemberCenters(name, SONGS);
  if (!summary.partners.length) {
    return { status: "answer", intent: "centerFactsPartners", text: `${name}は、登録上Wセンター・複数センターの曲がありません（センター曲${summary.total}曲はすべて単独センター）。`, details: [RULE.multi], links: [memberLink(memberId), centersLink] };
  }
  const partners = summary.partners.slice().sort((a, b) => b.rows.length - a.rows.length || a.rows[0].song.releaseDate.localeCompare(b.rows[0].song.releaseDate));
  const text = `${name}がWセンター・複数センターを務めた相手は、${partners.map((entry) => `${entry.name}（${entry.rows.length}曲）`).join("・")}です。`;
  const multiRows = summary.rows.filter((row) => row.shape !== "single");
  return {
    status: "answer",
    intent: "centerFactsPartners",
    text,
    details: [RULE.multi],
    display: {
      type: "list",
      title: `${name}と一緒にセンターを務めた人`,
      lead: text,
      rows: partners.map((entry) => ({ name: entry.name, memberId: MEMBER_ID_BY_NAME.get(entry.name) ?? null, note: entry.rows.map((row) => `${quoteTitle(row.song.title)}（${year(row.song.releaseDate)}年・${row.place}）`).join("・") })),
      note: RULE.multi,
    },
    resultSongs: multiRows.map((row) => row.song),
    listLabel: `${name}のW・複数センター曲`,
    answerMemberIds: partners.map((entry) => MEMBER_ID_BY_NAME.get(entry.name)).filter(Boolean),
    evidence: evidenceOf(multiRows),
    links: [memberLink(memberId), centersLink],
  };
}

// 2人がそろってセンターの曲（「舞香と衣織がWセンターの曲」）
function answerPair(memberIds, filter) {
  const names = memberIds.map(nameOf);
  const summary = summarizeMemberCenters(names[0], SONGS);
  const rows = summary.rows.filter((row) => names.slice(1).every((other) => row.song.center.includes(other)));
  const shown = filter === "title" ? rows.filter((row) => row.kindKey === "title") : rows;
  const label = `${names.join("と")}がそろってセンターの曲${filter === "title" ? "（表題曲）" : ""}`;
  if (!shown.length) {
    return { status: "notFound", intent: "centerFactsPair", text: `${label}は、アプリに登録されていません。`, details: [RULE.multi], links: [centersLink] };
  }
  const text = `${label}は、登録上${shown.length}曲です：${shown.map((row) => quoteTitle(row.song.title)).join("・")}。`;
  return {
    status: "answer",
    intent: "centerFactsPair",
    text,
    details: [RULE[filter === "title" ? "title" : "multi"]],
    display: { type: "list", title: label, lead: `${label}は、登録上${shown.length}曲です。`, rows: shown.map((row) => ({ ...rowDisplay(row), tags: centerSongTags(row.song) })) },
    resultSongs: shown.map((row) => row.song),
    listLabel: label,
    releaseOrdered: true,
    answerSongId: shown.length === 1 ? shown[0].song.id : null,
    evidence: evidenceOf(shown),
    links: [centersLink],
  };
}

const membersInScope = (raw) => MEMBERS.filter((member) => member.status !== MEMBER_STATUS.GRADUATED || GRADUATE.test(raw));
const scopeLabel = (raw) => (GRADUATE.test(raw) ? "卒業メンバーを含む12人" : "今のメンバー10人");

// メンバーごとの曲数（ランキング。同じ曲数は同じ順位）
// 【v449 qa2】「少ない順」（逆の順）は0曲の人も行に入れて少ない方から。「平均」は0曲の人も含めた人数で割る（0曲は不明ではなく本当に0曲）
function answerRanking(raw, filter) {
  const members = membersInScope(raw);
  const key = { all: "total", single: "singleCount", multi: "multiCount", title: "titleCount" }[filter];
  const entries = members.map((member) => ({ member, summary: summarizeMemberCenters(member.name, SONGS) })).map((entry) => ({ ...entry, count: entry.summary[key] }));
  const fewest = /少ない/.test(raw);
  const byOrder = (a, b) => (fewest ? a.count - b.count : b.count - a.count) || MEMBERS.indexOf(a.member) - MEMBERS.indexOf(b.member);
  const sorted = entries.filter((entry) => fewest || entry.count > 0).sort(byOrder);
  const zero = fewest ? [] : entries.filter((entry) => entry.count === 0).map((entry) => entry.member.name);
  const what = FILTER_LABELS[filter].replace(/曲$/, "");
  if (!sorted.length) return null;
  if (/平均/.test(raw)) return answerRankingAverage(raw, filter, entries, what);
  const top = sorted.filter((entry) => entry.count === sorted[0].count);
  const text = `${what}の曲数がいちばん${fewest ? "少ない" : "多い"}のは、${top.map((entry) => entry.member.name).join("・")}（${sorted[0].count}曲）です（${scopeLabel(raw)}で数えました）。`;
  let rank = 0;
  const rows = sorted.map((entry, index) => {
    if (index === 0 || entry.count !== sorted[index - 1].count) rank = index + 1;
    return { rank, name: entry.member.name, memberId: entry.member.id, values: { count: entry.count } };
  });
  return {
    status: "answer",
    intent: "centerFactsRanking",
    text,
    details: [RULE[filter], zero.length ? `0曲：${zero.join("・")}` : null].filter(Boolean),
    display: { type: "ranking", title: `${what}の曲数（${scopeLabel(raw)}${fewest ? "・少ない順" : ""}）`, lead: text, columns: [{ key: "count", label: "曲数", unit: "曲", num: true }], rows, note: [RULE[filter], zero.length ? `0曲の人：${zero.join("・")}` : ""].filter(Boolean).join(" ") },
    answerMemberIds: top.map((entry) => entry.member.id),
    evidence: [{ label: "楽曲データ（センター・発売日）", checkedAt: null, urls: [] }],
    links: [centersLink],
  };
}

// 【v449 qa2】センター曲数の平均（「センター曲が多い順」のあとの「平均は？」）。同じ対象（今のメンバー／卒業メンバーを含む）・同じ数え方で
function answerRankingAverage(raw, filter, entries, what) {
  const total = entries.reduce((sum, entry) => sum + entry.count, 0);
  const average = Math.round((total / entries.length) * 10) / 10;
  const notes = [filter === "single" ? "" : "Wセンター・複数センターの曲は、それぞれの人に1曲ずつ数えます", entries.some((entry) => entry.count === 0) ? "0曲の人も含みます" : ""].filter(Boolean);
  const text = `${scopeLabel(raw)}の${what}の曲数の平均は${average}曲です（${entries.length}人の曲数を足した${total}曲を${entries.length}人で割りました${notes.length ? `。${notes.join("。")}` : ""}）。`;
  return {
    status: "answer",
    intent: "centerFactsAverage",
    text,
    details: [RULE[filter]],
    display: {
      type: "single", title: `${what}の曲数の平均（${scopeLabel(raw)}）`,
      columns: [{ key: "count", label: "人数" }],
      rows: [{ name: `${average}曲`, values: { count: `${entries.length}人` } }],
      note: RULE[filter],
      breakdown: { type: "table", title: "内訳", columns: [{ key: "count", label: "曲数", unit: "曲", num: true }], rows: entries.slice().sort((a, b) => b.count - a.count || MEMBERS.indexOf(a.member) - MEMBERS.indexOf(b.member)).map((entry) => ({ name: entry.member.name, memberId: entry.member.id, values: { count: entry.count } })) },
    },
    answerMemberIds: entries.map((entry) => entry.member.id),
    evidence: [{ label: "楽曲データ（センター・発売日）", checkedAt: null, urls: [] }],
    links: [centersLink],
  };
}

// 全員の初センター（初単独・初表題曲）。発売順
function answerAllFirsts(raw, filter) {
  const members = membersInScope(raw);
  const key = filter === "single" ? "firstSingleCenter" : filter === "title" ? "firstTitleCenter" : "firstCenter";
  const what = filter === "single" ? "初単独センター" : filter === "title" ? "初表題曲センター" : "初センター";
  const entries = members.map((member) => ({ member, row: summarizeMemberCenters(member.name, SONGS)[key] }));
  const found = entries.filter((entry) => entry.row).sort((a, b) => a.row.song.releaseDate.localeCompare(b.row.song.releaseDate) || MEMBERS.indexOf(a.member) - MEMBERS.indexOf(b.member));
  const missing = entries.filter((entry) => !entry.row).map((entry) => entry.member.name);
  const text = `${scopeLabel(raw)}の${what}の曲を、発売順に並べました（${found.length}人${missing.length ? `。まだ無い人：${missing.join("・")}` : ""}）。`;
  return {
    status: "answer",
    intent: "centerFactsAllFirsts",
    text,
    details: [filter === "title" ? RULE.title : filter === "single" ? RULE.single : RULE.all],
    display: {
      type: "list",
      title: `${what}（${scopeLabel(raw)}・発売順）`,
      lead: text,
      rows: found.map(({ member, row }) => ({
        name: member.name,
        memberId: member.id,
        note: `${quoteTitle(row.song.title)}・${jpDate(row.song.releaseDate)}・${row.place}`,
        // 【v449 center2】単独センターにも［単独センター］と「センター：〇〇」（前は W・複数だけだった）
        tags: centerSongTags(row.song),
        sub: centerNamesLine(row.song),
      })),
      note: missing.length ? `${what}の曲がまだ無い人：${missing.join("・")}` : undefined,
    },
    resultSongs: [...new Map(found.map(({ row }) => [row.song.id, row.song])).values()],
    releaseOrdered: true,
    listLabel: `${what}の曲`,
    answerMemberIds: found.map(({ member }) => member.id),
    evidence: [{ label: "楽曲データ（センター・発売日）", checkedAt: null, urls: [] }],
    links: [centersLink],
  };
}

// 【v468 q15】ほかの答え（MV の再生回数 TOP30 の「衣織のセンター曲で一番再生されているMVは？」）から、
//   センターの曲の絞り込みだけを、ここと同じ数え方（単独・W・表題曲の読み方、発売当時のセンター）で使うための入口。
//   戻り値：{ songIds（発売の順）, label（「センター曲」など）, rule（数え方の1行） }。答えの文は作らない
export function centerSongsForQuestion(memberId, rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const name = MEMBER_BY_ID.get(memberId)?.name;
  if (!name) return null;
  const filter = readFilter(raw);
  const rows = filterRows(summarizeMemberCenters(name, SONGS).rows, filter);
  return { songIds: rows.map((row) => row.song.id), label: FILTER_LABELS[filter], rule: RULE[filter] };
}

// 質問を読む（parsed は qaEngine.parseQuestion の結果）。当てはまらなければ null
export function answerCenterFacts(parsed) {
  const raw = String(parsed?.raw ?? "").normalize("NFKC");
  if (!CENTER.test(raw) || NOT_MINE.test(raw) || (parsed.songIds ?? []).length) return null;
  const memberIds = [...new Set(parsed.memberIds ?? [])];
  const filter = readFilter(raw);
  if (memberIds.length === 1) {
    const memberId = memberIds[0];
    if (WITH_WHOM.test(raw)) return answerPartners(memberId);
    if (FIRST.test(raw)) return answerMemberFirst(memberId, filter);
    // 「衣織のセンター曲」「衣織の単独センターの曲は？」「衣織のWセンター曲は？」は、今までの答え方（条件の絞り込み・並べかえ・
    // 「以外」など）がそのまま答える。一覧の画面だけを centerListDisplay で付け替える（文と答え方は変えない）
    return null;
  }
  // 2人がそろってセンターの曲・比べる質問も、今までの答え方（songConditions・setOp）が答える
  if (memberIds.length) return null;
  // 人の名前が無い：全員の初センター／曲数の多い人（ランキング）
  if (FIRST.test(raw) && (ALL_MEMBERS.test(raw) || GRADUATE.test(raw))) return answerAllFirsts(raw, filter);
  if ((COUNT.test(raw) || /平均/.test(raw)) && (filter !== "all" || /多い|少ない|平均|ランキング|順|一番|いちばん|最も|誰/.test(raw)) && /曲数|何曲|多い|少ない|平均|ランキング|順|数/.test(raw)) return answerRanking(raw, filter);
  return null;
}

// 【v448 center】今までの答え（「〇〇がセンターの曲」の一覧）の画面を、センターの答えの形（B-7）にする。
// 文・答え方・一覧の並び順は変えない。切り替え［すべて］［単独センター］［W・複数センター］［表題曲］と、
// 初センター・初単独センター・初表題曲センターの短い行を足す。当てはまらなければ null
export function centerListDisplay(answer) {
  if (!answer || answer.status !== "answer" || !["songsCenteredBy", "orderedList"].includes(answer.intent)) return null;
  const set = answer.resultSet;
  const match = /^(.+)がセンターの曲$/.exec(String(set?.label ?? ""));
  if (set?.type !== "song" || !match) return null;
  const name = match[1];
  if (!MEMBERS.some((member) => member.name === name)) return null;
  const summary = summarizeMemberCenters(name, SONGS);
  const byId = new Map(summary.rows.map((row) => [row.song.id, row]));
  const rows = (set.items ?? []).map((item) => byId.get(item.songId ?? item.id));
  // 一覧の曲と、センターのまとめの曲が同じときだけ（違えば、ふつうの一覧の画面のまま）
  if (!rows.length || rows.some((row) => !row) || rows.length !== summary.total) return null;
  const lead = `${name}のセンター曲は、登録上${summary.total}曲です（単独センター${summary.singleCount}曲・W・複数センター${summary.multiCount}曲）。`;
  return {
    type: "list",
    title: `${name}の${FILTER_LABELS.all}`,
    lead,
    history: historyLines(summary),
    filters: [
      { key: "all", label: "すべて", count: summary.total },
      { key: "single", label: "単独センター", count: summary.singleCount },
      { key: "multi", label: "W・複数センター", count: summary.multiCount },
      { key: "title", label: "表題曲", count: summary.titleCount },
    ].filter((entry) => entry.key === "all" || entry.count > 0),
    filter: "all",
    rows: rows.map(rowDisplay),
    note: [RULE.all, estimatedNote(summary.rows), countingNote(name)].filter(Boolean).join(" "),
  };
}

// 【v449 center2】センターで絞った曲の一覧（「野口衣織の単独センターの曲」「髙松瞳がセンター・シングルの表題曲」「Wセンターの曲」など、
// 今までの答え方の一覧）にも、各曲に［単独センター］／［Wセンター］／［複数センター］・［推定］の札と「センター：〇〇」を付ける。
// 本人の実機では、この経路の一覧（centerListDisplay の対象外＝人の全部の曲ではない一覧）に札とセンター名が無かった。
// display：qaAnswerDisplay の曲の一覧の形（rows に songId）。当てはまらなければ display をそのまま返す
const SONG_BY_ID_FOR_CENTER = new Map(SONGS.map((song) => [song.id, song]));
export function addCenterTagsToSongList(display, answer) {
  const label = String(answer?.resultSet?.label ?? "");
  if (!display || display.type !== "list" || answer?.resultSet?.type !== "song" || !/センター/.test(label)) return display;
  const rows = (display.rows ?? []).map((row) => {
    const song = SONG_BY_ID_FOR_CENTER.get(row.songId);
    const tags = song ? centerSongTags(song) : [];
    return tags.length && !row.tags ? { ...row, tags, sub: centerNamesLine(song) } : row;
  });
  return { ...display, rows };
}

// 全員のセンターのことを聞いているか（前の人の話題を付けないため。js/qaEngine.js の話題の引き継ぎが使う）
export function asksAllMembersCenter(text) {
  const raw = String(text ?? "").normalize("NFKC");
  return CENTER.test(raw) && /全員|みんな|メンバーごと|それぞれ|各メンバー|歴代|(多い|少ない)(メンバー|人|の(は|って))|ランキング|(一番|いちばん|最も)(多|少)|(メンバー|人)(は|って)(誰|だれ)/.test(raw);
}

// 前の答えがセンターの答えだったときの続き（「卒業メンバーも含めて」「単独センターの曲数は？」「表題曲だけ」）を、1問の文に直す。
// turns：会話の記録（新しい順）。当てはまらなければ null
export function rewriteCenterFollowUp(text, turns) {
  const raw = String(text ?? "").normalize("NFKC").trim();
  if (raw.length > 24 || /「/.test(raw)) return null;
  const recent = (turns ?? []).filter((entry) => entry.status === "answer").slice(0, 3);
  // 【v449 qa2】センター曲の一覧のすぐあとの「単独だけ」「Wだけ」：センターの言葉を補う（「単独」だけではライブの種類と区別できないため）
  const listTurn = recent[0];
  if (listTurn && /センター/.test(`${listTurn.resultSet?.label ?? ""}${String(listTurn.answerText ?? "").slice(0, 40)}`) && listTurn.resultSet?.type === "song") {
    if (/^(単独|ひとり|一人|1人)(の曲)?(だけ|のみ)(にして|で|は|を)?(教えて|見せて)?[?？]?$/.test(raw)) return { text: "単独センターだけ", note: "前の答えのセンター曲を、単独センターの曲だけにしています。" };
    if (/^(W|ダブル)(センター)?(の曲)?(だけ|のみ)(にして|で|は|を)?(教えて|見せて)?[?？]?$/.test(raw)) return { text: "その中でWセンターは？", note: "前の答えのセンター曲を、Wセンターの曲だけにしています。" };
  }
  const turn = recent.find((entry, index) => /^centerFacts/.test(entry.intent ?? "") && recent.slice(0, index).every((before) => /^result/.test(before.intent ?? "")));
  if (!turn) return null;
  if (MEMBERS.some((member) => raw.includes(member.name)) || /(この|その|あの)曲/.test(raw)) return null;
  const previous = String(turn.question ?? "");
  // 全員の初センター（もう発売順）のあとの「発売順に並べて」：同じ答えをもう一度（人の名前を落とさない）
  if (/centerFacts(AllFirsts|List)/.test(turn.intent) && /^(発売順|古い順|時系列|リリース順)(に|で)?(並べて|並べ替えて|して|教えて)?[？?。]?$/.test(raw)) {
    return { text: previous, note: "前の答えは、はじめから発売順に並べています。" };
  }
  // 【v449 qa2】曲数のランキング・平均のあとの「逆の順は？」「少ない順は？」「平均は？」「卒業メンバーも含めて」「今のメンバーだけで」：
  // 前の答えの文から、数え方（単独・W・表題曲）・対象（卒業込みか）・向きを読み取って、同じ条件で聞き直す（前の質問の文が「逆の順は？」でも落とさない）
  if (/centerFacts(Ranking|Average)/.test(turn.intent)) {
    const answerText = String(turn.answerText ?? "");
    const head = answerText.split(/の曲数/)[0];
    const what = { all: "センター", single: "単独センター", multi: "Wセンター", title: "表題曲のセンター" }[readFilter(head)];
    const withGraduates = /卒業メンバーを含む/.test(answerText);
    const graduates = GRADUATE.test(raw) && /含|入れ|込み|も|で/.test(raw) ? true : /今のメンバー|現役|今いる/.test(raw) && /だけ|のみ|で/.test(raw) ? false : withGraduates;
    const scope = graduates ? "（卒業メンバーも含めて）" : "";
    const wasFewest = /いちばん少ない/.test(answerText);
    const reverse = /^(逆|ぎゃく)(の順|順|から)?(は|に|で|にして)?(並べて)?[?？]?$/.test(raw);
    const fewestAsked = /^少ない順(は|に|で)?(並べて)?[?？]?$/.test(raw);
    const mostAsked = /^多い順(は|に|で)?(並べて)?[?？]?$/.test(raw);
    if (/^(その|この)?(中の|うちの)?平均(は|を教えて|を出して)?[?？]?$/.test(raw)) {
      return { text: `${what}の曲数の平均は？${scope}`, note: "前の答えと同じ対象・数え方で平均を出しています。" };
    }
    if (reverse || fewestAsked || mostAsked) {
      const fewest = fewestAsked || (reverse && !wasFewest);
      return { text: `${what}の曲数が${fewest ? "少ない" : "多い"}順に並べて${scope}`, note: "前の答えと同じ対象・数え方で並べ直しています。" };
    }
    if (graduates !== withGraduates) {
      const order = wasFewest ? "少ない" : "多い";
      return { text: turn.intent === "centerFactsAverage" ? `${what}の曲数の平均は？${scope}` : `${what}の曲数が${order}順に並べて${scope}`, note: graduates ? "前の質問を、卒業メンバーも含めて答え直しています。" : "前の質問を、今のメンバーだけで答え直しています。" };
    }
  }
  // 全員の答えのあとの「卒業メンバーも含めて」
  if (GRADUATE.test(raw) && /含|入れ|込み|も|で/.test(raw) && /centerFacts(AllFirsts|Ranking)/.test(turn.intent)) {
    return { text: `${previous.replace(/[？?]$/, "")}（卒業メンバーも含めて）`, note: "前の質問を、卒業メンバーも含めて答え直しています。" };
  }
  // 1人の答えのあとの「単独センターの曲数は？」「表題曲だけ」「Wは？」
  const name = MEMBERS.map((member) => member.name).find((memberName) => String(turn.answerText ?? "").startsWith(memberName));
  if (name && !asksAllMembersCenter(raw) && /centerFacts(List|First|Partners)/.test(turn.intent) && (SINGLE.test(raw) || MULTI.test(raw) || TITLE.test(raw)) && !/その中|そのうち|この中/.test(raw)) {
    const filter = readFilter(raw);
    const what = { single: "単独センター", multi: "Wセンター", title: "表題曲のセンター", all: "センター" }[filter];
    const ask = FIRST.test(raw) ? `${name}の初${what.replace("のセンター", "センター")}は？` : COUNT.test(raw) ? `${name}の${what}の曲数は？` : `${name}の${what}の曲は？`;
    return { text: ask, note: `前の答えの${name}について答えています。` };
  }
  return null;
}
