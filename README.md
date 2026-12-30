# ZUDO RAIL 組立プレビュー（WIP）

高さ（3U / 7U）、幅（40HP / 60HP）、固定方式（NY / NU）を組み合わせた8構成です。レール・パネルは実形状、NUナットは表示用近似形状です。製造承認版ではありません。

## 固定方式と部品数量

- `zudo-rail-v2-nylon` ナイロンバーレール（NY-WH）は白の9000HE Resin本体と黒のナイロンバー。
- `zudo-rail-v2-nuts` 金属ナットレール（NU-BK）は黒のJLC Black Resin本体と銀色のM3スライドナット。

初期値は `RAIL-3U-NY-WH-40`。方式を切り替えると本体色も同時に変わります。外部からの指定には従来どおり `{ height, width, style, color }` が必要です。`mountRailPreview` と `setSelection` は逆色などの無効な指定を、表示変更や `onSelection` の呼び出し前に「未対応の構成です」で拒否します。

| 商品ID | single | double | バー | M3ナット | side frame | 3U pad | 1U pad | 合計 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| RAIL-3U-NY-WH-40 | 2 | 0 | 2 | 0 | 2 | 2 | 0 | 8 |
| RAIL-3U-NU-BK-40 | 2 | 0 | 0 | 80 | 2 | 2 | 0 | 86 |
| RAIL-3U-NY-WH-60 | 2 | 0 | 2 | 0 | 2 | 2 | 0 | 8 |
| RAIL-3U-NU-BK-60 | 2 | 0 | 0 | 120 | 2 | 2 | 0 | 126 |
| RAIL-7U-NY-WH-40 | 2 | 2 | 6 | 0 | 2 | 4 | 2 | 18 |
| RAIL-7U-NU-BK-40 | 2 | 2 | 0 | 240 | 2 | 4 | 2 | 252 |
| RAIL-7U-NY-WH-60 | 2 | 2 | 6 | 0 | 2 | 4 | 2 | 18 |
| RAIL-7U-NU-BK-60 | 2 | 2 | 0 | 360 | 2 | 4 | 2 | 372 |

## 起動

Node.js 22以上、pnpm 11.19.0:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

表示URL: `http://localhost:5173`。公開デプロイは設定していません。

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm check:assets
pnpm build
pnpm exec playwright install chromium
pnpm test:browser
```

ブラウザsuiteは利用環境のheavy/playwright guard経由で実行してください。全8構成の実描画、カメラ操作、読込失敗からの復帰、非同期切替、破棄を検証します。

## 組立決定と限界

- 7U side frame は左右1枚ずつ、**実板2枚**。ユーザー確認に基づき zudo-case と同じ組立を採用しました。以前の原価表 x1 は組立数量へ流用しません。
- 1U pad は中央に四角い開口のある `zb-side-frame-pad-1u/1u-padder.kicad_pcb`。P75 は概算原価用の代替参照であり形状には使用しません。
- double railと7U panelの軸間隔に約0.16–0.21mmの差があります。実嵌合は未検証です。
- NUスライドナットは商品画像と溝寸法を参考にした表示用近似です。BOMと同じ80/120/240/360個を例示配置します。製造CAD・嵌合保証ではありません。
- NYバーの配置は実溝寸法に基づく推定。Macの修復済みSTLとのバイト同一性は確認していません。

フレームは外側黒／内側銀、padは内側黒、切断端・穴壁は銀です。padの隠れた裏面は写真で確認できず、銀色を表示上の仮定としています。外箱、10BOX、価格は対象外です。

## 再利用境界

`src/preview.ts` の `mountRailPreview(host, options)` が日本語UIを提供します。`src/viewer.ts` の `createRailViewer(host, options)` はThree.jsだけの描画境界、`src/assembly.ts` が純粋な選択/BOM/配置データです。

- options: `selection`, `resolveAsset(filename)`, `onSelection(selection)`, `onError(error)`。
- 戻り値: `setSelection(selection)`, `snapshot()`, `dispose()`。
- `dispose()` はDOM/listener/WebGL/geometry/materialを破棄します。
- `resolveAsset` は既定でViteのSTL URLを使います。移植先では独自URLに置換可能。
- previewモジュールが専用スコープのCSSを読み込みます。zzmodへの実装・公開変更は行っていません。

[旧16構成の計画（履歴）](docs/preview-plan.md) / [形状根拠と変換](docs/asset-findings.md) / [出典manifest](docs/asset-manifest.json) / [全8構成の変換行列](docs/assembly-transforms.json) / [検証記録](docs/verification.md)。`working/`の製造資産は変更しません。PCB原本は出典検証用に保存しています。

ビルドはThree.jsを含むJS約700kB（gzip約183kB）のチャンク警告を表示します。動作失敗ではありませんが、埋込み時の遅延ロード・分割は将来の性能改善対象です。

[ナット形状・表面仕上げの根拠と追加検証（履歴）](docs/visual-followup.md)
