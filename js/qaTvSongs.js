// 質問AI：テレビ（音楽番組）で歌った曲を、曲ごとに数えて答える（2026-12-03新設・R18）。DOM に触れない。
//   「テレビでいちばん多く歌った曲は？」「表題曲のうち、テレビで歌った記録がちょうど1回だけの曲は？」
//   「2024年にテレビで歌った曲を全部教えて」「2025年にテレビで歌ったのは何曲？」
//   前の答えの曲の一覧の中で：「その中で、テレビでいちばん多く歌われたのは？」（options.poolIds）
// データ：tvAppearances.js の公開分（TV_APPEARANCES）の、確認できた持ち歌（songs）。
// 回数は、その曲が入っている放送の記録の件数（1曲ずつの「テレビで何回歌った？」と同じ数え方）。
import { TV_APPEARANCES } from "./data/tvAppearances.js";
import { SONGS, CATEGORY } from "./data/songs.js";
import { makeResultSet, songItems, tvItems } from "./qaResultSet.js";

const make = (status, intent, fields = {}) => ({ status, intent, text: "", details: [], evidence: [], links: [], candidates: [], related: [], ...fields });
const EVIDENCE = { label: "音楽番組の出演記録（披露曲が確認できたもの）", checkedAt: null, urls: [] };
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const fmt = (dateText) => {
  const [y, m, d] = String(dateText ?? "").split("-").map(Number);
  return d ? `${y}年${m}月${d}日` : "";
};
const TV_WORDS = /テレビ|TV|音楽番組|地上波/i;
const SING_WORDS = /歌|披露|やった|パフォーマンス/;

// 何を聞いているか（いちばん多い・少ない・ちょうど N 回・N 回以上・一度も無い・全部・何曲）
function readMetric(raw) {
  const exact = /ちょうど(\d+)回|(\d+)回だけ/.exec(raw);
  if (exact) return { kind: "exact", n: Number(exact[1] ?? exact[2]) };
  const atLeast = /(\d+)回以上/.exec(raw);
  if (atLeast) return { kind: "atLeast", n: Number(atLeast[1]) };
  if (/(一度も|1回も|一回も)(歌って|披露して|歌われて|やって)(い)?ない|(歌って|披露して)(い)?ない(曲)/.test(raw)) return { kind: "zero" };
  // 【R27】「テレビでいちばん歌ってるのは？」：回数の言葉が無くても、「一番＋歌う・披露する」は回数がいちばん多いこと
  if (/(いちばん|一番|最も|もっとも)(多く|たくさん|よく|回数が多)|最多|一番多い|いちばん多い|多いの(は)?(どっち|どちら|どれ)|多い方|多いほう|(いちばん|一番|最も|もっとも)(歌|披露|パフォーマンス)/.test(raw)) return { kind: "most" };
  if (/(いちばん|一番|最も|もっとも)(少な)|少ないの(は)?(どっち|どちら|どれ)|少ない方|少ないほう/.test(raw)) return { kind: "least" };
  // 「テレビで披露したことがある曲は？」：1回でも歌った曲
  if (/(歌った|披露した|やった)こと(が|の)?ある/.test(raw)) return { kind: "list" };
  if (/何曲/.test(raw)) return { kind: "countSongs" };
  if (/全部|一覧|どんな曲|どの曲|何を歌|曲(は|を)?(教えて|[？?]?$)/.test(raw)) return { kind: "list" };
  return null;
}

// options：{ period（{ from, to, label }）, poolIds（前の答えの曲の一覧）, poolLabel, constraints（曲の条件。extractSongConstraints の constraints） }
export function answerTvSongStats(parsed, options = {}) {
  const raw = String(parsed.raw ?? "").normalize("NFKC");
  if (!TV_WORDS.test(raw) || !SING_WORDS.test(raw)) return null;
  // 1曲に決まっている質問は、その曲の答え方に任せる
  if (parsed.songIds?.length && !options.poolIds) return null;
  // ライブ・公演の質問ではない
  if (/ライブ|公演|コンサート|フェス|ツアー|セトリ/.test(raw)) return null;
  // 「（確認済みのものだけ）」のような括弧の注記は、聞き方の判定から外す（確認済みかどうかは下で全体の文から読む）
  const metric = readMetric(raw.replace(/（[^）]*）|\([^)]*\)/g, "").trim());
  if (!metric) return null;
  const period = options.period ?? null;
  // 「確認済み」と書かれたら、歌った曲が確認済みの放送だけ（準確認の記録は数えない）
  const confirmedOnly = /確認済|確定|確実/.test(raw);
  const records = TV_APPEARANCES.filter((record) => (!period || (record.date >= period.from && record.date <= period.to)) && (!confirmedOnly || record.songsConfidence === "確認済み"));
  const counts = new Map();
  records.forEach((record) => new Set((record.songs ?? []).map((entry) => entry.songId).filter(Boolean)).forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1)));
  const constraints = options.constraints ?? [];
  // 数える曲：前の答えの一覧／条件に合う曲（特別収録曲は数えない）
  const pool = (options.poolIds ? options.poolIds.map((id) => SONG_BY_ID.get(id)).filter(Boolean) : SONGS.filter((song) => song.category !== CATEGORY.SPECIAL))
    .filter((song) => constraints.every((constraint) => constraint.test(song)));
  if (!pool.length) return null;
  const scope = [options.poolLabel ? `${options.poolLabel}の中` : null, ...constraints.map((constraint) => constraint.label), period ? period.label : null, confirmedOnly ? "歌った曲が確認済みの放送だけ" : null].filter(Boolean).join("・");
  const scopeText = scope ? `（${scope}）` : "";
  const countOf = (song) => counts.get(song.id) ?? 0;
  const line = (song) => `「${song.title}」：${countOf(song)}回`;
  const finish = (hits, text, extra = {}) => make("answer", "tvSongStats", {
    text,
    answerSongIds: hits.map((song) => song.id),
    answerSongId: hits.length === 1 ? hits[0].id : null,
    resultSet: makeResultSet("song", `テレビで歌った曲${scopeText}`, songItems(hits), "given"),
    details: [...hits.slice(0, 10).map(line), "回数は、音楽番組の記録のうち、歌った曲が確認できた放送の件数です（再放送・特番の記録も1件として数えています）。"],
    evidence: [EVIDENCE],
    ...extra,
  });
  if (metric.kind === "most" || metric.kind === "least") {
    const sung = pool.filter((song) => countOf(song) > 0);
    if (!sung.length) return make("notFound", "tvSongStats", { reason: "noData", text: `テレビで歌った記録がある曲${scopeText}は、登録されていません。`, evidence: [EVIDENCE] });
    const best = metric.kind === "most" ? Math.max(...sung.map(countOf)) : Math.min(...sung.map(countOf));
    const hits = sung.filter((song) => countOf(song) === best);
    // 1曲に決まれば、その曲を歌った放送の一覧を次の質問に使う（「そのうち2026年に放送されたのは何回？」「その中でいちばん最近の番組は？」）
    const rows = hits.length === 1 ? records.filter((record) => (record.songs ?? []).some((entry) => entry.songId === hits[0].id)).sort((a, b) => a.date.localeCompare(b.date)) : [];
    return finish(hits, `テレビ（音楽番組）で${metric.kind === "most" ? "いちばん多く" : "いちばん少なく"}歌った曲${scopeText}は、${hits.map((song) => `「${song.title}」`).join("・")}（${best}回）です。`, rows.length ? { resultSet: makeResultSet("tv", `「${hits[0].title}」を歌った音楽番組`, tvItems(rows), "asc") } : {});
  }
  if (metric.kind === "exact" || metric.kind === "atLeast" || metric.kind === "zero") {
    const hits = pool.filter((song) => (metric.kind === "exact" ? countOf(song) === metric.n : metric.kind === "atLeast" ? countOf(song) >= metric.n : countOf(song) === 0)).sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)));
    const what = metric.kind === "exact" ? `ちょうど${metric.n}回` : metric.kind === "atLeast" ? `${metric.n}回以上` : "一度も歌った記録が無い";
    if (!hits.length) return make("notFound", "tvSongStats", { reason: "noData", text: `テレビ（音楽番組）で${what}${metric.kind === "zero" ? "" : "歌った"}曲${scopeText}は、登録されていません。`, evidence: [EVIDENCE] });
    return finish(hits, `テレビ（音楽番組）で${what}${metric.kind === "zero" ? "" : "歌った"}曲${scopeText}は、${hits.length}曲です：${hits.slice(0, 15).map((song) => `「${song.title}」`).join("・")}${hits.length > 15 ? " ほか" : ""}。`);
  }
  // 全部・何曲：その期間に1回でも歌った曲
  const hits = pool.filter((song) => countOf(song) > 0).sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)));
  if (!hits.length) return make("notFound", "tvSongStats", { reason: "noData", text: `テレビ（音楽番組）で歌った曲${scopeText}は、登録されていません。`, evidence: [EVIDENCE] });
  return finish(hits, `テレビ（音楽番組）で歌った曲${scopeText}は、${hits.length}曲です：${hits.slice(0, 15).map((song) => `「${song.title}」`).join("・")}${hits.length > 15 ? " ほか" : ""}。`, { answerCount: hits.length });
}

export { fmt as formatTvSongDate };
