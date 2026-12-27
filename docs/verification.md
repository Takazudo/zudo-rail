# プレビュー検証記録

## 固定色8構成（#7）

[部品数量表](../README.md#固定方式と部品数量)の各行を、[配置データ](assembly-transforms.json)と画面の部品表・表示数に照合する。NUのナットは描画グループ単位ではなくインスタンス数で集計する。NYの本体・バーは白と黒、NUの本体・M3ナットは黒と銀。7Uの側板は左右各1枚。

- 単体テストで8件の有効ID、逆色8件の拒否、部品数量、剛体行列、軸ずれ、ナット間隔、パネル表裏を検査。
- ブラウザでは色入力の不在、方式と仕様の連動、矢印キーでの往復、無効な初期値・更新時のDOMと描画状態・通知の維持、読込復帰、連続切替、視点、分解・表示切替、破棄を検査。テストごとの画像は `test-results/screenshots/` に出力する。

### 比較画像

main `68e354c` と変更後の `/` を Chromium 156.0.8078.4（SwiftShader、DPR 1）で撮影。各構成の読込完了後に「全体・リセット」を適用した全ページ画像。変更前は色を明示選択し、変更後は方式に応じた固定色を使用。内部色を確認するため、変更後の1200×980で分解表示100%のキャンバスも撮影。

| 商品ID | 390 × 844 | 1440 × 900 | 分解表示（変更後） |
| --- | --- | --- | --- |
| RAIL-3U-NY-WH-40 | [変更前](screenshots/fixed/base-390-RAIL-3U-NY-WH-40.png) [変更後](screenshots/fixed/head-390-RAIL-3U-NY-WH-40.png) | [変更前](screenshots/fixed/base-1440-RAIL-3U-NY-WH-40.png) [変更後](screenshots/fixed/head-1440-RAIL-3U-NY-WH-40.png) | [分解](screenshots/fixed/explode-RAIL-3U-NY-WH-40.png) |
| RAIL-3U-NU-BK-40 | [変更前](screenshots/fixed/base-390-RAIL-3U-NU-BK-40.png) [変更後](screenshots/fixed/head-390-RAIL-3U-NU-BK-40.png) | [変更前](screenshots/fixed/base-1440-RAIL-3U-NU-BK-40.png) [変更後](screenshots/fixed/head-1440-RAIL-3U-NU-BK-40.png) | [分解](screenshots/fixed/explode-RAIL-3U-NU-BK-40.png) |
| RAIL-3U-NY-WH-60 | [変更前](screenshots/fixed/base-390-RAIL-3U-NY-WH-60.png) [変更後](screenshots/fixed/head-390-RAIL-3U-NY-WH-60.png) | [変更前](screenshots/fixed/base-1440-RAIL-3U-NY-WH-60.png) [変更後](screenshots/fixed/head-1440-RAIL-3U-NY-WH-60.png) | [分解](screenshots/fixed/explode-RAIL-3U-NY-WH-60.png) |
| RAIL-3U-NU-BK-60 | [変更前](screenshots/fixed/base-390-RAIL-3U-NU-BK-60.png) [変更後](screenshots/fixed/head-390-RAIL-3U-NU-BK-60.png) | [変更前](screenshots/fixed/base-1440-RAIL-3U-NU-BK-60.png) [変更後](screenshots/fixed/head-1440-RAIL-3U-NU-BK-60.png) | [分解](screenshots/fixed/explode-RAIL-3U-NU-BK-60.png) |
| RAIL-7U-NY-WH-40 | [変更前](screenshots/fixed/base-390-RAIL-7U-NY-WH-40.png) [変更後](screenshots/fixed/head-390-RAIL-7U-NY-WH-40.png) | [変更前](screenshots/fixed/base-1440-RAIL-7U-NY-WH-40.png) [変更後](screenshots/fixed/head-1440-RAIL-7U-NY-WH-40.png) | [分解](screenshots/fixed/explode-RAIL-7U-NY-WH-40.png) |
| RAIL-7U-NU-BK-40 | [変更前](screenshots/fixed/base-390-RAIL-7U-NU-BK-40.png) [変更後](screenshots/fixed/head-390-RAIL-7U-NU-BK-40.png) | [変更前](screenshots/fixed/base-1440-RAIL-7U-NU-BK-40.png) [変更後](screenshots/fixed/head-1440-RAIL-7U-NU-BK-40.png) | [分解](screenshots/fixed/explode-RAIL-7U-NU-BK-40.png) |
| RAIL-7U-NY-WH-60 | [変更前](screenshots/fixed/base-390-RAIL-7U-NY-WH-60.png) [変更後](screenshots/fixed/head-390-RAIL-7U-NY-WH-60.png) | [変更前](screenshots/fixed/base-1440-RAIL-7U-NY-WH-60.png) [変更後](screenshots/fixed/head-1440-RAIL-7U-NY-WH-60.png) | [分解](screenshots/fixed/explode-RAIL-7U-NY-WH-60.png) |
| RAIL-7U-NU-BK-60 | [変更前](screenshots/fixed/base-390-RAIL-7U-NU-BK-60.png) [変更後](screenshots/fixed/head-390-RAIL-7U-NU-BK-60.png) | [変更前](screenshots/fixed/base-1440-RAIL-7U-NU-BK-60.png) [変更後](screenshots/fixed/head-1440-RAIL-7U-NU-BK-60.png) | [分解](screenshots/fixed/explode-RAIL-7U-NU-BK-60.png) |

## 旧16構成の検証履歴

- 全16構成の実STL/PCB描画と部品数、8商品ごとの代表画像（高さ/幅4組合せ×NY白/NU黒）。
- 19 unit tests: 商品ID/BOM/全剛体行列/取付軸、7U doubleの残留軸ずれを明示的に検査。
- 20 browser scenarios: 16選択・console/networkエラー監視・mobile、失敗資産の表示と復帰、orbit/zoom/preset/reset安定性/分解/可視性/遅延切替/dispose/CSS隔離、本体色と挿入材色の独立・ナットinstancing。
- 元STLと元PCBのSHA256、生成した全輪郭を原本から再抽出して比較。`working/`変更なし。
- 独立計画レビュー、独立実装レビュー、独立形状レビュー。レビュアーは別コンテキストのCodex、managerモデルを継承（モデル上書きなし）。

実装レビューの指摘: CSSのhostへの漏れ、操作テストのassert不足、生成輪郭の検証漏れ、OrbitControlsの慣性がreset後も残る問題。すべて修正して再検証。

### 旧画像

| 構成      | NY・白                                   | NU・黒                                   |
| --------- | ---------------------------------------- | ---------------------------------------- |
| 3U / 40HP | [画像](screenshots/RAIL-3U-NY-WH-40.png) | [画像](screenshots/RAIL-3U-NU-BK-40.png) |
| 3U / 60HP | [画像](screenshots/RAIL-3U-NY-WH-60.png) | [画像](screenshots/RAIL-3U-NU-BK-60.png) |
| 7U / 40HP | [画像](screenshots/RAIL-7U-NY-WH-40.png) | [画像](screenshots/RAIL-7U-NU-BK-40.png) |
| 7U / 60HP | [画像](screenshots/RAIL-7U-NY-WH-60.png) | [画像](screenshots/RAIL-7U-NU-BK-60.png) |

[ナット拡大](screenshots/nut-detail.png) / [ナット分解](screenshots/nuts-exploded.png) / [右外面](screenshots/panel-side.png) / [左外面](screenshots/panel-left.png) / [分解](screenshots/exploded.png) / [390pxモバイル](screenshots/mobile.png)。Playwright Chromium・software WebGLの実描画。旧版のテスト時に生成。

### 限界

NUナットの実CAD未取得のため、商品写真と溝断面に基づく表示用近似をBOM同数配置。詳細は[追加検証](visual-followup.md)。端部締結ねじは今回BOM指定に含まれず描画しない。NYバーは実溝寸法からの座り位置推定。閉じたSTL topology・目視組立は実製造/嵌合/強度の保証ではない。double railと7U穴の片軸約0.08–0.10mm差は保持して記録。Mac修復版とのバイト比較は未実施。公開hosting設定はない。

追加独立レビュー: ナット断面・配置・数量と写真に対する表裏材質を確認。過剰な材質グループによるdraw call増加を指摘され、連続面をまとめて修正・回帰テストを追加。7U/60HPとナット分解画像で再レビューし、残るブロッキング指摘なし。

main CIで16構成＋画像保存を1テストにまとめた30秒制限を超過したため、構成ごとに独立テストへ分割。各assertionと30秒制限を維持し、モバイル・分解表示は従来と同じ3U/60HP/NU/黒を明示して別テスト化。独立レビューで検証範囲の維持を確認。
