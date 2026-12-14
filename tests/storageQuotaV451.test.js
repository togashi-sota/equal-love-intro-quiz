// 【v451 photo】音源・歌詞・コール・コールガイドの保存（IndexedDB）で、容量不足を正しく受け取るかのテスト。
//
// 確かめること（取りまとめ役からの提案①）：
// - 取り込みの途中で容量不足になっても、それまでに保存できた分は残る
// - 利用者に理由（STORAGE_FULL_TEXT・storageFull）が返る
// - 失敗した1件は途中までの形で残らない（壊れたデータが残らない）
// - 書き込みの確定のときに「中止（abort）」だけで届く容量不足でも、待ったまま止まらない
//
// 容量不足は、IDBObjectStore.prototype.put をこのテストの間だけ差し替えて作る（終わったら必ず戻す）。
// 書き込むのはテスト専用の ID・中身だけ（歌詞の文は「テスト行」というダミー）。終わったら消す。
import { importAudioFiles, getAudioBlob } from "../js/audioStorage.js";
import { saveLyricsData, getLyricsData } from "../js/lyricsStorage.js";
import { saveCallData, getCallData, CALL_TYPE } from "../js/callStorage.js";
import { saveCallGuideData, getCallGuideData } from "../js/callGuideStorage.js";
import { isQuotaExceededError, STORAGE_FULL_TEXT, probeBlobStorage, isStorageUnavailable } from "../js/storageProbe.js";
import { SONGS } from "../js/data/songs.js";
import { MIX_AND_KOUJOU_GUIDE } from "../js/data/mixAndKoujouGuide.js";
import { assertEqual } from "./test-utils.js";

const AUDIO_DB_NAME = "equalLoveIntroQuizAudio";
const AUDIO_STORE_NAME = "audioFiles";
const AUDIO_TEST_IDS = ["test-v451-quota-a", "test-v451-quota-b", "test-v451-quota-c"];

// put の n 回目だけを容量不足にする。
// mode "commit"：要求は成功したあと、確定のときに容量不足で中止される（abort だけが届く。前は待ったまま止まった）
// mode "request"：その要求がすぐ容量不足で失敗する
function patchPutQuota(storeName, failOnCall, mode) {
  const originalPut = IDBObjectStore.prototype.put;
  let calls = 0;
  IDBObjectStore.prototype.put = function patchedPut(...args) {
    if (this.name !== storeName) return originalPut.apply(this, args);
    calls += 1;
    if (calls !== failOnCall) return originalPut.apply(this, args);
    const quotaError = new DOMException("テスト用の容量不足", "QuotaExceededError");
    if (mode === "request") throw quotaError;
    const tx = this.transaction;
    const request = originalPut.apply(this, args);
    request.addEventListener("success", () => {
      Object.defineProperty(tx, "error", { configurable: true, get: () => quotaError });
      tx.abort();
    });
    return request;
  };
  return () => {
    IDBObjectStore.prototype.put = originalPut;
  };
}

// 待ったまま止まったら「止まった」と分かるように、時間を決めて待つ
function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve("__timeout__"), ms)),
  ]);
}

function deleteAudioTestRecords() {
  return new Promise((resolve) => {
    const open = indexedDB.open(AUDIO_DB_NAME);
    open.onerror = () => resolve();
    open.onsuccess = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE_NAME)) {
        db.close();
        resolve();
        return;
      }
      const tx = db.transaction(AUDIO_STORE_NAME, "readwrite");
      AUDIO_TEST_IDS.forEach((id) => tx.objectStore(AUDIO_STORE_NAME).delete(id));
      tx.oncomplete = tx.onerror = tx.onabort = () => {
        db.close();
        resolve();
      };
    };
  });
}

function sameRecord(a, b) {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

export async function runStorageQuotaV451Tests() {
  // ==== 容量不足の見分け ====
  assertEqual(isQuotaExceededError(new DOMException("x", "QuotaExceededError")), true, "【v451 容量】QuotaExceededError を容量不足と見分ける");
  assertEqual(isQuotaExceededError({ name: "NS_ERROR_DOM_QUOTA_REACHED" }), true, "【v451 容量】Firefox の古い名前も容量不足と見分ける");
  assertEqual(isQuotaExceededError({ code: 22 }), true, "【v451 容量】code 22 も容量不足と見分ける");
  assertEqual(isQuotaExceededError(new DOMException("x", "AbortError")), false, "【v451 容量】ただの中止は容量不足にしない");
  assertEqual(isQuotaExceededError(null), false, "【v451 容量】エラーが無いときは容量不足にしない");

  // ==== 音源：3曲のうち2曲目の確定で容量不足 ====
  // （ファイル〈Blob〉を IndexedDB に入れられない環境＝WebKit の使い捨てのテスト用の窓など、では音源の部分だけ飛ばす）
  const blobProbe = await probeBlobStorage().catch(() => "unknown");
  if (isStorageUnavailable(blobProbe)) {
    assertEqual(true, true, `【v451 容量】音源：ファイルを IndexedDB に入れられない環境（${blobProbe}）：飛ばす`);
  } else {
    await runAudioQuotaTests();
  }

  await runRecordQuotaTests();
}

async function runAudioQuotaTests() {
  await deleteAudioTestRecords();
  {
    const files = AUDIO_TEST_IDS.map((id, i) => new File([new Uint8Array([0x49, 0x44, 0x33, i, 1, 2, 3])], `${id}.mp3`));
    const restore = patchPutQuota(AUDIO_STORE_NAME, 2, "commit");
    let result;
    try {
      result = await withTimeout(importAudioFiles(files), 5000);
    } finally {
      restore();
    }
    assertEqual(result !== "__timeout__", true, "【v451 容量】音源：確定のときの容量不足でも止まらずに終わる");
    if (result && result !== "__timeout__") {
      assertEqual(result.storageFull, true, "【v451 容量】音源：容量不足だったことが返る");
      assertEqual(result.savedSongIds.join(","), AUDIO_TEST_IDS[0], "【v451 容量】音源：容量不足の前に保存できた1曲が保存済みに入る");
      assertEqual(result.failedFileNames.join(","), `${AUDIO_TEST_IDS[1]}.mp3`, "【v451 容量】音源：容量不足になった1曲は失敗に入る");
      assertEqual(result.notTriedFileNames.join(","), `${AUDIO_TEST_IDS[2]}.mp3`, "【v451 容量】音源：残りの曲は試さず「まだ読み込んでいない」に入る");
    }
    assertEqual(Boolean(await getAudioBlob(AUDIO_TEST_IDS[0])), true, "【v451 容量】音源：保存できた曲は読み出せる（残っている）");
    assertEqual(await getAudioBlob(AUDIO_TEST_IDS[1]), null, "【v451 容量】音源：容量不足の曲は途中までの形で残らない");
    assertEqual(await getAudioBlob(AUDIO_TEST_IDS[2]), null, "【v451 容量】音源：試していない曲は何も書かれていない");
  }
  // ---- 要求がすぐ容量不足で失敗する場合も同じ ----
  await deleteAudioTestRecords();
  {
    const files = AUDIO_TEST_IDS.map((id, i) => new File([new Uint8Array([0x49, 0x44, 0x33, i, 4, 5])], `${id}.mp3`));
    const restore = patchPutQuota(AUDIO_STORE_NAME, 2, "request");
    let result;
    try {
      result = await withTimeout(importAudioFiles(files), 5000);
    } finally {
      restore();
    }
    const ok = result && result !== "__timeout__";
    assertEqual(ok && result.storageFull, true, "【v451 容量】音源（要求の失敗）：容量不足だったことが返る");
    assertEqual(ok && result.savedSongIds.length, 1, "【v451 容量】音源（要求の失敗）：保存できた1曲は保存済みのまま");
    assertEqual(ok && result.notTriedFileNames.length, 1, "【v451 容量】音源（要求の失敗）：残りの1曲は試していない");
  }
  // ---- 容量不足でなければ、今まで通り全部保存する（ふつうの場合が変わっていない） ----
  await deleteAudioTestRecords();
  {
    const files = AUDIO_TEST_IDS.map((id, i) => new File([new Uint8Array([0x49, 0x44, 0x33, i, 7])], `${id}.mp3`));
    const result = await importAudioFiles(files);
    assertEqual(result.savedSongIds.length, 3, "【v451 容量】音源：容量不足でなければ3曲とも保存する");
    assertEqual(result.storageFull, false, "【v451 容量】音源：容量不足でなければ storageFull は false");
    assertEqual(result.notTriedFileNames.length, 0, "【v451 容量】音源：容量不足でなければ試していない曲は無い");
  }
  await deleteAudioTestRecords();
}

async function runRecordQuotaTests() {
  // ==== 歌詞・コール・コールガイド：保存のときに容量不足 → 理由が返り、元の記録は変わらない ====
  // （1曲・1件を1回で書くので、失敗したときは前の記録がそのまま残る。テスト用の書き込みは成功させないので、元のデータには触れない）
  const songId = SONGS[0].id;
  for (const mode of ["commit", "request"]) {
    const before = await getLyricsData(songId);
    const restore = patchPutQuota("lyricsData", 1, mode);
    let result;
    try {
      result = await withTimeout(
        saveLyricsData({ songId, lines: [{ line: 1, text: "テスト行", start: 1, end: 3 }] }),
        5000
      );
    } finally {
      restore();
    }
    const ok = result && result !== "__timeout__";
    assertEqual(Boolean(ok), true, `【v451 容量】歌詞（${mode}）：容量不足でも止まらずに終わる`);
    assertEqual(ok && result.saved, false, `【v451 容量】歌詞（${mode}）：保存できなかったと返る`);
    assertEqual(ok && result.storageFull, true, `【v451 容量】歌詞（${mode}）：容量不足だったことが返る`);
    assertEqual(ok && result.errors[0], STORAGE_FULL_TEXT, `【v451 容量】歌詞（${mode}）：利用者に見せる理由が返る`);
    assertEqual(sameRecord(await getLyricsData(songId), before), true, `【v451 容量】歌詞（${mode}）：元の記録はそのまま（壊れた記録が残らない）`);
  }

  for (const mode of ["commit", "request"]) {
    const before = await getCallData(songId);
    const restore = patchPutQuota("callData", 1, mode);
    let result;
    try {
      result = await withTimeout(
        saveCallData({ songId, calls: [{ text: "テスト", start: 1, end: 2, type: Object.values(CALL_TYPE)[0] }] }),
        5000
      );
    } finally {
      restore();
    }
    const ok = result && result !== "__timeout__";
    assertEqual(Boolean(ok), true, `【v451 容量】コール（${mode}）：容量不足でも止まらずに終わる`);
    assertEqual(ok && result.saved, false, `【v451 容量】コール（${mode}）：保存できなかったと返る`);
    assertEqual(ok && result.errors[0], STORAGE_FULL_TEXT, `【v451 容量】コール（${mode}）：利用者に見せる理由が返る`);
    assertEqual(sameRecord(await getCallData(songId), before), true, `【v451 容量】コール（${mode}）：元の記録はそのまま`);
  }

  {
    const guideId = MIX_AND_KOUJOU_GUIDE[0].id;
    const before = await getCallGuideData(guideId);
    const restore = patchPutQuota("callGuideData", 1, "commit");
    let result;
    try {
      result = await withTimeout(
        saveCallGuideData({ guideId, name: "テスト", category: "mix", songIds: [], textLines: ["テスト"], pronunciationLines: ["てすと"] }),
        5000
      );
    } finally {
      restore();
    }
    const ok = result && result !== "__timeout__";
    assertEqual(Boolean(ok), true, "【v451 容量】コールガイド：容量不足でも止まらずに終わる");
    assertEqual(ok && result.storageFull, true, "【v451 容量】コールガイド：容量不足だったことが返る");
    assertEqual(ok && result.errors[0], STORAGE_FULL_TEXT, "【v451 容量】コールガイド：利用者に見せる理由が返る");
    assertEqual(sameRecord(await getCallGuideData(guideId), before), true, "【v451 容量】コールガイド：元の記録はそのまま");
  }

  // ==== 容量不足でないエラーは、今まで通りそのまま投げる（ほかの失敗を容量不足と言わない） ====
  {
    const originalPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function patchedPut(...args) {
      if (this.name === "lyricsData") throw new DOMException("テスト用の別の失敗", "DataError");
      return originalPut.apply(this, args);
    };
    let thrownName = "";
    try {
      await saveLyricsData({ songId, lines: [{ line: 1, text: "テスト行", start: 1, end: 3 }] });
    } catch (error) {
      thrownName = error?.name ?? "";
    } finally {
      IDBObjectStore.prototype.put = originalPut;
    }
    assertEqual(thrownName, "DataError", "【v451 容量】歌詞：容量不足でない失敗は今まで通り投げる");
  }
}
