# ZUDO RAIL（WIP）

ユーロラック用レールの組立セットです。高さ（3U / 7U）、幅（40HP / 60HP）、固定方式（NY ナイロンバー / NU 金属ナット）の8構成があります。このリポジトリには、CADデータ、組立プレビュー、ドキュメントサイトを置いています。

製造承認版ではありません。実機での嵌合は未検証です。

## 起動

Node.js 26.15以上、pnpm 11.19.0:

```sh
pnpm install --frozen-lockfile
pnpm dev           # ドキュメントサイト
pnpm preview:dev   # 組立プレビュー http://localhost:5173
```

## フォルダ

| 場所 | 内容 |
| --- | --- |
| `cad/` | 製造用STL、KiCad原本、出典とSHA-256 |
| `catalog/` | カタログの文章と材質（ページの生成元） |
| `preview/` | 構成を切り替えて見る3Dプレビュー |
| `doc/` | ドキュメントサイト |
| `tools/` | 検査・抽出・生成スクリプト |
| `circuit/` | zudo-circuit-doc の設定とテンプレート |

検査コマンドと作業のルールは[進め方](doc/src/content/docs/project/how-we-work.mdx)、商品と部品数量は[商品](doc/src/content/docs/catalog/products/index.mdx)にあります。
