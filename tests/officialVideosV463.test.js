// 【v463 mvui11】MV・公式動画図鑑の最後の改善のテスト（依頼【6】と【8】の「再生中に別の画面へ移った場合」）。
// - 再生回数の前の数字・印を使い回すのは取得から27日未満（scripts/youtube/videoStatsCore.mjs）。アプリの表示の線（3日・30日）は変えない
// - 再生できない動画の印（notEmbeddable・blockedInJapan。任意の項目）：古い形（v462 の scripts のファイル）と新しい形の両方を、取得側とアプリ側の両方の検査で通す
// - 再生できない動画・電波の無いときの案内、閉じる・別の動画・画面の切り替え・戻るで埋め込みが消えて1つだけになる
// - 再生回数が別の動画の数にならない（動画 ID の対応）・Topic の音源の札・重複登録の点検・押せる所 44px・ランキングを作らない
// 数字・日時はテストのために作ったものだけ（本物の再生回数・題は入れない：YouTube API の30日の決まり）。外へは通信しない。
import { assertEqual } from "./test-utils.js";
import { SONGS } from "../js/data/songs.js";
import {
  OFFICIAL_VIDEO_STATS_MAX_AGE_DAYS,
  OFFICIAL_VIDEO_STATS_STALE_DAYS,
  OFFICIAL_VIDEO_PLAYBACK_MARK_FIELDS,
  validateOfficialVideoStats,
  setOfficialVideoStats,
  resetOfficialVideoStats,
  videoViewCount,
  mvViewCount,
  mainMvVideoId,
  describeVideoViewCount,
  videoPlaybackLimit,
  describeVideoPlaybackLimit,
  officialVideoIsTopicAudio,
  officialVideoBadges,
  groupVideosByKind,
  officialVideosForSong,
  listAllOfficialVideos,
  checkOfficialVideoRegistrations,
} from "../js/officialVideos.js";
import {
  VIDEO_STATS_REUSE_MAX_DAYS,
  VIDEO_STATS_MAX_AGE_DAYS,
  buildVideoStats,
  usablePreviousEntries,
  checkVideoStatsOutput,
  isBlockedInJapan,
} from "../scripts/youtube/videoStatsCore.mjs";

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const MV = "F3P8vcZkIh4"; // とくべチュ、して の公式 MV（ID は songs.js。数字は作ったもの）
const FANCAM = "6UopWWhkK9U"; // とくべチュ、して の FAN CAM（js/data/officialVideos.js）
const item = (id, viewCount, extra = {}) => ({ id, status: { privacyStatus: "public", ...(extra.status ?? {}) }, contentDetails: extra.contentDetails ?? {}, snippet: {}, statistics: { viewCount: String(viewCount) } });
const iso = (time) => new Date(time).toISOString();

// v462 の scripts が作る形（任意の項目なし）
function v462File(fetchedAt) {
  return { schema: 1, source: "youtube-data-api-v3", fetchedAt, expiresAt: iso(Date.parse(fetchedAt) + 30 * DAY), videos: { [MV]: { viewCount: "31234567", fetchedAt, publishedOn: "2025-02-02" } }, unavailable: [] };
}

// ---- 1. 使い回しの期限 27日（取得側） ----
function testReuseLimit() {
  assertEqual([VIDEO_STATS_REUSE_MAX_DAYS, VIDEO_STATS_MAX_AGE_DAYS, OFFICIAL_VIDEO_STATS_MAX_AGE_DAYS, OFFICIAL_VIDEO_STATS_STALE_DAYS], [27, 30, 30, 3], "期限：使い回しは27日未満（取得側）。アプリの表示の線は 3日・30日のまま");
  const t0 = Date.parse("2026-12-24T18:06:00Z");
  const { data: first } = buildVideoStats({ wantedIds: [MV], items: [item(MV, 500)], previous: null, now: new Date(t0) });
  const justBefore = new Date(t0 + 27 * DAY - 60e3);
  const at27 = new Date(t0 + 27 * DAY);
  assertEqual([Object.keys(usablePreviousEntries(first, justBefore)), Object.keys(usablePreviousEntries(first, at27))], [[MV], []], "期限：前の数字は 27日の少し前まで使い回し、27日ちょうどで外す");
  const kept = buildVideoStats({ wantedIds: [MV], items: null, previous: first, now: justBefore, fetchError: "403" });
  const dropped = buildVideoStats({ wantedIds: [MV], items: null, previous: first, now: at27, fetchError: "403" });
  assertEqual([kept.data?.videos[MV].fetchedAt, dropped.data], [iso(t0), null], "期限：取得に失敗が続いても、27日以上たった数字は公開物に入れない（アプリは「準備中」）");
  assertEqual(dropped.report.droppedExpired, 1, "期限：外した数を記録に数える");
  // 間隔の決まり（12時間以内は API を呼ばない）で前のデータを使う日も同じ（refresh-video-stats.mjs は items: null で呼ぶ）
  const gated = buildVideoStats({ wantedIds: [MV], items: null, previous: first, now: new Date(t0 + 27 * DAY + HOUR), fetchError: "12時間以内" });
  assertEqual(gated.data, null, "期限：間隔の決まりで取らなかった日も、27日以上の数字は使い回さない");
  // 書き出す前の検査：27日以上の数字が入っていたら書き出さない（26日は通す）
  const make = (age) => ({ ...first, fetchedAt: iso(t0 - age), expiresAt: iso(t0 - age + 30 * DAY), videos: { [MV]: { viewCount: "500", fetchedAt: iso(t0 - age) } } });
  assertEqual([checkVideoStatsOutput(make(26 * DAY), { now: new Date(t0) }).ok, checkVideoStatsOutput(make(27 * DAY), { now: new Date(t0) }).ok], [true, false], "期限：書き出す前の検査も 27日（26日は通す・27日は通さない）");
  // アプリの表示は 3日で注記・30日で出さない（変えていない）。27日〜30日の古いファイルが Pages に残っていたときも、アプリは日時つきの「最新ではない」
  const now = new Date(t0 + 28 * DAY);
  setOfficialVideoStats(v462File(iso(t0)), { now });
  assertEqual(describeVideoViewCount(MV, { now }).status, "stale", "期限：アプリは 28日前の数を「最新の数ではありません」と日時つきで出す（30日まで。表示の線は変えない）");
  setOfficialVideoStats(v462File(iso(t0)), { now: new Date(t0 + 30 * DAY) });
  assertEqual(videoViewCount(MV, { now: new Date(t0 + 30 * DAY) }), null, "期限：アプリは 30日を過ぎた数を出さない");
  resetOfficialVideoStats();
}

// ---- 2. 再生できない動画の印（任意の項目） ----
function testPlaybackMarksCore() {
  assertEqual(
    [isBlockedInJapan({ allowed: [] }), isBlockedInJapan({ allowed: ["US", "JP"] }), isBlockedInJapan({ allowed: ["US"] }), isBlockedInJapan({ blocked: ["JP"] }), isBlockedInJapan({ blocked: ["US"] }), isBlockedInJapan({ blocked: [] }), isBlockedInJapan(null), isBlockedInJapan({})],
    [true, false, true, true, false, false, false, false],
    "日本から見られないか：allowed に JP が無い（空も）・blocked に JP がある、だけを true（YouTube Data API の説明どおり）"
  );
  const now = new Date("2026-12-24T18:06:00Z");
  const wanted = [MV, FANCAM, "hTu7a1kRXYQ"];
  const { data, report } = buildVideoStats({
    wantedIds: wanted,
    items: [
      item(MV, 500, { status: { embeddable: true }, contentDetails: { regionRestriction: { blocked: ["US"] } } }),
      item(FANCAM, 40, { status: { embeddable: false } }),
      item("hTu7a1kRXYQ", 30, { contentDetails: { regionRestriction: { allowed: ["US"] } } }),
    ],
    previous: null,
    now,
  });
  assertEqual([data.notEmbeddable, data.blockedInJapan], [[{ id: FANCAM, checkedAt: now.toISOString() }], [{ id: "hTu7a1kRXYQ", checkedAt: now.toISOString() }]], "印：埋め込みが止められている・日本から見られない動画を、ID と確かめた日時だけで持つ");
  assertEqual([report.notEmbeddable, report.blockedInJapan, Object.keys(data.videos).length], [1, 1, 3], "印：数は記録に数える。再生回数はそのまま持つ（印と数は別）");
  assertEqual([checkVideoStatsOutput(data, { now }).ok, validateOfficialVideoStats(data, { now }).ok], [true, true], "印：新しい形は、取得側とアプリ側の両方の検査に通る");
  const plain = buildVideoStats({ wantedIds: [MV], items: [item(MV, 500, { status: { embeddable: true } })], previous: null, now }).data;
  assertEqual(["notEmbeddable" in plain, "blockedInJapan" in plain], [false, false], "印：無い日は項目ごと書かない（v462 と同じ形のファイル）");
  // 古い形（v462 の scripts が作るファイル）も、両方の検査に通る
  const old = v462File(now.toISOString());
  assertEqual([checkVideoStatsOutput(old, { now }).ok, validateOfficialVideoStats(old, { now }).ok], [true, true], "互換：v462 の形のファイルは、新しい検査でもそのまま通る（1段目のアプリが先に公開されても動く）");
  // v462 のアプリの検査は、videos の中の項目の名前に key・token があるとファイルごと捨てる。新しい項目は外（上の段）に置き、名前にも入れない
  assertEqual(OFFICIAL_VIDEO_PLAYBACK_MARK_FIELDS.some((name) => /key|token/i.test(name)) || Object.values(data.videos).some((entry) => Object.keys(entry).some((name) => /key|token/i.test(name))), false, "互換：新しい項目の名前に key・token が無い（v462 のアプリも新しいファイルを捨てない）");
  // 壊れた印：どちらの検査も通さない
  const broken = [
    ["配列でない", { ...data, notEmbeddable: { id: FANCAM } }],
    ["ID の形", { ...data, notEmbeddable: [{ id: "short", checkedAt: now.toISOString() }] }],
    ["日時が無い", { ...data, blockedInJapan: [{ id: FANCAM }] }],
    ["未来の日時", { ...data, blockedInJapan: [{ id: FANCAM, checkedAt: iso(now.getTime() + 3 * DAY) }] }],
  ];
  assertEqual(broken.map(([label, file]) => [label, checkVideoStatsOutput(file, { now }).ok, validateOfficialVideoStats(file, { now }).ok]), broken.map(([label]) => [label, false, false]), "印：壊れた印のファイルは、取得側もアプリ側も受け付けない");
  assertEqual(checkVideoStatsOutput({ ...data, notEmbeddable: [{ id: FANCAM, checkedAt: now.toISOString(), title: "題" }] }, { now }).ok, false, "印：決めた項目（id・checkedAt）のほかは書き出さない（題を入れない）");
  // 取得に失敗した日：前の印は 27日未満だけ使い回す
  const later = new Date(now.getTime() + 10 * DAY);
  const failed = buildVideoStats({ wantedIds: wanted, items: null, previous: data, now: later, fetchError: "403" });
  assertEqual([failed.data.notEmbeddable, failed.data.blockedInJapan.length], [data.notEmbeddable, 1], "印：取得に失敗した日は、前の印を前の日時のまま残す");
  const stale = { ...data, notEmbeddable: [{ id: FANCAM, checkedAt: iso(later.getTime() - 27 * DAY) }] };
  assertEqual("notEmbeddable" in buildVideoStats({ wantedIds: wanted, items: null, previous: stale, now: later, fetchError: "403" }).data, false, "印：確かめてから 27日以上の印は使い回さない");
  assertEqual(buildVideoStats({ wantedIds: [MV], items: null, previous: data, now: later, fetchError: "403" }).data.notEmbeddable, undefined, "印：図鑑から外した動画の印は残さない");
  // 次に取れた日：埋め込みできるようになった動画の印は消える（前の印を引き継がない）
  const next = buildVideoStats({ wantedIds: wanted, items: [item(MV, 600), item(FANCAM, 50, { status: { embeddable: true } }), item("hTu7a1kRXYQ", 31)], previous: data, now: later }).data;
  assertEqual(["notEmbeddable" in next, "blockedInJapan" in next], [false, false], "印：取り直して直っていれば印は消える");
}

// ---- 3. アプリの「ここで再生できない理由」と言葉 ----
function testPlaybackLimitApp() {
  const now = new Date("2026-12-25T00:00:00Z");
  const checkedAt = "2026-12-24T18:06:00.000Z";
  resetOfficialVideoStats();
  assertEqual(videoPlaybackLimit(FANCAM, { now }), null, "理由：読めていないときは分からない（null＝今まで通り埋め込みを作る）");
  const file = { ...v462File(checkedAt), unavailable: [{ id: "hTu7a1kRXYQ", since: checkedAt }], notEmbeddable: [{ id: FANCAM, checkedAt }, { id: "ZGVXDsrSMRs", checkedAt }], blockedInJapan: [{ id: "ZGVXDsrSMRs", checkedAt }] };
  setOfficialVideoStats(file, { now });
  assertEqual(
    [videoPlaybackLimit(FANCAM, { now })?.reason, videoPlaybackLimit("hTu7a1kRXYQ", { now })?.reason, videoPlaybackLimit("ZGVXDsrSMRs", { now })?.reason, videoPlaybackLimit(MV, { now })],
    ["notEmbeddable", "unavailable", "blockedInJapan", null],
    "理由：埋め込みが止められている／公開されていない／日本から見られない（両方なら日本の方：YouTube でも見られない）／問題なし"
  );
  const words = describeVideoPlaybackLimit(videoPlaybackLimit(FANCAM, { now }));
  assertEqual([words.message.includes("YouTube で開く"), words.message.includes("2026年12月25日 03:06"), words.card.includes("YouTube で開く")], [true, true, true], "言葉：埋め込みが止められている動画は［YouTube で開く］へ案内し、確かめた日時を添える");
  const gone = describeVideoPlaybackLimit(videoPlaybackLimit("hTu7a1kRXYQ", { now }));
  assertEqual([gone.message.includes("削除か非公開"), gone.message.includes("YouTube で開く")], [true, true], "言葉：公開されていない動画は「削除か非公開の可能性」と［YouTube で開く］で今の状態を確かめる案内");
  const jp = describeVideoPlaybackLimit(videoPlaybackLimit("ZGVXDsrSMRs", { now }));
  assertEqual([jp.message.includes("日本からは見られない"), jp.message.includes("YouTube でも再生できない")], [true, true], "言葉：日本から見られない動画は、YouTube でも見られない見込みと書く（［YouTube で開く］で見られるとは言わない）");
  assertEqual(describeVideoPlaybackLimit(null), null, "言葉：理由が無ければ何も出さない");
  // 印も API のデータ：確かめてから30日を過ぎたものは使わない
  const old = { ...v462File(iso(now.getTime() - HOUR)), notEmbeddable: [{ id: FANCAM, checkedAt: iso(now.getTime() - 30 * DAY) }] };
  setOfficialVideoStats(old, { now });
  assertEqual(videoPlaybackLimit(FANCAM, { now }), null, "理由：確かめてから30日を過ぎた印は使わない");
  resetOfficialVideoStats();
}

// ---- 4. 再生回数が別の動画の数にならない（動画 ID の対応） ----
function testViewCountMapping() {
  const now = new Date("2026-12-25T00:00:00Z");
  const fetchedAt = "2026-12-24T18:06:00.000Z";
  const mvSongs = SONGS.filter((song) => mainMvVideoId(song.id));
  const mvIds = mvSongs.map((song) => mainMvVideoId(song.id));
  assertEqual(new Set(mvIds).size, mvIds.length, "対応：どの2曲も同じ MV の動画を指さない");
  // 取得の応答の順番が違う・知らない ID が混ざっていても、ID で数を結ぶ
  const wanted = listAllOfficialVideos().map((video) => video.id);
  const items = wanted.map((id, index) => item(id, 1000 + index)).reverse();
  items.push(item("XXXXXXXXXXX", 99999));
  const { data } = buildVideoStats({ wantedIds: wanted, items, previous: null, now: new Date(fetchedAt) });
  assertEqual([Object.keys(data.videos).length, "XXXXXXXXXXX" in data.videos], [wanted.length, false], "対応：取りに行った動画の数だけ。頼んでいない ID の数は持たない");
  setOfficialVideoStats(data, { now });
  const mismatched = mvSongs.filter((song) => mvViewCount(song.id, { now })?.count !== 1000 + wanted.indexOf(mainMvVideoId(song.id)));
  assertEqual(mismatched.map((song) => song.id), [], `対応：${mvSongs.length}曲の MV の数が、どれもその曲の MV の動画 ID の数`);
  const fancam = describeVideoViewCount(FANCAM, { now });
  assertEqual(fancam.text, `再生回数 ${(1000 + wanted.indexOf(FANCAM)).toLocaleString("ja-JP")}回`, "対応：MV 以外の動画も、その動画 ID の数");
  // Topic の音源・ライブ映像だけの曲は、本編の MV を持たない（MV の数を出さない）
  const noMv = SONGS.filter((song) => !mainMvVideoId(song.id));
  assertEqual(noMv.every((song) => mvViewCount(song.id, { now }) === null), true, "対応：本編の MV が無い曲（Topic の音源・振り付け・ライブ映像だけ）は、MV の数を出さない");
  resetOfficialVideoStats();
}

// ---- 5. Topic の音源と MV の区別 ----
function testTopicAudio() {
  const audio = listAllOfficialVideos().filter(officialVideoIsTopicAudio);
  assertEqual(audio.map((video) => video.id).sort(), ["FFcBFWI0buc", "Rk-tGMNqWxU"], "Topic：＝LOVE - Topic の音源は2本（君だけの花道・Overture）");
  assertEqual(audio.every((video) => !video.isMainMv && video.channel === "topic" && officialVideoBadges(video).join() === "音源"), true, "Topic：音源は「音源」の札だけ（MV と言わない・本編の MV にしない）");
  assertEqual(listAllOfficialVideos().filter((video) => video.isMainMv).some(officialVideoIsTopicAudio), false, "Topic：本編の MV に Topic の音源が混ざらない");
  assertEqual(groupVideosByKind(officialVideosForSong("overture")).map((group) => [group.kind, group.label]), [["audio", "音源"]], "Topic：曲のページの見出しも「音源」（「そのほか」に入れない）");
  const mixed = groupVideosByKind([...officialVideosForSong("kimi-dake-no-hanamichi"), ...listAllOfficialVideos().filter((video) => video.kind === "other" && !officialVideoIsTopicAudio(video))]);
  assertEqual(mixed.map((group) => group.label), ["音源", "そのほか"], "Topic：ほかの「そのほか」の動画とは見出しを分ける（音源が先）");
  assertEqual(listAllOfficialVideos().every((video) => officialVideoBadges(video).length > 0), true, "Topic：どの動画にも札がある");
}

// ---- 6. 重複登録の点検 ----
function testDuplicates() {
  const real = checkOfficialVideoRegistrations();
  assertEqual([real.errors, real.sameContent], [[], []], "重複：今のデータに直すべき重複は無い（同じ ID・同じ曲を2回・songs.js の2曲が同じ動画・本編 MV の二重登録・中身が同じ2本目）");
  assertEqual(real.notes, ["songs.js の動画が図鑑にもある（図鑑の説明を使う）：8hsjYIlJbQE（866）"], "重複：わざと持っている重なりは1本だけ（866 のライブ映像。画面には1回だけ並ぶ）");
  assertEqual(SONGS.filter((song) => { const ids = officialVideosForSong(song.id).map((video) => video.id); return new Set(ids).size !== ids.length; }).map((song) => song.id), [], "重複：どの曲のページにも、同じ動画は1回だけ");
  // 作ったデータで、見つけられることを確かめる（データは変えない）
  const v = (id, extra = {}) => ({ id, channel: "equallove", kind: "dance", scope: "song", songIds: ["a"], label: `Dance ver.（${id.slice(0, 1)}）`, ...extra });
  const songs = [{ id: "a", youtubeUrl: "https://www.youtube.com/watch?v=AAAAAAAAAAA" }, { id: "b", youtubeUrl: "https://youtu.be/AAAAAAAAAAA" }, { id: "c", youtubeUrl: "https://www.youtube.com/watch?v=CCCCCCCCCCC", youtubeKind: "live" }];
  const found = checkOfficialVideoRegistrations({
    videos: [v("BBBBBBBBBBB"), v("BBBBBBBBBBB"), v("DDDDDDDDDDD", { songIds: ["a", "a"], scope: "multi" }), v("EEEEEEEEEEE", { memberIds: ["m", "m"] }), v("AAAAAAAAAAA"), v("CCCCCCCCCCC"), v("FFFFFFFFFFF", { songIds: ["c"], label: "同じ短い名前" }), v("GGGGGGGGGGG", { songIds: ["c"], label: "同じ短い名前" })],
    songs,
  });
  assertEqual(
    [found.errors.length, found.errors.some((text) => text.includes("同じ動画が2回：BBBBBBBBBBB")), found.errors.some((text) => text.includes("同じ曲を2回：DDDDDDDDDDD")), found.errors.some((text) => text.includes("同じメンバーを2回：EEEEEEEEEEE")), found.errors.some((text) => text.includes("songs.js の2曲が同じ動画：AAAAAAAAAAA")), found.errors.some((text) => text.includes("本編の MV を図鑑のデータにも書いた：AAAAAAAAAAA"))],
    [5, true, true, true, true, true],
    "重複：作ったデータの5つの重複を見つける"
  );
  assertEqual([found.notes.length, found.sameContent], [1, [["FFFFFFFFFFF", "GGGGGGGGGGG"]]], "重複：わざとの重なり（ライブ映像）は notes、中身が同じかもしれない2本は sameContent（人が見る）");
}

// ---- 7. ランキングを作らない（画面のコード） ----
async function testNoRanking() {
  const screen = await (await fetch("./js/officialVideosScreen.js", { cache: "no-store" })).text();
  const code = screen.split("\n").filter((line) => !line.trim().startsWith("//")).join("\n");
  assertEqual([/sort\([^)]*(count|views|viewCount)/i.test(code), /ランキング|人気順|不人気|順位/.test(code)], [false, false], "ランキング：再生回数の順の並び・順位・人気の言葉を図鑑の画面のコードに作らない（v468：TOP30 は mvViewTop30.js・mvTop30Screen.js だけ）");
}

// ---- 7b. 外から MV ギャラリーを直接開いたとき、最初の1回も描ける（v463 統合・qa11 の指摘） ----
// 開くたびの番号（openToken）を描いた後に進めていたので、後読みのギャラリーが「前の番号」を控え、読み終えても描かずに
// 「MV ギャラリーを読み込み中…」のまま止まっていた（ギャラリーの部品をまだ読んでいない、その回の最初の1回だけ）。
// 部品の読み込みはページで1回なので、画面の試験では再現できない。開く関数の中の順番（番号を進める → 描く）を確かめる
async function testTokenBeforeRender() {
  const screen = await (await fetch("./js/officialVideosScreen.js", { cache: "no-store" })).text();
  const start = screen.indexOf("export function openOfficialVideosPanel(");
  const end = screen.indexOf("\nexport function closeOfficialVideosPanel(", start);
  const body = start >= 0 && end > start ? screen.slice(start, end) : "";
  const tokenAt = body.indexOf("const token = ++openToken;");
  const renderAt = body.search(/\n\s*render\(\);/);
  assertEqual([tokenAt >= 0, renderAt >= 0, tokenAt >= 0 && renderAt >= 0 && tokenAt < renderAt], [true, true, true], "ギャラリーの後読み：開く関数は、番号を進めてから描く（最初の1回も「読み込み中…」で止まらない）");
}

// ---- 8. 画面（ブラウザのときだけ） ----
function waitFor(check, timeoutMs = 3000) {
  return new Promise((resolve) => {
    const started = Date.now();
    const tick = () => {
      if (check() || Date.now() - started > timeoutMs) resolve(check());
      else setTimeout(tick, 20);
    };
    tick();
  });
}

async function openSong(screen, songId, extra = {}) {
  const overlay = screen.openOfficialVideosPanel({ baseUrl: "./__no_such_dir__/", embedUrl: () => "./__no_such_dir__/embed.html", thumbnailUrl: (id) => `./__no_such_dir__/${id}.jpg`, ...extra });
  await screen.waitOfficialVideosPanelShown();
  overlay.querySelector(`.ovd-song-button[data-song-id="${songId}"]`).click();
  return overlay;
}

// 自分のサイトの再生回数のファイルを読む所だけ、作ったデータに差し替える（外へは行かない）
async function withStatsFile(file, run) {
  const realFetch = window.fetch;
  window.fetch = (url, init) => (String(url).endsWith("data/official-video-stats.json") ? Promise.resolve(new Response(JSON.stringify(file), { status: 200, headers: { "Content-Type": "application/json" } })) : realFetch(url, init));
  try {
    return await run();
  } finally {
    window.fetch = realFetch;
  }
}

async function testLimitedPlaybackUi(screen) {
  const fetchedAt = new Date(Date.now() - HOUR).toISOString();
  const dance = officialVideosForSong("tokubechu-shite").find((video) => video.kind === "dance-practice");
  const live = officialVideosForSong("tokubechu-shite").find((video) => video.kind === "live");
  const file = { ...v462File(fetchedAt), notEmbeddable: [{ id: FANCAM, checkedAt: fetchedAt }], blockedInJapan: [{ id: dance.id, checkedAt: fetchedAt }], unavailable: [{ id: live.id, since: fetchedAt }] };
  resetOfficialVideoStats();
  await withStatsFile(file, async () => {
    const overlay = await openSong(screen, "tokubechu-shite");
    // 開いたあとに読み込みが終わり、カードの1行だけが入れ替わる（refreshStatsLines）
    await waitFor(() => overlay.querySelectorAll(".ovd-video-warn").length >= 3);
    const card = (id) => overlay.querySelector(`.ovd-video[data-video-id="${id}"]`);
    assertEqual(
      [card(FANCAM).querySelector(".ovd-video-warn")?.textContent.includes("アプリの中では再生できません"), card(dance.id).querySelector(".ovd-video-warn")?.textContent.includes("日本からは見られない"), card(live.id).querySelector(".ovd-video-warn")?.textContent.includes("公開されていませんでした"), card(MV).querySelector(".ovd-video-warn")],
      [true, true, true, null],
      "画面：再生できない理由をカードに1行（読み込みのあとに入れ替える）。問題の無い MV には出さない"
    );
    card(FANCAM).querySelector(".ovd-thumb").click();
    const problem = card(FANCAM).querySelector(".ovd-embed-problem");
    assertEqual([overlay.querySelectorAll("iframe").length, Boolean(problem?.textContent.includes("ほかのアプリやサイトの中での再生が止められています")), card(FANCAM).classList.contains("is-embed-open")], [0, true, true], "画面：埋め込みが止められている動画は、埋め込みを作らずに理由を出す（枠は横いっぱい）");
    card(live.id).querySelector(".ovd-thumb").click();
    assertEqual([overlay.querySelectorAll(".ovd-embed-problem").length, overlay.querySelectorAll("iframe").length, card(live.id).querySelector(".ovd-embed-problem")?.textContent.includes("削除か非公開")], [1, 0, true], "画面：別の動画を押すと、前の案内は消えて新しい案内だけ（同時に1つ）");
    card(live.id).querySelector(".ovd-embed-problem-close").click();
    assertEqual([card(live.id).classList.contains("is-embed-open"), overlay.querySelectorAll(".ovd-embed-problem").length], [false, 0], "画面：［サムネイルに戻る］で元のカードに戻る");
    card(MV).querySelector(".ovd-thumb").click();
    assertEqual(overlay.querySelectorAll("iframe").length, 1, "画面：問題の無い動画は今まで通り埋め込みで再生");
    screen.closeOfficialVideosPanel();
  });
  resetOfficialVideoStats();
}

async function testTopicBadgeUi(screen) {
  const overlay = await openSong(screen, "overture");
  const badge = overlay.querySelector('.ovd-video[data-video-id="FFcBFWI0buc"] .ovd-badge');
  assertEqual([badge?.textContent, badge?.classList.contains("ovd-badge--audio"), overlay.querySelector(".ovd-kind-title")?.textContent, overlay.querySelector('.ovd-video[data-video-id="FFcBFWI0buc"] .ovd-video-channel')?.textContent.includes("Topic")], ["音源", true, "音源", true], "画面：Topic の音源は「音源」の札（色を変える）・見出しも「音源」・投稿元に Topic");
  screen.closeOfficialVideosPanel();
}

// 閉じる・別の動画・タブ・画面の切り替え・戻る：埋め込みは消えて、いつも1つだけ
async function testOneEmbedAlways(screen) {
  resetOfficialVideoStats();
  // 公演から探す：2本続けて押しても1つ。タブを変えると0
  const overlay = screen.openOfficialVideosPanel({ baseUrl: "./__no_such_dir__/", embedUrl: () => "./__no_such_dir__/embed.html", thumbnailUrl: (id) => `./__no_such_dir__/${id}.jpg`, tab: "shows" });
  await screen.waitOfficialVideosPanelShown();
  const thumbs = overlay.querySelectorAll(".ovd-thumb");
  thumbs[0].click();
  thumbs[1].click();
  assertEqual(overlay.querySelectorAll("iframe").length, 1, "1つだけ：公演から探すで2本続けて押しても、埋め込みは1つ");
  overlay.querySelector('.ovd-tab[data-tab="songs"]').click();
  assertEqual(overlay.querySelectorAll("iframe").length, 0, "1つだけ：タブを変えると止まる");
  overlay.querySelector('.ovd-song-button[data-song-id="tokubechu-shite"]').click();
  overlay.querySelector(".ovd-thumb").click();
  overlay.querySelector(".ovd-toc .ovd-chip")?.click();
  assertEqual(overlay.querySelectorAll("iframe").length, 1, "1つだけ：曲のページの目次を押しても、再生中の1つはそのまま（増えない）");
  // 端末の「戻る」（js/appHistory.js は ID が -close で終わる見えているボタンを押す）：曲のページ → 一覧（止まる）
  const backTarget = [...overlay.querySelectorAll('[id$="-close"]')].find((node) => !node.hidden);
  backTarget.click();
  assertEqual([overlay.querySelectorAll("iframe").length, overlay.hidden], [0, false], "戻る：曲のページで端末の戻る → 一覧へ戻り、再生は止まる");
  screen.closeOfficialVideosPanel();
  // 画面の切り替え（showScreen が body の data-screen を変える）→ 図鑑を閉じて止める
  const before = document.body.dataset.screen;
  try {
    document.body.dataset.screen = "musicHub";
    const again = await openSong(screen, "tokubechu-shite");
    again.querySelector(".ovd-thumb").click();
    document.body.dataset.screen = "musicHub"; // 同じ画面の名前のままの書き直しでは閉じない
    await new Promise((resolve) => setTimeout(resolve, 0));
    assertEqual([again.hidden, again.querySelectorAll("iframe").length], [false, 1], "画面の切り替え：同じ画面のままなら閉じない");
    document.body.dataset.screen = "quiz";
    await new Promise((resolve) => setTimeout(resolve, 0));
    assertEqual([again.hidden, document.querySelectorAll(".ovd-overlay iframe").length], [true, 0], "画面の切り替え：再生中に別の画面へ移ったら、図鑑を閉じて再生を止める");
    document.body.dataset.screen = "start";
    await new Promise((resolve) => setTimeout(resolve, 0));
    assertEqual(again.hidden, true, "画面の切り替え：閉じたあとは見張らない（開き直さない・エラーにならない）");
  } finally {
    if (before === undefined) delete document.body.dataset.screen;
    else document.body.dataset.screen = before;
  }
}

// 電波が無いまま読み込みが終わったとき（ブラウザの「つながりません」の画面）→ 案内に切り替える
async function testOfflineAfterStart(screen) {
  let online = true;
  const overlay = await openSong(screen, "tokubechu-shite", { isOnline: () => online });
  overlay.querySelector(".ovd-thumb").click();
  const frame = overlay.querySelector("iframe");
  online = false;
  await waitFor(() => !frame.isConnected, 4000);
  const problem = overlay.querySelector(".ovd-embed-problem");
  assertEqual([frame.isConnected, Boolean(problem?.textContent.includes("電波が無い"))], [false, true], "電波：再生を始めたあとに電波が切れて読み込みが終わったら、埋め込みを外して案内を出す");
  screen.closeOfficialVideosPanel();
}

// 押せる所は 44px 以上（種類別のボタン・目次・［YouTube で開く］・サムネイル・タブ・［×］・［‹ 一覧へ］・［サムネイルに戻る］）
async function testTargetSizes(screen) {
  const overlay = await openSong(screen, "tokubechu-shite", { isOnline: () => false });
  overlay.querySelector(".ovd-thumb").click(); // 電波なしの案内（［サムネイルに戻る］）を出す
  // 見えている押せる所の高さを、その画面にいる間に測る（一覧へ戻ると曲のページの部品は外れるため）
  const measure = (selector) => [...overlay.querySelectorAll(selector)].filter((node) => node.getClientRects().length > 0).map((node) => [node.className, node.getBoundingClientRect().height]);
  const page = measure(".ovd-back, .ovd-close, .ovd-toc .ovd-chip, .ovd-thumb, .ovd-open, .ovd-embed-problem-close, .ovd-foot a");
  overlay.querySelector(".ovd-back").click();
  const list = measure(".ovd-tab, .ovd-chips .ovd-chip, .ovd-song-button, .ovd-search");
  const small = [...page, ...list].filter(([, height]) => height < 44 - 0.5).map(([name, height]) => `${name}:${Math.round(height)}`);
  assertEqual([page.length > 5 && list.length > 5, small], [true, []], `押しやすさ：図鑑の押せる所はどれも高さ 44px 以上（${page.length + list.length}か所）`);
  screen.closeOfficialVideosPanel();
}

async function testRegistration() {
  const html = await (await fetch("./tests.html", { cache: "no-store" })).text();
  assertEqual(html.includes('import { runOfficialVideosV463Tests } from "./tests/officialVideosV463.test.js";') && html.includes("await runOfficialVideosV463Tests();"), true, "登録：tests.html に入っている");
}

export async function runOfficialVideosV463Tests() {
  console.log("--- MV・公式動画図鑑の最後の改善（v463 mvui11） ---");
  testReuseLimit();
  testPlaybackMarksCore();
  testPlaybackLimitApp();
  testViewCountMapping();
  testTopicAudio();
  testDuplicates();
  await testNoRanking();
  await testTokenBeforeRender();
  if (typeof document === "undefined") return;
  await testRegistration();
  const screen = await import("../js/officialVideosScreen.js");
  resetOfficialVideoStats();
  await testLimitedPlaybackUi(screen);
  await testTopicBadgeUi(screen);
  await testOneEmbedAlways(screen);
  await testOfflineAfterStart(screen);
  await testTargetSizes(screen);
  resetOfficialVideoStats();
}
