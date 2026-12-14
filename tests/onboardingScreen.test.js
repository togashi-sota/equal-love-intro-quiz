// js/onboardingScreen.jsの恒久テスト。
// needsOnboarding()はlocalStorageの実際の状態を見て判断するため、このテストでは
// テスト用のキーだけを一時的に読み書きし、必ず元の状態に戻す（他のテスト・実際の
// ブラウザデータを壊さないため）。
import { needsOnboarding, markOnboardingCompleted, hasExistingAppDataKeys } from "../js/onboardingScreen.js";
import { assertEqual } from "./test-utils.js";

const ONBOARDING_COMPLETE_KEY = "equalLoveIntroQuiz.onboardingCompleted";
const DUMMY_EXISTING_KEY = "equalLoveIntroQuiz.__test_existing_marker__";
const ONBOARDING_PENDING_KEY = "equalLoveIntroQuiz.onboardingPending";

// このテストが実際に触るキーだけを退避・復元する（他のテストが作った実データには触れない）。
function withCleanOnboardingState(run) {
  const savedFlag = localStorage.getItem(ONBOARDING_COMPLETE_KEY);
  const savedDummy = localStorage.getItem(DUMMY_EXISTING_KEY);
  const savedPending = localStorage.getItem(ONBOARDING_PENDING_KEY);
  localStorage.removeItem(ONBOARDING_COMPLETE_KEY);
  localStorage.removeItem(DUMMY_EXISTING_KEY);
  localStorage.removeItem(ONBOARDING_PENDING_KEY);
  try {
    run();
  } finally {
    if (savedFlag === null) localStorage.removeItem(ONBOARDING_COMPLETE_KEY);
    else localStorage.setItem(ONBOARDING_COMPLETE_KEY, savedFlag);
    if (savedDummy === null) localStorage.removeItem(DUMMY_EXISTING_KEY);
    else localStorage.setItem(DUMMY_EXISTING_KEY, savedDummy);
    if (savedPending === null) localStorage.removeItem(ONBOARDING_PENDING_KEY);
    else localStorage.setItem(ONBOARDING_PENDING_KEY, savedPending);
  }
}

export function runOnboardingScreenTests() {
  // 【注記】「完了フラグも equalLoveIntroQuiz.* データも一切無い＝真の新規ユーザー」の
  // ケース（needsOnboarding()がtrueを返すべき状況）は、このtests.html自体が他の多数のテスト
  // （highscore/achievementProgress/playerProfile系など、実際のlocalStorageを読み書きするテスト）
  // と同じページ・同じlocalStorageを共有しているため、この位置では意図的に検証しない
  // （他のテストが先に何らかのequalLoveIntroQuiz.*キーを書き込んでいるのが自然な状態であり、
  // それ自体はhasAnyExistingAppData()が正しく動作している証拠でもある）。
  // trueになるべきロジック自体は、下の「既存データがあればfalse」のテストの裏返しとして、
  // コードレビュー（hasAnyExistingAppData()が偽なら分岐がtrueを返すこと）で確認済み。

  // ---- 完了フラグを立てた後は、不要になる ----
  withCleanOnboardingState(() => {
    markOnboardingCompleted();
    assertEqual(needsOnboarding(), false, "markOnboardingCompleted()の後はneedsOnboarding()がfalseになる");
    assertEqual(
      localStorage.getItem(ONBOARDING_COMPLETE_KEY),
      "true",
      "完了フラグがlocalStorageに保存される"
    );
  });

  // ---- 完了フラグは無いが、他の equalLoveIntroQuiz.* データが既にある＝既存ユーザーは
  //      グランドファザリングされ、オンボーディングは不要になる（かつ以後のために自動でフラグが立つ） ----
  withCleanOnboardingState(() => {
    localStorage.setItem(DUMMY_EXISTING_KEY, "1");
    assertEqual(
      needsOnboarding(),
      false,
      "完了フラグが無くても、既存データ（equalLoveIntroQuiz.*）があれば既存ユーザーとして扱いオンボーディングは不要"
    );
    assertEqual(
      localStorage.getItem(ONBOARDING_COMPLETE_KEY),
      "true",
      "既存ユーザーと判定した時点で、以後のために完了フラグも自動で立てる"
    );
  });

  // ---- 【2026-12-15 v450 polish2】「本当の新規」の判定（キーの一覧だけで確かめる純粋な関数） ----
  // v428 から、読み込んだだけで音楽の診断の記録（musicPlaybackHistory.v1）が書かれ、
  // 新しい端末でも既存ユーザーと判定されて登録画面が出なかった。その再発を防ぐ。
  assertEqual(hasExistingAppDataKeys([]), false, "キーが何も無い端末は新規");
  assertEqual(
    hasExistingAppDataKeys(["equalLoveIntroQuiz.musicPlaybackHistory.v1"]),
    false,
    "読み込み時に自動で書かれる音楽の診断の記録だけなら新規のまま"
  );
  assertEqual(
    hasExistingAppDataKeys([
      "equalLoveIntroQuiz.musicPlaybackHistory.v1",
      "equalLoveIntroQuiz.audioDiagnosticLog.v1",
      "equalLoveIntroQuiz.musicPlaybackActiveMarker.v1",
      "equalLoveIntroQuiz.calendarHomeDigest.v1",
      "equalLoveIntroQuiz.onboardingPending",
      "firebase:sentinel",
    ]),
    false,
    "自動で書かれる診断・控えのキーと、アプリ外のキー（firebase:）だけなら新規のまま"
  );
  assertEqual(
    hasExistingAppDataKeys(["equalLoveIntroQuiz.musicPlaybackHistory.v1", "equalLoveIntroQuiz.players"]),
    true,
    "診断の記録に加えて利用者のデータ（players）があれば既存ユーザー"
  );
  assertEqual(
    hasExistingAppDataKeys(["equalLoveIntroQuiz.onboardingCompleted"]),
    false,
    "完了フラグそのものは既存データに数えない（判定は完了フラグの側で行う）"
  );

  // ---- 新規と判定したら「登録待ち」の印を立て、登録の途中でアプリを閉じても次回また登録画面を出す ----
  // （登録画面を開いている間に players などが自動で書かれても、既存ユーザー扱いにしない）
  withCleanOnboardingState(() => {
    // この位置では他のテストの equalLoveIntroQuiz.* が残っているので、印を直接立てて確かめる
    localStorage.setItem(ONBOARDING_PENDING_KEY, "true");
    localStorage.setItem(DUMMY_EXISTING_KEY, "1");
    assertEqual(needsOnboarding(), true, "登録待ちの印があれば、ほかのデータが書かれていても登録画面を出す");
    assertEqual(localStorage.getItem(ONBOARDING_COMPLETE_KEY), null, "登録待ちの間は完了フラグを勝手に立てない");
    markOnboardingCompleted();
    assertEqual(localStorage.getItem(ONBOARDING_PENDING_KEY), null, "登録が終わったら登録待ちの印を消す");
    assertEqual(needsOnboarding(), false, "登録が終わったら、もう登録画面は出さない");
  });
}
