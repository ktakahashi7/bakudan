どっかん迷路バトル　公開のしかた

■ Netlify（かんたん）
1. zipを展開して、できた bakudan フォルダを用意します。
2. https://app.netlify.com/drop を開き、フォルダごとドラッグします。
3. 出てきた https:// のアドレスを2台のスマホで開きます。

■ GitHub Pages
1. 新しいリポジトリ（Public）を作り、フォルダの「中身」を全部アップロードします。
2. Settings → Pages → Branch を main / (root) にして Save します。
3. 数分後に https://ユーザー名.github.io/リポジトリ名/ で開けます。

■ ホーム画面に追加
iPhone：Safariの共有ボタン →「ホーム画面に追加」
Android：Chromeのメニュー →「ホーム画面に追加」

■ 2台対戦
1台目「部屋を作る」→ 出てきた5けたの番号を、2台目「部屋に入る」で入力します。
つながらない時は、2台を同じWi-Fiにつないでください。
相手を探す時だけ PeerJS の無料サーバーを使います（登録不要）。

■ 調整したい時（engine.js）
FUSE：爆弾が爆発するまでの秒数　　HURRY：火の玉が降り始める残り秒数
STAGES：ステージ（soft は壁の多さ）　AI：強さ1〜5の性格
直したら sw.js の dokkan-v1 の数字を1つ増やしてください。
