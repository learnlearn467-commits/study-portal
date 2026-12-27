# 英語学習ポータル（Study Portal for 涼太）

ビルド不要の純粋な静的サイト（HTML / CSS / JS ＋ JS データ）。GitHub Pages にそのまま置けて、ローカルでも `index.html` をダブルクリックするだけで動きます（`file://` 検証済み。fetch は使わずデータは JS グローバル変数）。

## 収録内容

| 分野 | 内容 | 件数 |
|---|---|---|
| 📘 厳選イディオム500 | 001〜500 ＋ 最終見開きの手書きメモ | 500 ＋ 22 |
| 🧩 英文法 | 第6・7・8・9・11・12章（第10章 接続詞 p.294–325 はスキップ） | 章6 ／ ルール237 ／ 基本例文409 ／ 正誤バンク24 |
| 🔤 LEAP英単語 | Part 1(400)・Part 2(600)・Part 3(400)・Part 4(600)・+α(300) | 2,300語（例文3,850） |
| 🌳 統語論・生成文法ラボ | 対話型 SVG 樹形図／コア概念カード／ミニクイズ | 樹形図7セット（うち曖昧性は2構造トグル）・カード7・クイズ14 |

英文法の章別基本例文数：第6章 74 ／ 第7章 26 ／ 第8章 76 ／ 第9章 73 ／ 第11章 96 ／ 第12章 64。

## ディレクトリ構成

```
english-study-portal/
├── index.html            画面の骨組み（タブバー・メイン・フッター）
├── css/style.css         デザイン（ライト/ダーク自動＋トグル）
├── js/
│   ├── store.js          localStorage 状態管理・科目レジストリ SUBJECTS
│   ├── ui.js             共通ヘルパー・クイズエンジン・フラッシュカード
│   ├── dashboard.js      ホーム（目標バー・ストリーク・分野別バランス・苦手復習・チェックリスト）
│   ├── idioms.js         厳選イディオム500（4択3種・カード・一覧検索／苦手）
│   ├── grammar.js        英文法（空所補充・語句選択・英→日・正誤／章別リファレンス・検索）
│   ├── leap.js           LEAP 2,300語（Part/セクション/苦手・4択・カード・検索）
│   ├── syntax.js         樹形図ビューア・概念カード・ミニクイズ
│   ├── checklist.js      試験・学習チェックリスト（追加・編集・削除）
│   ├── data.js           データタブ（エクスポート/インポート/リセット/目標/テーマ）
│   └── app.js            ハッシュルーター・タブバー
├── data/
│   ├── leap.js           window.LEAP_DATA（2,300語）
│   ├── idioms.js         window.IDIOM_DATA（500＋手書き22）
│   ├── grammar.js        window.GRAMMAR_DATA ＋ window.GRAMMAR_JUDGE
│   └── syntax.js         window.SYNTAX_DATA
├── shots/                検証時のスクリーンショット（任意で削除可）
└── README.md
```

## 手元でプレビュー

- いちばん簡単：`index.html` をブラウザで開く（`file://` で動きます）。
- ローカルサーバー：`python3 -m http.server 8000` → `http://localhost:8000/`

## GitHub Pages 公開手順（最短）

1. GitHub で空のリポジトリを作る（例：`english-study-portal`、Public）。
2. このフォルダの中身をそのまま push する：
   ```
   cd english-study-portal
   git init
   git add .
   git commit -m "Add English study portal"
   git branch -M main
   git remote add origin https://github.com/<ユーザー名>/english-study-portal.git
   git push -u origin main
   ```
3. リポジトリの Settings → Pages → Build and deployment で **Source: Deploy from a branch**、**Branch: main / (root)** を選んで Save。
4. 数十秒〜数分で `https://<ユーザー名>.github.io/english-study-portal/` が公開される。
5. 更新は `git add -A && git commit -m "..." && git push` だけ。

（`gh` CLI が使えるなら `gh repo create english-study-portal --public --source=. --push` → 同じ Pages 設定。）

## これから教科を足すには（古文単語・公共倫理・世界史・物理基礎・化学基礎）

- ホームの「教科別バランス」・タブバー・「分野を選んで学習する」カードは、すべて `js/store.js` の `SUBJECTS` 配列から自動生成。
- 追加予定の教科はすでに `status: 'planned'` として登録済み（ダミー問題は入れていません）。
- 素材が届いたら：
  1. `data/kobun.js` などに `window.KOBUN_DATA = {...}` を作る。
  2. `js/kobun.js` で `window.renderKobun = function(main, query) { ... }` を書く（クイズは `UI.runQuiz(host, { subject:'kobun', questions, ... })`、カードは `UI.runDeck` をそのまま使える。記録は `APP.recordAnswer('kobun', itemKey, correct)` が自動で正答率・苦手キュー・ストリークに反映）。
  3. `index.html` に `<script>` を2行追加し、`app.js` のルーターに `else if (seg === 'kobun') renderKobun(main, query)` を1行足す。
  4. `store.js` の `SUBJECTS` で該当教科を `status:'active'`、`route:'#/kobun'`、`desc` を更新する。
- 進行状況の保存先も `state.stats['kobun']` / `state.wrong['kobun']` と教科IDで自動的に分かれる。

## 読み取りに関する注意（推測と確定の区別）

- イディオム #481 `see A off` は写真上端で番号が切れていたが、482 の直前の行であることから #481 と確定（意味は「Aを見送る」で可読）。
- 手書きメモ h2 `to be frank (with you)` の赤ペン訳は「ざっくりに言って」と読める（「ざっくばらんに言って」の可能性も。要確認）。
- 手書きメモのうち、#193・#194・#32・#440・#110 と内容が重なる項目にはその旨を `note` に記録（データには残している）。
- 英文法の例文267〜272 は本の p.195 と p.196 の両方に同じ番号が印刷されており（本の誤植と思われる）、p.196 側は `noLabel: "267（再）"` として区別して両方収録。
- 英文法 p.200–201（第6章の章末）・p.258–259（第8章の章末）・p.294–325（第10章 接続詞）は写真に含まれていない／指示によりスキップ。例文番号はそれぞれ 281→282、366→367 で連続しており、欠落はありません（423→473 の飛びは第10章スキップ分）。
- `IMG_9012`（イディオムの扉）はピンぼけのため内容抽出なし。`IMG_9021`（p.248–249）・`IMG_9023`（p.208–209）・`IMG_9024`（p.290–291）は既収録ページの再撮影で、内容一致を確認。
