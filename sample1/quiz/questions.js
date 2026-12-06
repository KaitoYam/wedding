// 問題文は prompt、写真・イラスト・動画は media を差し替える。
// 素材はこのフォルダに media/ を作って置き、src に相対パスを指定する。
// 画像の例 { type: "image", src: "./media/q1.webp", alt: "衣装の候補" }
// 動画の例 { type: "video", src: "./media/q2.mp4", poster: "./media/q2.webp" }
// poster は省略可。media が null の場合は素材の位置と大きさを示すイラストを表示する。
// cardTitle は一覧用の短い見出し。showMediaInThumbnail が false の場合は一覧に既定のイラストを表示する。
export const questions = [
  {
    id: "q1",
    title: "ドレス＆タキシード",
    prompt: "ふたりがお色直しで着るドレスとタキシードは、どの組み合わせ？",
    art: "attire",
    showMediaInThumbnail: false,
    media: {
      type: "image",
      src: "./media/q1-tuxedo-and-dress.png",
      alt: "お色直しのタキシードとドレスの候補イラスト4組",
    },
    choiceLayout: "cards",
    choicesCaption: "タキシード × ドレス",
    choices: [
      "ライトグレー\n× ネイビー",
      "ネイビー\n× レッド",
      "ブラック\n× グリーン",
      "グリーン\n× ブラウン",
    ],
  },
  {
    id: "q2",
    title: "次の行動は？",
    introduction: "袋から、いつものごはんをどばーー！\nわたげの目の前で、エサ箱からあふれるくらい、一気に入れてみました。",
    prompt: "このあと、わたげはどうしたでしょう？",
    art: "action",
    showMediaInThumbnail: false,
    media: {
      type: "video",
      src: "./media/q2-watage.mp4",
      alt: "わたげの目の前でエサ箱にごはんを入れる様子",
      autoplayLoop: true,
    },
    choices: ["固まる", "逃げる", "食べる", "ジャンプする"],
    choiceLayout: "cards",
  },
  {
    id: "q3",
    title: "怒られたわたげの謎",
    introduction: "新婦にカキカキされてご満悦のわーちゃん。\nこの後、チンチラのわたげは新婦に怒られます。",
    prompt: "いったい、何をしたのでしょうか？？",
    art: "reason",
    showMediaInThumbnail: false,
    media: {
      type: "video",
      src: "./media/q3-watage.mp4",
      alt: "新婦になでられるチンチラのわたげ",
      aspectRatio: "9 / 16",
      autoplayLoop: true,
    },
    choices: ["カメラをかじる", "おしっこする", "壁をかじる", "新婦の手を噛む"],
    choiceLayout: "cards",
  },
  {
    id: "q4",
    title: "AIが描いたら？",
    introduction: "迎えたばかりのわーちゃんと新郎のツーショットです。\nこの写真をAIにディズニー風にしてとお願いしました。",
    prompt: "さて、どんな絵ができあがったでしょう？",
    art: "pencil",
    showMediaInThumbnail: false,
    media: {
      type: "image",
      src: "./media/q4-original-photo.jpg",
      alt: "畳に横になってチンチラと目線を合わせる人の写真",
    },
    choices: [
      "人もチンチラも写真にそっくりなイラストになった",
      "人がサイになった",
      "チンチラがパソコンのマウスになった",
      "人とチンチラが合体して、ひとりのキャラクターになった",
    ],
    choiceLayout: "cards",
  },
  {
    id: "q5",
    title: "枚数を当てろ！",
    prompt: "新婦の写真フォルダにあるわーちゃんの写真は何枚？",
    hint: "わーちゃんをお迎えしたのは2025年2月です！",
    art: "photos",
    showMediaInThumbnail: false,
    media: {
      type: "video",
      src: "./media/q5-camera-roll.mp4",
      poster: "./media/q5-camera-roll.jpg",
      alt: "新婦のiPhoneに並ぶわーちゃんの写真",
      autoplayLoop: true,
    },
    choices: ["100枚", "300枚", "500枚", "1000枚"],
    choiceLayout: "cards",
  },
];
