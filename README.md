# Plamo Translate Chrome Extension (local)

簡単な Chrome 拡張（ポップアップ）で、ローカルの `http://localhost:11434/api/generate` に POST して翻訳結果を表示します。

インストールとテスト

1. Chrome で `chrome://extensions/` を開き、右上の「デベロッパーモード」を有効にします。
2. 「パッケージ化されていない拡張機能を読み込む」を押し、`chrome-extension` フォルダを選択します（このフォルダに manifest.json があること）。
3. 拡張アイコンをクリックしてポップアップを開き、翻訳元テキストを入力して「翻訳」ボタンを押します。
4. ローカルの API が CORS を許可している必要があります（`Access-Control-Allow-Origin: *` など）。

注意
- サンプルのアイコンは含まれていません。`icons/` を作成して `icon16.png` 等を置くか、manifest の icon パスを調整してください。
- アイコンはSVGを同梱しています（`icons/icon16.svg` 等）。
- API のレスポンスは `response` フィールドを期待しています。形式が異なる場合は `popup.js` の `extractTextFromJson` を調整してください。

履歴機能
- 翻訳結果は `chrome.storage.local` に保存され、ポップアップの「翻訳履歴」から再利用できます。
- 履歴は最大50件まで保存されます。"履歴クリア" で全削除できます。
