// 【2026-12-07 v442 safety-tech】パーティー対戦の開始前「マイク／音声認識テスト」を毎回繰り返させない（js/partyBattleStorage.js・js/partyBattleScreen.js）。
//   ・認識できた事実と日時と起動のしかただけを端末に残す（話した言葉は残さない）
//   ・同じ起動のしかた・90日以内なら「前に使えた。テストは任意」
//   ・マイクが許可済みと分かれば ①（マイクの許可を確認）を飛ばす
import { assertEqual } from "./test-utils.js";
import {
  rememberPartyVoiceCheckSuccess,
  getPartyVoiceCheckSuccess,
  forgetPartyVoiceCheck,
  PARTY_VOICE_CHECK_MAX_AGE_MS,
} from "../js/partyBattleStorage.js";

const KEY = "equalLoveIntroQuiz.partyBattle.voiceCheck";

export async function runPartyVoiceCheckMemoryTests() {
  console.log("--- パーティー対戦：音声認識テストを毎回繰り返さない ---");
  const saved = localStorage.getItem(KEY);
  try {
    forgetPartyVoiceCheck();
    const now = Date.UTC(2026, 11, 7, 3, 0, 0);
    assertEqual(getPartyVoiceCheckSuccess({ standalone: false, now }), null, "記録が無ければ「前に使えた」と言わない");
    rememberPartyVoiceCheckSuccess({ standalone: false, now });
    assertEqual(getPartyVoiceCheckSuccess({ standalone: false, now: now + 1000 }), { at: now }, "認識できた後は、次から「前に使えた」");
    assertEqual(getPartyVoiceCheckSuccess({ standalone: true, now: now + 1000 }), null, "ホーム画面のアプリと Safari のタブは別に扱う（保存も許可も別）");
    assertEqual(getPartyVoiceCheckSuccess({ standalone: false, now: now + PARTY_VOICE_CHECK_MAX_AGE_MS + 1 }), null, "90日より古い記録は使わない");
    assertEqual(getPartyVoiceCheckSuccess({ standalone: false, now: now - 10 * 60 * 1000 }), null, "未来の日時の記録は使わない（時計のずれ）");
    const raw = JSON.parse(localStorage.getItem(KEY));
    assertEqual(Object.keys(raw).sort(), ["at", "ok", "standalone"], "残すのは 事実・日時・起動のしかた だけ（話した言葉・声は残さない）");
    localStorage.setItem(KEY, "{壊れた");
    assertEqual(getPartyVoiceCheckSuccess({ standalone: false, now }), null, "壊れた記録は無視する（例外にしない）");
    localStorage.setItem(KEY, JSON.stringify({ ok: "yes", at: now }));
    assertEqual(getPartyVoiceCheckSuccess({ standalone: false, now }), null, "形の違う記録は無視する");
    forgetPartyVoiceCheck();
    assertEqual(localStorage.getItem(KEY), null, "消せる");
  } finally {
    if (saved === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, saved);
  }

  const screen = await (await fetch(`js/partyBattleScreen.js?t=${Date.now()}`, { cache: "no-store" })).text();
  const testBody = screen.slice(screen.indexOf("async function handleVoiceTest()"), screen.indexOf("async function handleStart()"));
  assertEqual(
    [
      screen.includes('watchPermissionState("microphone"'),
      screen.includes('voiceTestPhase = env.hasMicrophoneApi && !micGranted ? "mic" : "recognition";'),
      testBody.indexOf("rememberPartyVoiceCheckSuccess(") !== -1 && testBody.indexOf("rememberPartyVoiceCheckSuccess(") > testBody.indexOf("if (result.ok) {"),
      /rememberPartyVoiceCheckSuccess\([^)]*transcript/.test(screen),
      /getUserMedia|requestMicrophonePermission\(\)/.test(screen.slice(screen.indexOf("function getMicPermissionState()"), screen.indexOf("function renderVoiceTestInitial()"))),
    ],
    [true, true, true, false, false],
    "画面：許可済みなら①を飛ばす・認識できたときだけ記録・言葉は渡さない・状態の確かめで許可を求めない"
  );
}
