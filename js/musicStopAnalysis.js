// 音楽プレイヤーの記録から「止まった場面の候補」を作るファイル（2026-12-03 夕方新設・総合レビュー3）。
//
// 本人が実機で「止まった」と感じたあとに記録をコピーすると、その先頭にこの要約が付く。
// 記録の1件1件には種類（c：js/continuousPlayEngine.js の MUSIC_LOG_CODE）が付いているので、
// 日本語の文を読み取るのではなく、種類で機械的に場面を分ける。
//
// 分ける場面（REQUEST・総合レビュー3の6つ＋記録の性質上必要なもの）：
//   ロック直後／ホーム画面へ戻った直後／別アプリへ移った直後（※ブラウザからは区別できないため、
//   本人が開発者向けの画面で「印」を付けたときだけ分かる。印が無ければ「画面が隠れた直後」）、
//   画面が隠れている間の曲の途中、曲が終わった直後、次の曲への切り替え中、アプリへ戻った直後、
//   アプリへ戻ったときに止まっていたと分かった（いつ止まったかは記録に無い）、画面を見ている間、
//   アプリごと終了した可能性（前回の起動）。
//
// 【2026-12-03 夜の追加】止まった1件ごとに「原因の分類」（A〜E）も付ける（classifyStopCauses）。
//   A アプリの処理上の失敗／B 音源取得の失敗／C 曲切り替えの失敗／D OS・ブラウザによる中断の可能性／E 原因を確認できない
//   1つに決められないときは候補を並べる。D は「可能性」、ほかも「記録からの推定」であり、確定の原因ではない。
//
// 【大事】これは記録からの「推定」で、断定ではない。OS が JavaScript を止めている間は何も記録されないため、
// 「候補が無い＝止まっていない」ではない。音源・個人情報は扱わない（記録にある曲名・時刻・状態だけを見る）。
// DOM・localStorage に触れない純粋な関数だけなので、テストでは手で作った記録を渡して確かめられる。

import { MUSIC_LOG_CODE } from "./continuousPlayEngine.js";

export const STOP_SCENE = Object.freeze({
  AFTER_LOCK: "after-lock",
  AFTER_HOME: "after-home",
  AFTER_APP: "after-app",
  AFTER_HIDE: "after-hide",
  MID_SONG_HIDDEN: "mid-song-hidden",
  RIGHT_AFTER_END: "right-after-end",
  DURING_SWITCH: "during-switch",
  ON_RETURN: "on-return",
  FOUND_ON_RETURN: "found-on-return",
  WHILE_VISIBLE: "while-visible",
  APP_TERMINATED: "app-terminated",
});

export const STOP_SCENE_LABELS = Object.freeze({
  [STOP_SCENE.AFTER_LOCK]: "ロック直後",
  [STOP_SCENE.AFTER_HOME]: "ホーム画面へ戻った直後",
  [STOP_SCENE.AFTER_APP]: "別アプリへ移った直後",
  [STOP_SCENE.AFTER_HIDE]: "画面が隠れた直後（ロック・ホーム・別アプリのどれかは、印が無いと区別できません）",
  [STOP_SCENE.MID_SONG_HIDDEN]: "画面が隠れている間の、曲の途中",
  [STOP_SCENE.RIGHT_AFTER_END]: "曲が終わった直後",
  [STOP_SCENE.DURING_SWITCH]: "次の曲への切り替え中",
  [STOP_SCENE.ON_RETURN]: "アプリへ戻った直後",
  [STOP_SCENE.FOUND_ON_RETURN]: "アプリへ戻ったときに、止まっていたと分かった（いつ止まったかは記録に無い）",
  [STOP_SCENE.WHILE_VISIBLE]: "画面を見ている間",
  [STOP_SCENE.APP_TERMINATED]: "アプリごと終了した可能性（前回の起動。強制終了・OS による終了など）",
});

// 本人が付ける「印」（開発者向けの画面のボタン）の種類
export const TEST_MARKER_KIND = Object.freeze({ LOCK: "lock", HOME: "home", APP: "app", RETURNED: "returned" });
export const TEST_MARKER_LABELS = Object.freeze({
  [TEST_MARKER_KIND.LOCK]: "これから画面をロックする",
  [TEST_MARKER_KIND.HOME]: "これからホーム画面へ戻る",
  [TEST_MARKER_KIND.APP]: "これから別アプリへ移る",
  [TEST_MARKER_KIND.RETURNED]: "アプリへ戻った",
});

// 止まった原因の分類（記録からの推定）。名前の後ろに必ず「推定」「可能性」を付けて、確定と取り違えないようにする。
export const STOP_CAUSE = Object.freeze({ APP: "A", AUDIO_SOURCE: "B", SWITCH: "C", OS: "D", UNKNOWN: "E" });
export const STOP_CAUSE_LABELS = Object.freeze({
  [STOP_CAUSE.APP]: "A アプリの処理上の失敗（記録からの推定）",
  [STOP_CAUSE.AUDIO_SOURCE]: "B 音源取得の失敗（記録からの推定）",
  [STOP_CAUSE.SWITCH]: "C 曲切り替えの失敗（記録からの推定）",
  [STOP_CAUSE.OS]: "D OS・ブラウザによる中断の可能性",
  [STOP_CAUSE.UNKNOWN]: "E 原因を確認できない（記録が足りない）",
});

// 場面を分けるときの時間の幅
export const STOP_ANALYSIS_WINDOWS = Object.freeze({
  AFTER_HIDE_MS: 15000, // 画面が隠れてからこの時間以内の停止は「隠れた直後」
  AFTER_END_MS: 5000, // 曲が終わってからこの時間以内の停止は「曲が終わった直後」
  AFTER_RETURN_MS: 10000, // アプリへ戻ってからこの時間以内の停止は「戻った直後」
  MARKER_VALID_MS: 120000, // 印は、画面が隠れる2分前までのものを有効にする
  SWITCH_STALL_MS: 3000, // 切り替えを始めてから、戻るまでにこれ以上かかっていれば「切り替えが進まなかった」
  RECENT_RETURN_MS: 5000, // 戻ってからこの時間以内の「ずれの発見」は、隠れていた間のことと考える
  ENGINE_ERROR_MS: 60000, // 止まる前のこの時間以内にアプリの処理のエラーがあれば、原因の候補 A に入れる
  LONG_SILENCE_MS: 120000, // 画面が隠れている間、これ以上記録が無ければ「記録の無い時間がある」（候補 E）
});

const FAIL_KIND_REASONS = {
  "missing-audio": "音源が端末に見つからない・IndexedDB から取り出せなかった",
  "media-error": "音源の読み込み・形式のエラー（再生する部品が読めなかった）",
  "not-supported": "音源の形式を再生できなかった（NotSupportedError）",
};

function minutesText(ms) {
  return `約${Math.max(1, Math.round(ms / 60000))}分`;
}

// 止まった1件（analyzeMusicStops が作るもの）から、原因の分類の候補を決める純粋な関数。
// 戻り値：[{ category: "A"〜"E", label, reason }]（可能性の高そうな順）。1件だけなら「1つに決まった」。
// 見る情報：stop.cause（止まり方の種類）・stop.errorName・stop.failKind・stop.context（画面が隠れていたか・
// 切り替え中か・凍結〈freeze〉や pagehide があったか・直前のアプリのエラー・記録の無い時間・前回 pagehide があったか）。
export function classifyStopCauses(stop) {
  const context = stop?.context ?? {};
  const causes = [];
  const add = (category, reason) => {
    if (!causes.some((item) => item.category === category)) causes.push({ category, label: STOP_CAUSE_LABELS[category], reason });
  };
  const hidden = Boolean(context.hidden);
  const duringSwitch = Boolean(context.duringSwitch);
  const frozen = Boolean(context.frozenOrPagehide);
  const longSilence = Number(context.silentGapMs) >= STOP_ANALYSIS_WINDOWS.LONG_SILENCE_MS;

  switch (stop?.cause) {
    case "track-fail":
      add(STOP_CAUSE.AUDIO_SOURCE, FAIL_KIND_REASONS[stop.failKind] ?? "音源を取り出せなかった・読めなかった");
      break;
    case "play-fail":
      if (stop.errorName === "NotSupportedError") {
        add(STOP_CAUSE.AUDIO_SOURCE, FAIL_KIND_REASONS["not-supported"]);
      } else if (stop.errorName === "NotAllowedError") {
        if (duringSwitch) add(STOP_CAUSE.SWITCH, "次の曲の再生を始められなかった");
        add(
          STOP_CAUSE.OS,
          hidden
            ? "画面が隠れている間に、ブラウザ・OS が再生を許可しなかった（NotAllowedError）"
            : "ブラウザが再生を許可しなかった（NotAllowedError。▶ の操作が必要）",
        );
      } else {
        if (duringSwitch) add(STOP_CAUSE.SWITCH, "次の曲の再生を始められなかった");
        add(STOP_CAUSE.APP, `想定していない再生の失敗（${stop.errorName ?? "名前なし"}）`);
        add(STOP_CAUSE.UNKNOWN, "失敗の理由は記録から分からない");
      }
      break;
    case "pause-event":
      if (duringSwitch) add(STOP_CAUSE.SWITCH, "次の曲へ切り替える途中で止められた");
      add(
        STOP_CAUSE.OS,
        hidden
          ? frozen
            ? "画面が隠れている間、ブラウザがページを凍結（freeze）・pagehide したあとに、アプリの外で一時停止された"
            : "画面が隠れている間に、アプリの外で一時停止された（通話・ほかのアプリの音声・OS など）"
          : "アプリの外で一時停止された（イヤホン・Bluetooth・通話・ロック画面の標準ボタン など）",
      );
      break;
    case "play-aborted":
      if (duringSwitch) add(STOP_CAUSE.SWITCH, "次の曲の再生の開始が打ち切られた");
      add(STOP_CAUSE.OS, "再生の開始が、アプリの外から打ち切られた可能性");
      add(STOP_CAUSE.APP, "アプリの処理が再生の開始を打ち切った可能性");
      break;
    case "resync":
      if (context.returnedFromHidden) {
        add(
          STOP_CAUSE.OS,
          frozen
            ? "画面が隠れている間に、ブラウザがページを凍結（freeze）・pagehide したあとで止まっていた"
            : "画面が隠れている間に止まっていた（止まった知らせはアプリに届いていない）",
        );
      }
      add(STOP_CAUSE.APP, "アプリは「再生中」と表示していたが、実際の音は止まっていた（表示と音のずれを、戻ったときに見つけた）");
      // 記録の無い時間は、画面が隠れていた場合だけ問題にする（見ている間に曲の途中で記録が無いのは普通）
      if (context.returnedFromHidden && longSilence) {
        add(STOP_CAUSE.UNKNOWN, `画面が隠れている間、${minutesText(context.silentGapMs)}の記録が無い（いつ・なぜ止まったかは分からない）`);
      }
      break;
    case "switch-stall":
      add(STOP_CAUSE.SWITCH, "曲の終わり→次の曲で、次の曲が鳴り始めないまま、アプリへ戻るまで進まなかった");
      if (hidden) add(STOP_CAUSE.OS, "画面が隠れている間に、OS がアプリの処理（音源の読み込み・再生の開始）を止めた可能性");
      if (longSilence) add(STOP_CAUSE.UNKNOWN, `画面が隠れている間、${minutesText(context.silentGapMs)}の記録が無い`);
      break;
    case "slow-start":
      if (duringSwitch) add(STOP_CAUSE.SWITCH, "次の曲の再生の開始が時間切れになった（鳴り始めなかった）");
      if (hidden) add(STOP_CAUSE.OS, "画面が隠れている間で、処理が遅れた・止められた可能性");
      if (!duringSwitch) add(STOP_CAUSE.UNKNOWN, "再生の開始が長く終わらなかった理由は、記録から分からない");
      break;
    case "prev-cut":
      add(
        STOP_CAUSE.OS,
        context.pagehideSeen
          ? "アプリが終了していた（ページを閉じる合図はあった：本人が閉じた・OS が裏で閉じた、のどちらもありうる）"
          : "アプリが終了していた（強制終了・OS によるアプリの終了・異常終了の可能性）",
      );
      add(STOP_CAUSE.UNKNOWN, "アプリが終了した前後の記録が無い（原因は確認できない）");
      break;
    default:
      break;
  }
  if (context.engineErrorRecently) add(STOP_CAUSE.APP, "止まる前に、アプリの処理でエラーが記録されている");
  if (causes.length === 0) add(STOP_CAUSE.UNKNOWN, "記録からは原因の手がかりが見つからない");
  return causes;
}

const CAUSE_LABELS = {
  "pause-event": "アプリの外で一時停止された（通話・ほかのアプリの音声・イヤホン・ロック画面の標準ボタン・OS など）",
  "play-aborted": "再生の開始が途中で打ち切られた",
  resync: "アプリへ戻ったとき、音が止まっていた（止まった理由の知らせは記録に無い）",
  "play-fail": "再生を始められなかった",
  "track-fail": "曲を再生できなかった（音源が見つからない・読めない）",
  "slow-start": "再生の開始が長く終わらなかった",
  "switch-stall": "画面が隠れている間に、次の曲の読み込み・再生の開始が進まなかった",
  "prev-cut": "前回の起動は、再生中のまま記録が終わった",
};

function detailObject(entry) {
  return entry && entry.d && typeof entry.d === "object" ? entry.d : {};
}

function formatPosition(detail) {
  const t = Number(detail.t);
  const d = Number(detail.d);
  const fmt = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
  if (!Number.isFinite(t)) return "";
  return Number.isFinite(d) && d > 0 ? `${fmt(t)} / ${fmt(d)}` : fmt(t);
}

// 記録（古い順）を読んで、止まった候補の一覧を返す。
// entries: [{ t: ISO時刻, l: 説明, c: 種類, d: 詳細 }]
export function analyzeMusicStops(entries) {
  const stops = [];
  const counts = { userPause: 0, yieldToOtherAudio: 0 };
  let visible = true;
  let hiddenAt = null;
  let visibleAt = null;
  let markerAtHide = null;
  let lastMarker = null;
  let lastEndAt = null;
  let switching = null; // { since, song, hiddenDuringSwitch }
  let currentSong = null;
  let previousEntryAt = null; // 1つ前の記録の時刻（記録の無い時間を測る）
  let frozenSinceHide = false; // 画面が隠れてから freeze・pagehide があったか
  let lastReturn = null; // 直前にアプリへ戻ったときの様子 { at, frozen, silentGapMs }
  let lastEngineErrorAt = null;

  function sceneForHiddenStop(atMs) {
    if (hiddenAt !== null && atMs - hiddenAt <= STOP_ANALYSIS_WINDOWS.AFTER_HIDE_MS) {
      if (markerAtHide === TEST_MARKER_KIND.LOCK) return STOP_SCENE.AFTER_LOCK;
      if (markerAtHide === TEST_MARKER_KIND.HOME) return STOP_SCENE.AFTER_HOME;
      if (markerAtHide === TEST_MARKER_KIND.APP) return STOP_SCENE.AFTER_APP;
      return STOP_SCENE.AFTER_HIDE;
    }
    return STOP_SCENE.MID_SONG_HIDDEN;
  }

  function classify(atMs, cause) {
    if (cause === "prev-cut") return STOP_SCENE.APP_TERMINATED;
    if (switching && atMs - switching.since <= 60000) return STOP_SCENE.DURING_SWITCH;
    if (cause === "resync") return STOP_SCENE.FOUND_ON_RETURN;
    if (lastEndAt !== null && atMs - lastEndAt <= STOP_ANALYSIS_WINDOWS.AFTER_END_MS) return STOP_SCENE.RIGHT_AFTER_END;
    if (!visible) return sceneForHiddenStop(atMs);
    if (visibleAt !== null && atMs - visibleAt <= STOP_ANALYSIS_WINDOWS.AFTER_RETURN_MS) return STOP_SCENE.ON_RETURN;
    return STOP_SCENE.WHILE_VISIBLE;
  }

  function addStop(entry, atMs, cause, extra = {}) {
    const detail = detailObject(entry);
    const scene = classify(atMs, cause);
    const returnedFromHidden = visible && lastReturn !== null && atMs - lastReturn.at <= STOP_ANALYSIS_WINDOWS.RECENT_RETURN_MS;
    const context = {
      hidden: !visible,
      duringSwitch: scene === STOP_SCENE.DURING_SWITCH,
      returnedFromHidden,
      frozenOrPagehide: !visible ? frozenSinceHide : returnedFromHidden ? lastReturn.frozen : false,
      silentGapMs: returnedFromHidden ? lastReturn.silentGapMs : previousEntryAt !== null ? atMs - previousEntryAt : null,
      engineErrorRecently: lastEngineErrorAt !== null && atMs - lastEngineErrorAt <= STOP_ANALYSIS_WINDOWS.ENGINE_ERROR_MS,
      pagehideSeen: Boolean(detail.pagehideSeen),
    };
    // 再生の失敗（play()）のすぐあとに、同じ曲の「曲を再生できなかった」が続いたら、1件にまとめる（同じ出来事の二重の記録）
    const previous = stops[stops.length - 1];
    if (cause === "track-fail" && previous && previous.cause === "play-fail" && atMs - previous.atMs <= 2000 && previous.song === (detail.song ?? currentSong)) {
      stops.pop();
      extra = { errorName: previous.errorName, ...extra };
    }
    stops.push({
      at: entry.t,
      atMs,
      scene,
      sceneLabel: STOP_SCENE_LABELS[scene],
      cause,
      causeLabel: CAUSE_LABELS[cause] ?? cause,
      song: detail.song ?? currentSong,
      position: formatPosition(detail),
      hiddenForMs: !visible && hiddenAt !== null ? atMs - hiddenAt : null,
      context,
      ...extra,
    });
    switching = null;
  }

  (Array.isArray(entries) ? entries : []).forEach((entry) => {
    const atMs = Date.parse(entry?.t);
    if (!Number.isFinite(atMs)) return;
    const code = entry.c;
    const detail = detailObject(entry);
    if (detail.song) currentSong = detail.song;
    const gapFromPreviousMs = previousEntryAt !== null ? atMs - previousEntryAt : null;

    switch (code) {
      case MUSIC_LOG_CODE.BOOT:
        // ページが読み込み直された：画面の状態などを初めからにする
        visible = true;
        hiddenAt = null;
        visibleAt = atMs;
        switching = null;
        lastEndAt = null;
        frozenSinceHide = false;
        lastReturn = null;
        break;
      case MUSIC_LOG_CODE.PREVIOUS_SESSION_CUT:
        addStop(entry, atMs, "prev-cut");
        break;
      case MUSIC_LOG_CODE.MARKER:
        lastMarker = { kind: detail.kind, at: atMs };
        break;
      case MUSIC_LOG_CODE.VISIBILITY:
        if (detail.visibilityState === "hidden") {
          visible = false;
          hiddenAt = atMs;
          frozenSinceHide = false;
          markerAtHide = lastMarker && atMs - lastMarker.at <= STOP_ANALYSIS_WINDOWS.MARKER_VALID_MS ? lastMarker.kind : null;
        } else if (detail.visibilityState === "visible") {
          // 画面が隠れている間に始まった切り替えが、戻るまで進まなかった（鳴り始めの記録が無い）
          if (!visible && switching && atMs - switching.since >= STOP_ANALYSIS_WINDOWS.SWITCH_STALL_MS) {
            stops.push({
              at: entry.t,
              atMs: switching.since,
              scene: STOP_SCENE.DURING_SWITCH,
              sceneLabel: STOP_SCENE_LABELS[STOP_SCENE.DURING_SWITCH],
              cause: "switch-stall",
              causeLabel: CAUSE_LABELS["switch-stall"],
              song: switching.song,
              position: "",
              hiddenForMs: hiddenAt !== null ? atMs - hiddenAt : null,
              stalledMs: atMs - switching.since,
              context: {
                hidden: true,
                duringSwitch: true,
                returnedFromHidden: true,
                frozenOrPagehide: frozenSinceHide,
                silentGapMs: gapFromPreviousMs,
                engineErrorRecently: lastEngineErrorAt !== null && atMs - lastEngineErrorAt <= STOP_ANALYSIS_WINDOWS.ENGINE_ERROR_MS,
                pagehideSeen: false,
              },
            });
            switching = null;
          }
          if (!visible) lastReturn = { at: atMs, frozen: frozenSinceHide, silentGapMs: gapFromPreviousMs };
          visible = true;
          visibleAt = atMs;
          // 戻ったら、その前の印は使い終わり
          lastMarker = null;
        }
        break;
      case MUSIC_LOG_CODE.LOAD_START:
        switching = { since: atMs, song: detail.song ?? null };
        break;
      case MUSIC_LOG_CODE.PLAYING:
      case MUSIC_LOG_CODE.PLAY_OK:
      case MUSIC_LOG_CODE.RESUMED_EXTERNALLY:
      case MUSIC_LOG_CODE.RESYNC_PLAYING:
        switching = null;
        break;
      case MUSIC_LOG_CODE.TRACK_END:
        lastEndAt = atMs;
        break;
      case MUSIC_LOG_CODE.PAUSE:
        if (detail.reason === "user") counts.userPause += 1;
        switching = null;
        break;
      case MUSIC_LOG_CODE.YIELD:
        counts.yieldToOtherAudio += 1;
        switching = null;
        break;
      case MUSIC_LOG_CODE.STOP:
      case MUSIC_LOG_CODE.FINISHED:
        switching = null;
        break;
      case MUSIC_LOG_CODE.INTERRUPTED:
        addStop(entry, atMs, detail.cause === "resync" ? "resync" : detail.cause === "play-aborted" ? "play-aborted" : "pause-event");
        break;
      case MUSIC_LOG_CODE.PLAY_FAIL:
        addStop(entry, atMs, "play-fail", { errorName: detail.name ?? null });
        break;
      case MUSIC_LOG_CODE.TRACK_FAIL:
        addStop(entry, atMs, "track-fail", { failKind: detail.kind ?? null });
        break;
      case MUSIC_LOG_CODE.START_SLOW_NOTICE:
        addStop(entry, atMs, "slow-start");
        break;
      case MUSIC_LOG_CODE.FREEZE:
      case MUSIC_LOG_CODE.PAGEHIDE:
        if (!visible) frozenSinceHide = true;
        break;
      case MUSIC_LOG_CODE.ENGINE_ERROR:
        lastEngineErrorAt = atMs;
        break;
      default:
        break;
    }
    previousEntryAt = atMs;
  });

  // 止まった1件ごとに、原因の分類の候補を付ける
  stops.forEach((stop) => {
    stop.causes = classifyStopCauses(stop);
    stop.causeDecided = stop.causes.length === 1;
  });
  const causeCounts = {};
  stops.forEach((stop) => {
    stop.causes.forEach((item) => {
      causeCounts[item.category] = (causeCounts[item.category] ?? 0) + 1;
    });
  });

  const sceneCounts = {};
  stops.forEach((stop) => {
    sceneCounts[stop.scene] = (sceneCounts[stop.scene] ?? 0) + 1;
  });
  return { stops, sceneCounts, causeCounts, counts };
}

// 1件の原因の分類を、短い文にする（「記録をコピー」の各行に付ける）
export function formatStopCauseText(stop) {
  const causes = stop?.causes ?? classifyStopCauses(stop);
  if (causes.length === 1) return `原因の分類：${causes[0].label}（${causes[0].reason}）`;
  return `原因の分類：1つに決められない。候補 ${causes.map((item) => `${item.label}（${item.reason}）`).join("／")}`;
}

function defaultFormatTime(atMs) {
  const date = new Date(atMs);
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getMonth() + 1}/${date.getDate()} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

// 本人がコピーして渡すための要約テキスト（記録の先頭に付ける）。
export function formatMusicStopSummary(analysis, { formatTime = defaultFormatTime, maxItems = 20 } = {}) {
  const lines = ["----- 止まった場面の候補（記録からの自動の推定。断定ではありません） -----"];
  const stops = analysis?.stops ?? [];
  if (stops.length === 0) {
    lines.push("この記録の範囲では、止まった候補は見つかりませんでした。");
  } else {
    const shown = stops.slice(-maxItems);
    if (stops.length > shown.length) lines.push(`（全${stops.length}件のうち、新しい${shown.length}件）`);
    shown.forEach((stop) => {
      const parts = [`・${formatTime(stop.atMs)}`, `【${stop.sceneLabel}】`];
      if (stop.song) parts.push(`曲「${stop.song}」`);
      if (stop.position) parts.push(stop.position);
      parts.push(`手がかり：${stop.causeLabel}${stop.errorName ? `（${stop.errorName}）` : ""}`);
      if (stop.hiddenForMs !== null && stop.hiddenForMs !== undefined) parts.push(`画面が隠れてから約${Math.round(stop.hiddenForMs / 1000)}秒`);
      if (stop.stalledMs) parts.push(`切り替えを始めてから約${Math.round(stop.stalledMs / 1000)}秒進まず`);
      lines.push(parts.join("  "));
      lines.push(`    ${formatStopCauseText(stop)}`);
    });
    const countText = Object.entries(analysis.sceneCounts)
      .map(([scene, count]) => `${STOP_SCENE_LABELS[scene]?.split("（")[0] ?? scene} ${count}回`)
      .join("・");
    lines.push(`場面ごとの回数：${countText}`);
    const causeCountText = Object.values(STOP_CAUSE)
      .filter((category) => analysis.causeCounts?.[category])
      .map((category) => `${STOP_CAUSE_LABELS[category].split("（")[0]} ${analysis.causeCounts[category]}件`)
      .join("・");
    lines.push(`原因の分類ごとの件数（候補を含む）：${causeCountText}`);
  }
  const counts = analysis?.counts ?? { userPause: 0, yieldToOtherAudio: 0 };
  lines.push(`（参考：本人の一時停止 ${counts.userPause}回・アプリ内のほかの音声に譲った ${counts.yieldToOtherAudio}回。これらは止まった候補に数えていません）`);
  lines.push("※ 原因の分類は記録からの推定です（D は可能性）。確定の原因ではありません。1つに決められないときは候補を並べています。");
  lines.push("※ OS が JavaScript を止めている間は記録されません。その間に止まった場合は、アプリへ戻ったときに「戻ったときに止まっていたと分かった」として出ます。");
  lines.push("※ ロック・ホーム・別アプリは、ブラウザからは同じ「画面が隠れた」に見えます。分けて調べるときは、開発者向けの画面で「印」を付けてから操作してください。");
  return lines.join("\n");
}
