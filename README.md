# Study Portal（涼太の学習ポータル）

ビルド不要の純粋な静的サイト（HTML / CSS / JS ＋ JS データ）。GitHub Pages にそのまま置けて、ローカルでも `index.html` をダブルクリックするだけで動きます（`file://` 検証済み。fetch は使わずデータは JS グローバル変数）。

## 収録内容

| 分野 | 内容 | 件数 |
|---|---|---|
| 📘 厳選イディオム500 | 001〜500 ＋ 最終見開きの手書きメモ ／ 📖 マジ講義（前置詞20・基本動詞15・ペア比較22） | 500 ＋ 22 |
| 🧩 英文法 | 第6・7・8・9・11・12章（第10章 接続詞 p.294–325 はスキップ） ／ 📖 マジ講義 6章ガイド | 章6 ／ ルール237 ／ 基本例文409 ／ 正誤バンク24 |
| 🎈 ぼんぼんでてくる英単語 | Stage 1(#1–750)・Stage 2(#751–1500)・Stage 3(#1501–2000) ／ ホーム・ソロ学習（4択/例文穴埋め/タイピング）・カード・単語帳・AI対戦 | 2,000語 |
| 🌳 統語論・生成文法ラボ | 超入門ミニ講義（7テーマ・6ステップ構成）／用語集37語／対話型 SVG 樹形図（各セットの見どころ付き）／ミニクイズ | 樹形図7セット（うち曖昧性は2構造トグル）・概念ミニ講義7・クイズ14＋確認ミニ問7 |

英文法の章別基本例文数：第6章 74 ／ 第7章 26 ／ 第8章 76 ／ 第9章 73 ／ 第11章 96 ／ 第12章 64。

### 画面の作り（マジ講義とクイズの完全分離）

- 各教科ページの最上部に統一のモード切替（**📖 マジ講義** ／ **⚡ クイズ** ／ 🃏 カード ／ 🔍 一覧・検索）。ホームの教科カードからも「📖 マジ講義」「⚡ クイズ」へ直接入れます。
- クイズは「設定画面（範囲・形式・問題数）」と「1問1画面のフォーカスプレイ画面」を分離。プレイ中はヘッダーを最小限にし、大きな選択肢（A/B/C/D・高さ56px以上）、スリムな進捗バー（`3 / 10`＋正解数バッジ）、回答直後の緑/赤フィードバック、簡潔な解説カード＋「次の問題へ →」で進みます。
- マジ講義：英文法は「章の地図・阪大/共テのポイント・落とし穴・比較表・用語＋講義ノート（ルール⇄関連例文を展開）」、イディオムは「前置詞コアイメージ・基本動詞・紛らわしいペア」、統語論は「たとえ＋日本語の直感から入る6ステップの超入門ミニ講義・用語集・樹形図の見どころ」。
- **ぼんぼんでてくる英単語**（`bonbon`・全2,000語）は LEAP に代わって主軸の単語帳に。ポルンガさんの LEAP 画面（LEAP Vocab Arena）を参考に、ホームの習得度リング・100語ヒートマップ・14日推移・90日カレンダー・習得条件（連続2/3回）・カード・単語帳・AI対戦を実装。
- 全教科のマジ講義に図解を追加：公共（SVG 6点）／物理基礎（SVG 6点）／古文（敬語の矢印図・文学史時代マップ）／英文法（時制タイムライン）／イディオム（前置詞コアイメージ図）／世界史・歴史総合（Wikimedia Commons のフリーライセンス歴史地図3枚＋年表SVG2点）。

## ディレクトリ構成

```
english-study-portal/
├── index.html            画面の骨組み（タブバー・メイン・フッター）
├── css/style.css         デザイン（ライト/ダーク自動＋トグル）
├── js/
│   ├── store.js          localStorage 状態管理・科目レジストリ SUBJECTS
│   ├── ui.js             共通ヘルパー・モードバー・クイズエンジン（1問1画面）・カード
│   ├── dashboard.js      ホーム（目標バー・教科カード・記録・苦手復習・チェックリスト）
│   ├── idioms.js         厳選イディオム500（マジ講義・クイズ・カード・一覧検索）
│   ├── grammar.js        英文法（マジ講義・クイズ・一覧検索）
│   ├── bonbon.js         ぼんぼん 2,000語（ホーム・ソロ学習・カード・単語帳・AI対戦）
│   ├── syntax.js         マジ講義（概念ミニ講義・樹形図・用語集）・クイズ
│   ├── checklist.js      試験・学習チェックリスト（追加・編集・削除）
│   ├── data.js           データタブ（エクスポート/インポート/リセット/目標/テーマ）
│   ├── firebase-config.js Firebase 公開設定（firebaseConfig）＋匿名認証/Firestore 接続＋SHA-256
│   ├── ranking.js        🏆 ランキング・みんな（合い言葉制・ニックネーム）
│   └── app.js            ハッシュルーター・タブバー
├── data/
│   ├── bonbon.js         window.BONBON_DATA（2,000語・Stage1〜3・例文補完済み）
│   ├── idioms.js         window.IDIOM_DATA（500＋手書き22）
│   ├── idiom_guides.js   window.IDIOM_GUIDES（前置詞20・基本動詞15・ペア比較22）
│   ├── grammar.js        window.GRAMMAR_DATA ＋ window.GRAMMAR_JUDGE
│   ├── grammar_guides.js window.GRAMMAR_GUIDES（6章の講義ガイド）
│   ├── syntax.js         window.SYNTAX_DATA
│   └── syntax_guides.js  window.SYNTAX_GUIDES（ミニ講義7・用語集37・樹形図ガイド7）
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

## 🏆 ランキング・みんな（合い言葉制・Firebase）

- ホームの「🏆 ランキング・みんな」カード、または `#/ranking` から開きます。
- **参加**：ニックネーム（1〜20文字）・アイコン絵文字（10個から1つ）・合い言葉（4〜24文字、英数字／ひらがな／漢字など）を入れるだけ（Firebase の匿名認証を自動発行）。
- **起動時のログイン画面**（`js/auth.js`）：未ログインで開くと、フルスクリーンのゲートで「合い言葉＋ニックネーム」を入力して「学習をはじめる →」。コードに固定の合い言葉は持たず、同じ合い言葉を入れた人同士が同じ部屋に入ります。ログイン状態は `esp_auth_v1` に保存し、`esp_ranking_v1` のルーム・ニックネームと連携（既存の `esp_ranking_v1` ユーザーは自動ログイン）。ヘッダーの 🚪 または設定画面の「ログアウト（合い言葉・ニックネーム変更）」でログイン画面に戻れます。**ログアウトしても学習記録（`esp_state_v1`）は消しません。**
- **効果音（`js/fx.js` の `FX.se`）**：外部音源なしの Web Audio API シンセ。演出モード（✨ 荘厳／✨ 通常／🎬 オフ）と連動し、正解チャイム・コンボ（3–4／5–9 FEVER／10–14 AMAZING／15+ GODLIKE）・3回合格 MASTERED の黄金ファンファーレ・誤答・セッション完了（80%以上／100%）を鳴らします。設定画面で効果音の ON/OFF も切替可能（`esp_sfx_v1`）。
- **送るデータ**：ニックネーム・絵文字・学習の集計数字（総回答数・正解数・今週の回答数・連続日数・教科別の回答数と正解数）・最終学習日時のみ。メールアドレス・端末情報・個人情報は一切送りません。
- **合い言葉の扱い**：前後の空白を除き、NFKC 正規化・小文字化・空白除去したうえで SHA-256 ハッシュ（64桁 hex）を計算し、それを Firestore のルームID（`rooms/{roomId}/members/{匿名uid}`）にしています。合い言葉そのものはクラウドに送りません（端末内の localStorage にだけ保存）。
- **ランキングの種類**：総回答数／今週の回答数（月曜はじまり）／連続学習日数（ストリーク）／正答率（10問以上回答した人だけが順位対象）／教科別（イディオム・文法・ぼんぼん・統語論・古文 ※Firestore のキーは既存の `leap` のまま）。1〜3位はメダル、自分の行はハイライト。
- **同期**：クイズ・カードで1問答えるたびに、2.5秒のデバウンス付きで自動送信。ページを開いたときと「🔄 今すぐ同期」でも送信。ルーム切替（複数ルームに参加可）・プロフィール編集・退室（クラウドの自分の記録を削除）に対応。
- **オフライン / `file://`**：Firebase SDK は CDN から必要時のみ動的 import。読み込めないときは「ローカル専用モード」で自分の記録だけ表示し、エラーで落ちません（クラウド同期は https の公開ページで有効）。
- **Firebase 側の設定（無料 Spark プラン）**：
  - プロジェクト `ryota-study-portal`（Google Analytics・Gemini オフ）
  - Cloud Firestore（Standard エディション、`asia-northeast1` 東京、本番ルール）
  - Authentication：匿名（Anonymous）のみ有効。承認済みドメインに `learnlearn467-commits.github.io` を追加
  - Web アプリ `study-portal-web` の公開 `firebaseConfig` を `js/firebase-config.js` に記載（apiKey はクライアント公開前提の識別子。秘密鍵・サービスアカウント JSON は作成・保存しません）
- **セキュリティルール概要**（Firestore → ルール）：
  - `rooms/{roomId}/members/{memberId}` のみ許可（それ以外は既定で拒否）
  - 読み取り：匿名認証済みの人のみ
  - 作成・更新：`request.auth.uid == memberId`（本人のドキュメントのみ）かつ `roomId` が 64桁 hex（SHA-256）形式、かつ本文のフィールドを厳格に検証（`keys().hasOnly([...])`、ニックネーム1〜20文字、絵文字1〜8文字、各数値は 0〜上限の整数、`subjects` は5教科のみ・`correct <= answered`）
  - 削除：本人のみ（退室ボタン）
- **無料枠メモ（Spark）**：Firestore は 1日あたり読み取り 5万回・書き込み 2万回・削除 2万回、保存 1GiB、ネットワーク 10GiB/月まで無料。参加者は1人1ドキュメント（数百バイト）なので、友人同士の利用ではまず無料枠に収まります。課金（Blaze）へのアップグレードは不要・未設定です。
- **ランキング設定の保存先**：学習状態（`esp_state_v1`）とは別に `esp_ranking_v1` へ保存（既存の進捗・クイズ機能には触れません）。

## 🎨 デザインシステム（Apple HIG × 8px グリッド）

`css/style.css` の先頭に定義したトークンだけで余白・文字・角丸・色・動きを統一しています（コンポーネント側に px の直書きを増やさない）。

- **Spacing（8px 基準＋4px ハーフステップ）**: `--sp-1:4px` `--sp-2:8px` `--sp-3:12px` `--sp-4:16px` `--sp-5:20px` `--sp-6:24px` `--sp-8:32px` `--sp-10:40px` `--sp-12:48px`。`padding` / `margin` / `gap` は必ずこのどれか。
- **Typography**: Display 48 / Large Title 28・1.25・700 / Title 1 22・1.3・700 / Title 2 18・1.35・700 / Headline 16・1.4・600 / Body 16・1.75・400 / Subhead 14・1.55・500 / Caption 12・1.4・500（`--fs-*` `--lh-*` `--fw-*`）。数値は `font-variant-numeric: tabular-nums`。
- **Radius**: `--r-sm:8px` `--r-md:12px` `--r-lg:16px` `--r-xl:20px` `--r-pill:999px`。
- **Color（ライト / ダーク両対応）**: 面は Canvas `--bg` → Elevated `--surface` → Inset `--surface-2` → hairline `--line` / `--line-strong` の4層。セマンティックは `--brand`（学習アクション）/ `--good`（正解）/ `--bad`（不正解・削除）/ `--warn`（注意）/ `--info`（補足）。アクセント上に載せる文字は `--on-brand` 等の on-color トークン（ダークではアクセントが明るくなるため白文字にしない）。本文・補助テキストは WCAG AA 4.5:1 以上を確認済み。
- **Motion**: `150ms–220ms`・`--ease:cubic-bezier(0.2,0.8,0.2,1)`。`prefers-reduced-motion` では無効化。
- **Accessibility**: 主要ボタン・タブ・チップ・選択肢は最小 44px（`--tap`）、クイズ選択肢は 56px（`--tap-lg`）。`focus-visible` は 2px のブランド色リング。
- **Layout**: `--maxw:1120px`。スマホ 390px で横スクロールなし・左右余白 16px 均一、1180px 以上では左右 24px と 24px グリッド間隔に広がります。

## 読み取りに関する注意（推測と確定の区別）

- イディオム #481 `see A off` は写真上端で番号が切れていたが、482 の直前の行であることから #481 と確定（意味は「Aを見送る」で可読）。
- 手書きメモ h2 `to be frank (with you)` の赤ペン訳は「ざっくりに言って」と読める（「ざっくばらんに言って」の可能性も。要確認）。
- 手書きメモのうち、#193・#194・#32・#440・#110 と内容が重なる項目にはその旨を `note` に記録（データには残している）。
- 英文法の例文267〜272 は本の p.195 と p.196 の両方に同じ番号が印刷されており（本の誤植と思われる）、p.196 側は `noLabel: "267（再）"` として区別して両方収録。
- 英文法 p.200–201（第6章の章末）・p.258–259（第8章の章末）・p.294–325（第10章 接続詞）は写真に含まれていない／指示によりスキップ。例文番号はそれぞれ 281→282、366→367 で連続しており、欠落はありません（423→473 の飛びは第10章スキップ分）。
- `IMG_9012`（イディオムの扉）はピンぼけのため内容抽出なし。`IMG_9021`（p.248–249）・`IMG_9023`（p.208–209）・`IMG_9024`（p.290–291）は既収録ページの再撮影で、内容一致を確認。
