// 問題文は prompt、写真・イラスト・動画は media を差し替える。
// 素材はこのフォルダに media/ を作って置き、src に相対パスを指定する。
// 画像の例 { type: "image", src: "./media/q1.webp", alt: "衣装の候補" }
// 動画の例 { type: "video", src: "./media/q2.mp4", poster: "./media/q2.webp" }
// poster は省略可。media が null の場合は素材の位置と大きさを示すイラストを表示する。
export const questions = [
  {
    id: "q1",
    title: "ドレス＆タキシード",
    prompt: "ふたりがお色直しで着るドレスとタキシードは、どの組み合わせ？",
    art: "attire",
    media: {
      type: "image",
      src: "./media/q1-tuxedo-and-dress.png",
      alt: "お色直しのタキシードとドレスの候補イラスト4組",
    },
    choices: [
      "ライトグレー × ネイビー",
      "ネイビー × レッド",
      "ブラック × グリーン",
      "ディープフォレストグリーン × ブラウン",
    ],
  },
  {
    id: "q2",
    title: "わちゃの行動当て",
    prompt: "このとき、わちゃは次に何をした？",
    art: "action",
    media: null,
  },
  {
    id: "q3",
    title: "わちゃが怒られた理由",
    prompt: "わちゃは、どうして怒られた？",
    art: "reason",
    media: null,
  },
  {
    id: "q4",
    title: "シルエット",
    prompt: "このシルエットは誰？",
    art: "silhouette",
    media: null,
  },
  {
    id: "q5",
    title: "わちゃの写真の枚数",
    prompt: "かどのスマホに、わちゃの写真は何枚ある？",
    art: "photos",
    media: null,
  },
];
