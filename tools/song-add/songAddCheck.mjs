// 新曲を足したときの「反映漏れ」を、1曲ずつ機械的に確かめる点検（2026-12-17 v456 song5 新設）。
//
// 使い方：
//   ・コマンド：node tools/song-add/check-new-song.mjs <曲id>（説明と順番どおりの手順は tools/song-add/README.md）
//   ・テスト　：tests/songAddCheckV456.test.js が、合成の新曲（テストの中だけの曲）と今の全曲で確かめる
//
// 【決まり】
// ・データは読むだけ。書き換えない。DOM・端末の保存場所・通信・ファイルに触れない（node と tests.html の両方から import できるように）。
//   ファイルを見る部分（端末に配る音源・歌詞の置き場所、配布用データの manifest、git の前の版）は check-new-song.mjs が受け持ち、
//   結果だけを ctx.local・ctx.base で渡す。
// ・データは ctx（下の loadAppSongContext() が作る、または テストが合成した写し）から受け取る。
//   本番のデータに合成の曲を足さずに、「足したらどう見えるか」を試せるようにするため。
// ・歌詞・コールの中身は読まない（曲 ID とファイルがあるかだけ）。
// ・判定の結果は1件ずつ { area, key, status, need, message }。
//     status "ok"      … 反映されている
//     status "missing" … 漏れ（直さないと、どこかの画面・モードに出ない、または食い違う）
//     status "warn"    … 人の目で確かめる所（任意の項目・推定の判定）
//     status "info"    … 自動で反映される所・この曲には関係しない所（何もしなくてよい）
//     need：「必須」「条件つき」「任意」「自動」「手作業」（README のチェックリストと同じ言葉）
//
// 【元にした決まり】（それぞれのファイルのコメントと tools/data-check/checks.mjs）
//   曲 ID：音源のファイル名 `${id}.mp3`・歌詞 `${id}-timing.json` にもそのまま使う（songs.js の id の説明）
//   クイズに出す：audioMetadata.js に載っている曲だけ（js/songReadiness.js の isQuizReadySong）
//   カテゴリの絞り込み：js/quiz.js の filterSongsByCategory（表題曲／表題曲＋全員曲／全曲）
//   歌詞クイズ：Overture だけ対象外（js/lyricsQuizQuestionBuilder.js の LYRICS_QUIZ_INELIGIBLE_SONG_IDS）
//   センター：ソロ曲・2人のユニット曲・特別収録曲のほかは center・centerType・centerSources が要る（checks.mjs の checkCenters）
//   CD 図鑑：cdBonus.js にある作品の曲は、どれかの TYPE の曲目に songId で載る（checks.mjs の checkCd）

// 曲 ID の決まり：半角の英小文字・数字をハイフンでつなぐ（例：koi-hajimemashita、24-7、866）
export const SONG_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// 歌詞クイズの対象外の曲（js/lyricsQuizQuestionBuilder.js と同じ。テストで本物の関数と同じ結果か確かめる）
export const LYRICS_QUIZ_INELIGIBLE_IDS = Object.freeze(["overture"]);

// songs.js で必ず要る項目（tools/data-check/checks.mjs の checkSongs と同じ）
const REQUIRED_SONG_FIELDS = ["id", "title", "category", "releaseDate", "single", "difficulty", "workId"];

// 曲を足したときに数が変わる「数の決め打ち」があるテスト（2026-12-17 時点で確かめた所）。
// 合成ではなく本当の新曲を songs.js に足したら、ここに書いた期待値を新しい数に直す（理由をコメントに書く）。
export const HARDCODED_COUNT_TESTS = Object.freeze([
  { file: "tests/centerSheet.test.js", what: "センターの1枚表の曲の数（今 83＝Overture 以外）・行の数（今 23）・シングルの数（今 21）", when: "曲を足したとき（新しいシングルなら行とシングルの数も）" },
  { file: "tests/cdSales.test.js", what: "シングルの数（今 21）", when: "新しいシングルを足したとき" },
  { file: "tests/discographyAuto.test.js", what: "シングルの数（今 21）", when: "新しいシングルを足したとき" },
  { file: "tests/cdBonus.test.js", what: "CD 図鑑の作品のカードの数（今 22）", when: "cdBonus.js に作品を足したとき" },
  { file: "tests/onlineBattleQuizCatalog.test.js", what: "「今の曲の一覧の署名＝古いアプリの署名」の期待値（36〜39行目）を「違う」に変える。LEGACY_QUIZ_CATALOG_SIGNATURE の値は変えない", when: "クイズに出せる曲が変わったとき（音源の情報を足したとき）" },
  { file: "tests/songDataConsistency.test.js", what: "全曲の整合性（数の決め打ちは無いが、新曲の書き漏れで落ちる）", when: "いつも" },
  { file: "tests/dataCheckV452.test.js", what: "tools/data-check の点検（error 0 件）", when: "いつも" },
]);

const isIsoDate = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
// 曲名の表記の差（全角・半角・空白・記号）を消して比べる（tools/data-check/checks.mjs の looseTitleKey と同じ考え方）
export function looseTitle(text) {
  return String(text ?? "").normalize("NFKC").replace(/[\s「」『』"“”'’!！?？、。・〜~♡☆★.,:：]/g, "").toLowerCase();
}
// 曲名に漢字が入っているか（読み searchReading が無いと、検索・質問AI・音声の答えで読みから探せない）
const hasKanji = (text) => /[㐀-鿿]/.test(String(text ?? ""));

// カテゴリの絞り込み（js/quiz.js の filterSongsByCategory と同じ決まり）で、この曲が入る選び方
export function categoryFiltersOf(song, CATEGORY) {
  const filters = ["all"];
  if (song.category === CATEGORY.TITLE_TRACK || song.category === CATEGORY.GROUP_SONG) filters.unshift("title-and-group");
  if (song.category === CATEGORY.TITLE_TRACK) filters.unshift("title-track");
  return filters;
}
const CATEGORY_FILTER_LABELS = { "title-track": "表題曲", "title-and-group": "表題曲＋全員曲", all: "全曲" };

// 1曲の点検。ctx はデータの写し（loadAppSongContext() の戻り値、またはテストの合成）
//   ctx.local（任意）：{ audioIds:Set, lyricsIds:Set, packs:[{ name, packKind, songIds }] }（check-new-song.mjs がファイルから作る）
//   options.today：発売前かどうかの判定に使う日（YYYY-MM-DD）
export function checkSongAddition(songId, ctx, options = {}) {
  const results = [];
  const add = (area, key, status, need, message) => results.push({ area, key, status, need, message });
  const { CATEGORY } = ctx;
  const song = ctx.songs.find((entry) => entry.id === songId) ?? null;
  const today = options.today ?? null;

  // ---- 1. 曲 ID と songs.js ----
  if (!SONG_ID_PATTERN.test(String(songId ?? ""))) add("曲ID", "id-format", "missing", "必須", `曲 ID「${songId}」が決まり（半角の英小文字・数字をハイフンでつなぐ）に合わない。音源 ${songId}.mp3 の名前にも使う`);
  else add("曲ID", "id-format", "ok", "必須", "曲 ID の形は決まりどおり");
  if (!song) {
    add("楽曲一覧", "songs", "missing", "必須", "js/data/songs.js の SONGS に無い（どの画面・モードにも出ない。配布用データの読み込みも「songs.js に無い曲」として断られる）");
    return summarize(songId, null, results);
  }
  const sameIdCount = ctx.songs.filter((entry) => entry.id === songId).length;
  if (sameIdCount > 1) add("楽曲一覧", "songs-dup", "missing", "必須", `曲 ID が songs.js に ${sameIdCount} 回ある`);
  const lackFields = REQUIRED_SONG_FIELDS.filter((key) => song[key] === undefined || song[key] === null || song[key] === "");
  if (lackFields.length) add("楽曲一覧", "songs-fields", "missing", "必須", `songs.js の項目が無い：${lackFields.join("・")}`);
  else add("楽曲一覧", "songs-fields", "ok", "必須", `songs.js に登録済み（${song.title}／${song.category}／${song.releaseDate}）`);
  if (!Object.values(CATEGORY).includes(song.category)) add("楽曲一覧", "category", "missing", "必須", `曲の種類「${song.category}」が CATEGORY の値ではない`);
  if (song.releaseDate && !isIsoDate(song.releaseDate)) add("楽曲一覧", "release-date", "missing", "必須", `発売日「${song.releaseDate}」が YYYY-MM-DD ではない`);
  if (!Number.isFinite(song.introLeadInSec)) add("楽曲一覧", "intro-lead-in", "warn", "条件つき", "introLeadInSec（曲の頭の無音の秒数）が無い。無音がほぼ無ければ 0 を書く");
  const sameTitle = ctx.songs.filter((entry) => entry.id !== songId && looseTitle(entry.title) === looseTitle(song.title));
  if (sameTitle.length) add("楽曲一覧", "title-dup", "warn", "手作業", `ほかの曲と曲名がほぼ同じ（${sameTitle.map((entry) => entry.id).join("・")}）。選択肢・検索・質問AIで区別できるか確かめる`);
  if (hasKanji(song.title) && !song.searchReading) add("楽曲一覧", "reading", "missing", "条件つき", "曲名に漢字があるのに searchReading（ひらがなの読み）が無い（曲名の検索・質問AI・音声の答えで読みから探せない）");
  else if (!song.searchReading && /[A-Za-z]/.test(song.title)) add("楽曲一覧", "reading", "warn", "任意", "英字の曲名。searchReading（カタカナ読みのひらがな）を書くと「すい」のような途中の入力でも見つかる");
  else add("楽曲一覧", "reading", "ok", "条件つき", song.searchReading ? `読み：${song.searchReading}` : "かな・数字だけの曲名（読みは無くてよい）");
  if (!song.youtubeUrl) add("楽曲一覧", "youtube", "warn", "任意", "youtubeUrl が無い（収録曲一覧の動画のボタンが出ない。MV 公開後に足す）");

  // ---- 2. 作品（discography.js）と CD 図鑑（cdBonus.js） ----
  const work = ctx.discography.find((entry) => entry.workId === song.workId) ?? null;
  if (!work) add("CD・作品", "work", "missing", "必須", `作品 ${song.workId} が discography.js の作品の枠に無い（workId は single-22・album-02・digital-05 のような形。作品の詳細・センター表に出ない）`);
  else {
    const sameWork = ctx.songs.filter((entry) => entry.workId === song.workId);
    const dates = [...new Set(sameWork.map((entry) => entry.releaseDate))];
    if (dates.length > 1) add("CD・作品", "work-date", "missing", "必須", `同じ作品 ${song.workId} の曲で発売日が違う：${dates.join("・")}`);
    else add("CD・作品", "work", "ok", "必須", `作品 ${song.workId}（${work.type}）に入る（同じ作品の曲 ${sameWork.length} 曲）`);
    if (work.type === "single" && !sameWork.some((entry) => entry.category === CATEGORY.TITLE_TRACK)) add("CD・作品", "work-title", "warn", "手作業", `シングル ${song.workId} に表題曲がまだ無い（カップリングだけ先に足した？）`);
  }
  const cdWork = ctx.cdBonusWorks.find((entry) => entry.workId === song.workId) ?? null;
  if (!cdWork) {
    if (work && (work.type === "single" || work.type === "album")) add("CD・作品", "cd-bonus", "missing", "必須", `CD 図鑑（cdBonus.js）に作品 ${song.workId} が無い（CD の TYPE・曲目・特典を公式 DISCOGRAPHY から写す。発売前で TYPE が未発表なら、発表を待つ）`);
    else add("CD・作品", "cd-bonus", "info", "条件つき", "CD の作品ではない（配信限定・特別曲）ので CD 図鑑には要らない");
  } else {
    if (cdWork.releaseDate !== song.releaseDate) add("CD・作品", "cd-date", "missing", "必須", `発売日 ${song.releaseDate} が CD 図鑑の ${cdWork.releaseDate} と違う`);
    const types = cdWork.types.filter((type) => (type.tracks ?? []).some((track) => track.songId === song.id && !track.instrumental && !track.version)).map((type) => type.id);
    if (types.length === 0) add("CD・作品", "cd-tracks", "missing", "必須", `CD 図鑑の ${song.workId} のどの TYPE の曲目にも songId「${song.id}」が無い`);
    else {
      const label = /（Type-([^）〈]*)/.exec(song.single ?? "")?.[1] ?? null;
      if (types.length < cdWork.types.length && label !== types.join("/")) add("CD・作品", "cd-type-label", "missing", "必須", `一部の TYPE（${types.join("/")}）にだけ入っている。songs.js の single に「（Type-${types.join("/")}）」を書く${label ? `（今は Type-${label}）` : ""}`);
      else if (types.length === cdWork.types.length && label) add("CD・作品", "cd-type-label", "missing", "必須", `全部の TYPE に入っているのに single に「（Type-${label}）」が付いている`);
      else add("CD・作品", "cd-tracks", "ok", "必須", `CD 図鑑の曲目に載っている（TYPE ${types.join("/")}）`);
    }
  }
  const salesWork = (ctx.cdSalesWorkIds ?? null);
  if (salesWork && work && (work.type === "single" || work.type === "album")) {
    if (salesWork.has(song.workId)) add("CD・作品", "cd-sales", "ok", "条件つき", "売上の記録（cdSales.js）に作品がある");
    else add("CD・作品", "cd-sales", "warn", "条件つき", `売上の記録（cdSales.js）に作品 ${song.workId} が無い（発売後、オリコンなどの公表された数が出てから足す）`);
  }

  // ---- 3. 音源の情報とゲームの全モード ----
  const meta = ctx.audioMetadata[song.id] ?? null;
  const quizReady = Boolean(meta);
  if (!meta) {
    add("ゲームの全モード", "audio-metadata", "missing", "必須", "audioMetadata.js に音源の情報が無い → どのクイズにも出題されない（音源の準備がない曲＝「公式発表済み」の札だけ。音源を assets/audio/local に置いて python dev/generate_audio_metadata.py で作り直す。手で書かない）");
  } else {
    const okDuration = Number.isFinite(meta.durationSec) && meta.durationSec > 10;
    const okOutro = Number.isFinite(meta.outroStartSec) && meta.outroStartSec > 0 && meta.outroStartSec < meta.durationSec;
    if (!okDuration || !okOutro) add("ゲームの全モード", "audio-metadata", "missing", "必須", `音源の情報の値がおかしい（durationSec ${meta.durationSec}・outroStartSec ${meta.outroStartSec}）。ランダム再生・アウトロの再生位置が決まらない`);
    else {
      const filters = categoryFiltersOf(song, CATEGORY).map((key) => CATEGORY_FILTER_LABELS[key]);
      add("ゲームの全モード", "quiz-modes", "ok", "自動", `クイズに出る：イントロ・ランダム再生・アウトロ・一瞬・タイムアタック・オリジナル問題・1台で対戦・オンライン対戦・パーティー（カテゴリの絞り込み：${filters.join("／")}）`);
    }
  }
  if (song.category === CATEGORY.SPECIAL) add("ゲームの全モード", "special", "info", "自動", "特別収録曲は「全曲」のときだけ出題される（表題曲・表題曲＋全員曲には出ない）");
  if (today && isIsoDate(song.releaseDate) && song.releaseDate > today) add("ゲームの全モード", "pre-release", "info", "自動", `発売前（${song.releaseDate}）。曲の一覧に「発売前」の札が出る`);

  // ---- 4. 歌詞クイズ ----
  if (LYRICS_QUIZ_INELIGIBLE_IDS.includes(song.id)) add("歌詞クイズ", "lyrics", "info", "自動", "歌詞の無い曲として歌詞クイズの対象外");
  else if (!quizReady) add("歌詞クイズ", "lyrics", "info", "条件つき", "音源の情報が無いので、歌詞があっても歌詞クイズには出ない（音源を先に）");
  else if (ctx.local?.lyricsIds) {
    if (ctx.local.lyricsIds.has(song.id)) add("歌詞クイズ", "lyrics", "ok", "必須", `歌詞のタイミング（assets/lyrics/local/${song.id}-timing.json）がある。配布用データに入れて端末に読み込むと歌詞クイズに出る`);
    else add("歌詞クイズ", "lyrics", "missing", "必須", `歌詞のタイミング assets/lyrics/local/${song.id}-timing.json が無い（tools/lyrics-pipeline で作る。無いと歌詞クイズ・歌詞の検索に出ない）`);
  } else add("歌詞クイズ", "lyrics", "warn", "手作業", "歌詞のファイルの有無は調べていない（--local で個人アーカイブの場所を渡すと確かめる）");
  if (!LYRICS_QUIZ_INELIGIBLE_IDS.includes(song.id)) add("歌詞クイズ", "lyrics-uniqueness", "info", "手作業", "歌詞の行が他の曲と同じでないかの確認（歌詞クイズ対戦の「答えが1曲に決まらない行」）は、歌詞を入れたあとアプリの仕組みが端末で自動で計算する。手で決めた除外（lyricsUniquenessManualList.js）が要るかは node tools/lyrics-uniqueness/check-manual-fingerprints.mjs で確かめる");

  // ---- 5. センター ----
  const singers = Array.isArray(song.members) ? song.members : null;
  const isSolo = singers?.length === 1;
  const isDuo = singers?.length === 2 && song.category === CATEGORY.UNIT_SONG;
  const hasCenter = Array.isArray(song.center) && song.center.length > 0;
  if (!hasCenter) {
    if (song.category === CATEGORY.SPECIAL || isSolo || isDuo) add("センター", "center", "info", "条件つき", "ソロ曲・2人の曲・特別収録曲なのでセンターは要らない");
    else add("センター", "center", "missing", "必須", "center・centerType が無い（歴代センター・センターの1枚表・個人ページ・質問AIのセンターの答えに出ない。未発表なら発表を待ち、centerSources.js に根拠の状態を書く）");
  } else {
    const shape = song.centerType;
    const shapeOk = shape === "all" ? song.center.length === 1 && song.center[0] === "全員"
      : shape === "single" ? song.center.length === 1
      : shape === "double" ? song.center.length === 2
      : shape === "multi" ? song.center.length >= 3 : false;
    const unknown = song.center.filter((name) => name !== "全員" && !ctx.memberNames.has(name));
    const notSinging = singers ? song.center.filter((name) => name !== "全員" && !singers.includes(name)) : [];
    if (!shapeOk) add("センター", "center-type", "missing", "必須", `centerType「${shape}」と center（${song.center.join("・")}）の人数が合わない`);
    if (unknown.length) add("センター", "center-member", "missing", "必須", `センター「${unknown.join("・")}」が members.js に無い`);
    if (notSinging.length) add("センター", "center-singer", "missing", "必須", `センター「${notSinging.join("・")}」が歌唱メンバー（members）に入っていない`);
    if (!ctx.centerSources[song.id]) add("センター", "center-source", "missing", "必須", "センターの根拠（js/data/centerSources.js）が無い");
    if (shapeOk && !unknown.length && !notSinging.length && ctx.centerSources[song.id]) add("センター", "center", "ok", "必須", `センター：${song.center.join("・")}（根拠：${ctx.centerSources[song.id].kind ?? "記載あり"}）`);
  }

  // ---- 6. ユニット・歌唱メンバー ----
  if (song.category === CATEGORY.UNIT_SONG && !(singers?.length > 0)) add("ユニット", "unit-members", "missing", "必須", "ユニット曲なのに歌唱メンバー（members）が無い（個人ページのユニット曲・質問AIの「〇〇が歌った曲」に出ない）");
  else if (singers?.length) {
    const unknown = singers.filter((name) => !ctx.memberNames.has(name));
    if (unknown.length) add("ユニット", "unit-members", "missing", "必須", `歌唱メンバー「${unknown.join("・")}」が members.js に無い（名前の字を確かめる。例：髙松・齊藤）`);
    else {
      // 理由つきの例外（卒業ソングなど。tools/data-check/checks.mjs の KNOWN_EXCEPTIONS）の曲は確かめない
      const isKnownException = (ctx.knownExceptions?.releasedAfterGraduation ?? []).includes(song.id);
      const notActive = isKnownException ? [] : singers.filter((name) => {
        const member = ctx.membersByName.get(name);
        return member && isIsoDate(song.releaseDate) && ((member.joinDate && member.joinDate > song.releaseDate) || (member.graduationDate && member.graduationDate < song.releaseDate));
      });
      if (notActive.length) add("ユニット", "unit-active", "warn", "手作業", `発売日に在籍していない人がいる：${notActive.join("・")}（本当の例外なら tools/data-check/checks.mjs の KNOWN_EXCEPTIONS に理由と出典を書く）`);
      else add("ユニット", "unit-members", "ok", "条件つき", `歌唱メンバー ${singers.length} 人（${song.category}）`);
    }
  } else add("ユニット", "unit-members", "info", "条件つき", "members の無い曲（表題曲・全員曲・特別収録曲＝そのときの全員）");

  // ---- 7. MV の台帳・質問AI・検索 ----
  const ledger = ctx.mvLedger.find((row) => row.songId === song.id) ?? null;
  if (!ledger) add("質問AI・MV", "mv-ledger", "missing", "必須", "MV の台帳（js/data/seichiMvLedger.js）に行が無い（質問AIの MV の答え・MV 図鑑・聖地の MV に出ない。MV が無ければ mv: \"none\" の行を書く）");
  else {
    const official = ledger.mv === "official";
    if (official && song.youtubeKind) add("質問AI・MV", "mv-kind", "missing", "必須", `台帳は公式 MV なのに songs.js に youtubeKind「${song.youtubeKind}」がある`);
    else if (!official && song.youtubeUrl && !song.youtubeKind) add("質問AI・MV", "mv-kind", "missing", "必須", "台帳は公式 MV ではないのに、songs.js の youtubeUrl に youtubeKind（choreography／live／audio）が無い（ボタンが「MVを見る」になってしまう）");
    else add("質問AI・MV", "mv-ledger", "ok", "必須", `MV の台帳：${ledger.mv}`);
  }
  add("質問AI・MV", "qa", "info", "自動", "質問AI・全体の検索・音声の答え・パーティーの曲名の聞き取りは songs.js から自動で作る（曲名・読み・searchAliases）。ファンの呼び方（略称）があれば searchAliases に足す");

  // ---- 8. セトリ ----
  const performances = ctx.setlistPerformances.filter((perf) => (perf.items ?? []).some((item) => item.songId === song.id));
  const solo = (ctx.memberSoloSetlists ?? []).filter((perf) => (perf.items ?? []).some((item) => item.songId === song.id));
  const looseKey = looseTitle(song.title);
  const unlinked = ctx.setlistPerformances.filter((perf) => (perf.items ?? []).some((item) => !item.songId && looseTitle(item.title) === looseKey));
  if (unlinked.length) add("セトリ", "setlist-unlinked", "missing", "条件つき", `セトリに曲名「${song.title}」の行があるのに曲 ID が無い：${unlinked.map((perf) => perf.id).slice(0, 5).join("・")}（予習・復習・ライブの記録に入らない）`);
  else if (performances.length + solo.length) add("セトリ", "setlist", "ok", "条件つき", `セトリに ${performances.length + solo.length} 公演（ライブ ${performances.length}・ソロ ${solo.length}）`);
  else add("セトリ", "setlist", "info", "条件つき", "まだどのセトリにも無い（ライブで歌われたら、確かめた過去の公演だけ setlists.js に曲 ID つきで足す）");

  // ---- 9. 配布用データ（data-packs）・端末への音源の追加 ----
  if (ctx.local?.audioIds) {
    if (ctx.local.audioIds.has(song.id)) add("配布用データ", "audio-file", "ok", "必須", `音源 assets/audio/local/${song.id}.mp3 がある`);
    else add("配布用データ", "audio-file", quizReady ? "missing" : "warn", "必須", `音源 assets/audio/local/${song.id}.mp3 が無い（ファイル名は曲 ID と同じにする）`);
  }
  if (ctx.local?.packs) {
    const inPacks = ctx.local.packs.filter((pack) => (pack.songIds ?? []).includes(song.id));
    const full = ctx.local.packs.find((pack) => pack.packKind === "full") ?? null;
    if (!ctx.local.packs.length) add("配布用データ", "packs", "warn", "手作業", "data-packs に manifest.json が1つも無い（配布用データを作るときに python dev/generate_full_pack.py と dev/package_zip.py を使う）");
    else {
      if (full && !(full.songIds ?? []).includes(song.id)) add("配布用データ", "pack-full", "missing", "必須", `全曲パック（${full.name}）に入っていない（python dev/generate_full_pack.py で作り直す）`);
      // 差分パック：前の版（--base）に無かった曲＝今回足す曲だけ確かめる（前からある曲は全曲パックで配っている）
      const isNewSinceBase = Boolean(ctx.base?.songIds) && !ctx.base.songIds.includes(song.id);
      if (!inPacks.some((pack) => pack.packKind === "incremental")) {
        if (isNewSinceBase) add("配布用データ", "pack-incremental", "warn", "条件つき", `前の版（${ctx.base.ref}）に無い新曲なのに、差分パック（例：data-packs/22nd/manifest.json の songIds）に入っていない（今使っている人へ配るとき要る）`);
        else if (!ctx.base) add("配布用データ", "pack-incremental", "info", "条件つき", "差分パックには入っていない（新曲なら、今使っている人へ配る差分パックにも入れる。--base=master を付けると新曲だけ確かめる）");
      }
      if (inPacks.length) add("配布用データ", "packs", "ok", "必須", `入っているパック：${inPacks.map((pack) => pack.name).join("・")}`);
    }
  } else add("配布用データ", "packs", "warn", "手作業", "配布用データの manifest は調べていない（--local で個人アーカイブの場所を渡すと確かめる）");
  add("配布用データ", "device-import", "info", "自動", "今の端末への追加：アプリの songs.js に曲がある版を先に公開する（古いアプリは「songs.js に登録されていない曲」として断る）。同じ曲の音源・歌詞は内容のハッシュで「新しい・同じ・入れ替え」を自動で決める");

  // ---- 10. そのほか自動のもの ----
  add("バックアップ", "backup", "info", "自動", "お気に入り・履歴・苦手曲などは曲 ID だけを保存するので、バックアップ・引き継ぎ・統合に手直しは要らない（音源・歌詞はバックアップに入らず、配布用データから入れ直す）");
  add("sw.js", "sw", "info", "自動", "曲を足すだけなら sw.js の一覧は変えない（js/data/songs.js などは登録済み。音源はキャッシュせず端末の保存場所に入る）。CACHE_VERSION は公開のときに上げる");

  return summarize(songId, song, results);
}

function summarize(songId, song, results) {
  const missing = results.filter((entry) => entry.status === "missing");
  const warns = results.filter((entry) => entry.status === "warn");
  return { songId, title: song?.title ?? null, ok: missing.length === 0, missing, warns, results };
}

// アプリ全体で1回だけ確かめること（曲ごとではない）。ctx.base は check-new-song.mjs が git の前の版から作る
//   戻り値：結果の配列（形は checkSongAddition と同じ）
export function checkReleaseLevel(ctx) {
  const results = [];
  const add = (area, key, status, need, message) => results.push({ area, key, status, need, message });
  const ids = ctx.songs.map((song) => song.id);
  const dup = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (dup.length) add("楽曲一覧", "dup", "missing", "必須", `曲 ID が重なっている：${[...new Set(dup)].join("・")}`);
  if (ctx.base) {
    const added = ids.filter((id) => !ctx.base.songIds.includes(id));
    const removed = ctx.base.songIds.filter((id) => !ids.includes(id));
    const addedReady = added.filter((id) => ctx.audioMetadata[id]);
    if (!added.length && !removed.length) add("対戦の版", "songs-version", "info", "自動", `前の版（${ctx.base.ref}）から曲の増減なし`);
    else if (ctx.base.songsDataVersion === ctx.songsDataVersion) add("対戦の版", "songs-version", addedReady.length || removed.length ? "missing" : "warn", "必須", `曲が増減した（足した ${added.join("・") || "なし"}／消した ${removed.join("・") || "なし"}）のに SONGS_DATA_VERSION が ${ctx.songsDataVersion} のまま（1台で対戦のコードが古い版と食い違う。1つ上げる。上限 31）`);
    else add("対戦の版", "songs-version", "ok", "必須", `SONGS_DATA_VERSION ${ctx.base.songsDataVersion} → ${ctx.songsDataVersion}`);
  } else add("対戦の版", "songs-version", "warn", "手作業", "前の版と比べていない（--base=master で、曲が増えたのに SONGS_DATA_VERSION を上げ忘れていないか確かめる）");
  if (ctx.local?.packs) {
    ctx.local.packs.forEach((pack) => {
      const unknown = (pack.songIds ?? []).filter((id) => !ids.includes(id));
      if (unknown.length) add("配布用データ", `pack-${pack.name}`, "missing", "必須", `${pack.name} の manifest に songs.js に無い曲 ID：${unknown.join("・")}（このパックは読み込みで断られる）`);
    });
  }
  add("テストの数", "hardcoded", "warn", "手作業", `数の決め打ちがあるテスト：${HARDCODED_COUNT_TESTS.map((entry) => entry.file.replace("tests/", "")).join("・")}（README の 7）`);
  return results;
}

// node でも tests.html でも使える、今のアプリのデータからの ctx。
// 合成の新曲を試すときは、この戻り値を写して songs などを差し替える（本番のファイルは変えない）
export async function loadAppSongContext({ base = "../../js/data/" } = {}) {
  const url = (name) => new URL(`${base}${name}`, import.meta.url).href;
  const [songsMod, membersMod, discoMod, cdBonusMod, cdSalesMod, centerMod, audioMod, ledgerMod, setlistsMod] = await Promise.all([
    import(url("songs.js")), import(url("members.js")), import(url("discography.js")), import(url("cdBonus.js")), import(url("cdSales.js")),
    import(url("centerSources.js")), import(url("audioMetadata.js")), import(url("seichiMvLedger.js")), import(url("setlists.js")),
  ]);
  return buildSongContext({
    songs: songsMod.SONGS,
    CATEGORY: songsMod.CATEGORY,
    songsDataVersion: songsMod.SONGS_DATA_VERSION,
    members: membersMod.MEMBERS,
    buildDiscographyEntries: discoMod.buildDiscographyEntries,
    cdBonusWorks: cdBonusMod.CD_BONUS_WORKS,
    cdSalesRows: [...(cdSalesMod.CD_SALES_SINGLES ?? []), ...(cdSalesMod.CD_SALES_ALBUMS ?? [])],
    centerSources: centerMod.CENTER_SOURCES,
    audioMetadata: audioMod.AUDIO_METADATA,
    mvLedger: ledgerMod.SEICHI_MV_LEDGER,
    setlistPerformances: setlistsMod.SETLIST_PERFORMANCES,
    memberSoloSetlists: setlistsMod.MEMBER_SOLO_SETLISTS,
  });
}

// ctx を組み立てる（songs を差し替えたら、作品の枠 discography も songs から作り直す＝アプリと同じ）
export function buildSongContext(parts) {
  const members = parts.members ?? [];
  return {
    ...parts,
    discography: parts.buildDiscographyEntries ? parts.buildDiscographyEntries(parts.songs) : parts.discography,
    memberNames: new Set(members.map((member) => member.name)),
    membersByName: new Map(members.map((member) => [member.name, member])),
    cdSalesWorkIds: parts.cdSalesRows ? new Set(parts.cdSalesRows.map((row) => row.workId)) : null,
    knownExceptions: parts.knownExceptions ?? { releasedAfterGraduation: ["kimi-dake-no-hanamichi"] },
  };
}

// 結果を人が読む文にする（コマンドの出力用）
export function formatSongCheck(report) {
  const mark = { ok: "OK  ", missing: "漏れ", warn: "確認", info: "参考" };
  const lines = [`■ ${report.songId}${report.title ? `（${report.title}）` : ""}：${report.ok ? "OK（漏れなし）" : `漏れ ${report.missing.length} 件`}${report.warns.length ? `・確認 ${report.warns.length} 件` : ""}`];
  report.results.forEach((entry) => lines.push(`  [${mark[entry.status]}] ${entry.area}（${entry.need}）：${entry.message}`));
  return lines.join("\n");
}
