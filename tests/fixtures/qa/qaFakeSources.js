// 【2026-12-02新設・R14】質問AIの質問集で使う、テスト用の仮の YouTube 出演・最新情報（NEWS）のデータ。
// YouTube の動画の情報は git に入れない決まり（規約の30日ルール）なので、タイトルはすべて架空。実在の動画の情報は入れない。
// 出演の形：memberIds＝企画に出演。status：manual・cast-list＝確定／title-name・description-name＝推定／unconfirmed＝出演者未確認
export const QA_FAKE_YOUTUBE = {
  state: "ready",
  data: { fetchedAt: "2026-12-01T00:00:00Z" },
  error: null,
  videos: [
    { id: "fakeyt01", title: "（仮）野口衣織と佐々木舞香の料理企画", publishedAt: "2021-04-10", kind: "video", status: "cast-list", memberIds: ["noguchi-iori", "sasaki-maika"], footageMemberIds: [] },
    { id: "fakeyt02", title: "（仮）佐々木舞香のひとり旅", publishedAt: "2022-08-20", kind: "video", status: "manual", memberIds: ["sasaki-maika"], footageMemberIds: [] },
    { id: "fakeyt03", title: "（仮）全員でゲーム大会", publishedAt: "2023-02-14", kind: "video", status: "cast-list", memberIds: ["noguchi-iori", "sasaki-maika", "otani-emiri", "oba-hana"], footageMemberIds: [] },
    { id: "fakeyt04", title: "（仮）大谷映美里のメイク紹介", publishedAt: "2024-05-01", kind: "video", status: "cast-list", memberIds: ["otani-emiri"], footageMemberIds: [] },
    { id: "fakeyt05", title: "（仮）佐々木舞香と大場花菜のドライブ", publishedAt: "2024-11-03", kind: "video", status: "title-name", memberIds: ["sasaki-maika", "oba-hana"], footageMemberIds: [] },
    { id: "fakeyt06", title: "（仮）野口衣織のショート", publishedAt: "2025-06-30", kind: "short", status: "description-name", memberIds: ["noguchi-iori"], footageMemberIds: [] },
    { id: "fakeyt07", title: "（仮）大谷映美里と野口衣織の対談", publishedAt: "2025-09-09", kind: "video", status: "manual", memberIds: ["otani-emiri", "noguchi-iori"], footageMemberIds: [] },
    { id: "fakeyt08", title: "（仮）出演者のわからない動画", publishedAt: "2025-10-01", kind: "video", status: "unconfirmed", memberIds: [], footageMemberIds: [] },
    { id: "fakeyt09", title: "（仮）山本杏奈のリーダー会議", publishedAt: "2026-03-03", kind: "video", status: "cast-list", memberIds: ["yamamoto-anna"], footageMemberIds: [] },
    { id: "fakeyt10", title: "（仮）佐々木舞香の歌ってみた", publishedAt: "2026-07-07", kind: "short", status: "cast-list", memberIds: ["sasaki-maika"], footageMemberIds: [] },
  ],
};

export const QA_FAKE_NEWS = {
  state: "ready",
  fetchedAt: "2026-12-01T00:00:00Z",
  items: [
    { id: "fake-n1", title: "（テスト用）東京ドーム公演 チケット一般発売のお知らせ", publishedOn: "2026-11-28", category: "live", memberIds: [], url: "https://equal-love.jp/news/detail/fake-1", source: "official-news", fetchedAt: "2026-12-01T00:00:00Z" },
    { id: "fake-n2", title: "（テスト用）野口衣織 雑誌表紙決定のお知らせ", publishedOn: "2026-11-20", category: "media", memberIds: ["noguchi-iori"], url: "https://equal-love.jp/news/detail/fake-2", source: "official-news", fetchedAt: "2026-12-01T00:00:00Z" },
    { id: "fake-n3", title: "（テスト用）佐々木舞香 ラジオ出演のお知らせ", publishedOn: "2026-11-15", category: "media", memberIds: ["sasaki-maika"], url: "https://equal-love.jp/news/detail/fake-3", source: "official-news", fetchedAt: "2026-12-01T00:00:00Z" },
  ],
};
