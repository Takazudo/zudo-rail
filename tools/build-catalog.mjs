// Writes the catalog pages from catalog/items.json, the CAD manifest, the panel
// contours and preview/src/assembly.ts. `--check` fails on drift.
import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import {
  assembly,
  bom,
  productId,
  railStyles,
  selections,
} from "../preview/src/assembly.ts";

const root = new URL("../", import.meta.url);
const pages = new URL("doc/src/content/docs/catalog/", root);
const json = (path) => JSON.parse(readFileSync(new URL(path, root), "utf8"));
const items = json("catalog/items.json");
const manifest = json("cad/asset-manifest.json");
const contours = json("preview/src/panel-contours.json");
const nut = manifest.displayApproximations.nut;

const mm = (value) => value.toFixed(2);
const size = (values) => `${values.map(mm).join(" × ")} mm`;
const table = (head, align, rows) =>
  [head, align, ...rows].map((cells) => `| ${cells.join(" | ")} |`).join("\n");
const bullets = (notes) => notes.map((note) => `- ${note}`).join("\n");
const partLink = (part) => `[${part.name}](/docs/catalog/parts/${part.id}/)`;
const productLink = (product) =>
  `[${product.name}](/docs/catalog/products/${product.id}/)`;

const sourceKey = (source) =>
  source.mesh ?? source.panel ?? source.approximation;
const partBySource = new Map(
  items.parts.map((part) => [sourceKey(part.source), part]),
);
assert.equal(
  partBySource.size,
  items.parts.length,
  "Two parts share one source",
);
assert.equal(
  new Set(items.parts.map((part) => part.id)).size,
  items.parts.length,
);
for (const mesh of Object.keys(manifest.meshes))
  assert(partBySource.has(mesh), `${mesh} has no part in catalog/items.json`);

function bounds(source) {
  if (source.mesh) return manifest.meshes[source.mesh].bbox;
  if (source.panel) {
    const { outer, thickness } = contours[source.panel];
    const axis = (i) => outer.map((point) => point[i]);
    return [
      [Math.min(...axis(0)), Math.min(...axis(1)), 0],
      [Math.max(...axis(0)), Math.max(...axis(1)), thickness],
    ];
  }
  const [x, y, z] = nut.assumedEnvelopeMm;
  return [
    [-x / 2, -y / 2, 0],
    [x / 2, y / 2, z],
  ];
}
const extent = ([min, max]) => max.map((value, i) => value - min[i]);

function describe(part) {
  const [x, y, z] = extent(bounds(part.source));
  if (part.kind === "rail") {
    const core =
      manifest.coordinateContract.coreLengthMm[part.id.split("-").at(-1)];
    return {
      size: size([z, x, y]),
      rows: [
        [
          "長さ",
          z - core > 0.01
            ? `${mm(z)} mm（コア長 ${core} mm、両端のタブを含む）`
            : `${mm(z)} mm`,
        ],
        ["断面の外形", size([x, y])],
      ],
      file: `cad/rails/${part.source.mesh}`,
    };
  }
  if (part.kind === "bar")
    return {
      size: size([x, y, z]),
      rows: [
        ["長さ", `${mm(x)} mm`],
        ["幅 × 厚さ", size([y, z])],
      ],
      file: `cad/rails/${part.source.mesh}`,
    };
  if (part.kind === "panel") {
    const panel = contours[part.source.panel];
    return {
      size: size([x, y, z]),
      rows: [
        ["板の外形", size([x, y])],
        ["板厚", `${mm(z)} mm`],
        ["穴・開口", `${panel.holes.length}か所`],
      ],
      file: `cad/${panel.path}`,
    };
  }
  return {
    size: `${size([x, y, z])}（推定）`,
    rows: [
      ["幅 × レール方向 × 厚さ", `${size([x, y, z])}（推定）`],
      ["正面の幅", `${mm(nut.assumedFrontWidthMm)} mm（推定）`],
      ["中央の穴径", `${mm(nut.assumedHoleDiameterMm)} mm（推定）`],
    ],
    file: null,
  };
}

function productBounds(parts) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const part of parts) {
    const box = bounds(
      partBySource.get(part.asset ?? part.panel ?? "nut").source,
    );
    // Nut rows carry one matrix per nut; their group matrix is the identity.
    for (const m of part.instances ?? [part.matrix])
      for (let corner = 0; corner < 8; corner++) {
        const p = [0, 1, 2].map((i) => box[(corner >> i) & 1][i]);
        for (let i = 0; i < 3; i++) {
          const value =
            m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i];
          min[i] = Math.min(min[i], value);
          max[i] = Math.max(max[i], value);
        }
      }
  }
  return [min, max];
}

const products = selections.map((selection) => {
  const name = productId(selection);
  const placed = assembly(selection);
  const counts = new Map();
  for (const entry of placed) {
    const key = entry.asset ?? entry.panel ?? "nut";
    const part = partBySource.get(key);
    assert(part, `${name}: ${key} has no part in catalog/items.json`);
    counts.set(part, (counts.get(part) ?? 0) + (entry.instances?.length ?? 1));
  }
  const rows = bom(selection).map((row) => {
    const matches = [...counts.keys()].filter(
      (part) => part.bomName === row.name,
    );
    assert.equal(matches.length, 1, `${name}: ${row.name} must match one part`);
    const [part] = matches;
    assert.equal(
      counts.get(part),
      row.count,
      `${name}: ${part.id} count differs from bom()`,
    );
    assert(
      row.material.includes(part.material),
      `${name}: ${part.id} material differs from bom()`,
    );
    return { ...row, part };
  });
  assert.equal(rows.length, counts.size, `${name}: bom() omits a placed part`);
  return {
    id: name.toLowerCase(),
    name,
    selection,
    rows,
    size: extent(productBounds(placed)),
    total: rows.reduce((sum, row) => sum + row.count, 0),
  };
});

function page({ title, description, position, body }) {
  return `---
# GENERATED by tools/build-catalog.mjs — do not edit; change catalog/items.json and run \`pnpm catalog:build\`
title: ${JSON.stringify(title)}
description: ${JSON.stringify(description)}
sidebar_position: ${position}
---

${body.join("\n\n")}
`;
}
const stage = (id, title) =>
  `<ModelStage id="${id}" src="/models/${id}.stage.json" title="${title}" lang="ja" />`;

function partPage(part, index) {
  const facts = describe(part);
  const users = products.flatMap((product) =>
    product.rows
      .filter((row) => row.part === part)
      .map((row) => [productLink(product), row.count]),
  );
  return page({
    title: part.name,
    description: `${part.name}の寸法、材質、使用する商品。`,
    position: index + 2,
    body: [
      part.summary,
      stage(part.id, part.name),
      "## 仕様",
      table(
        ["項目", "内容"],
        ["---", "---"],
        [
          ["部品ID", `\`${part.id}\``],
          ...facts.rows,
          ["材質", part.material],
          ["色", part.color],
          [
            "元データ",
            facts.file ? `\`${facts.file}\`` : "表示用近似（実CADは未取得）",
          ],
        ],
      ),
      "## 使用する商品",
      users.length
        ? table(["商品", "1セットの数量"], ["---", "---:"], users)
        : "この部品を使う商品はありません。",
      "## 注意",
      bullets(part.notes),
    ],
  });
}

function productPage(product, index) {
  const { height, width, style } = product.selection;
  const text = items.products.styles[style];
  return page({
    title: product.name,
    description: `${height}・${width}HP・${railStyles[style].name}の構成、寸法、部品表。`,
    position: index + 2,
    body: [
      `${items.products.heights[height]}${text.summary}`,
      stage(product.id, product.name),
      "## 仕様",
      table(
        ["項目", "内容"],
        ["---", "---"],
        [
          ["商品ID", `\`${product.name}\``],
          ["高さ", height],
          ["幅", `${width}HP`],
          ["固定方式", `${style}（${railStyles[style].name}）`],
          ["色", text.color],
          ["組立外形（幅 × 高さ × 奥行）", size(product.size)],
        ],
      ),
      "組立外形は、CADデータを配置して計算した値です。実物の測定値ではありません。",
      "## 部品表",
      table(
        ["部品", "数量", "材質・備考"],
        ["---", "---:", "---"],
        [
          ...product.rows.map((row) => [
            partLink(row.part),
            row.count,
            row.material,
          ]),
          ["**合計**", `**${product.total}**`, ""],
        ],
      ),
      "## 注意",
      bullets([
        ...text.notes,
        ...items.products.heightNotes[height],
        ...items.products.notes,
      ]),
      "組み合わせ方は[組立](/docs/assembly/)、寸法の根拠と限界は[組立寸法と既知の限界](/docs/assembly/limits/)にあります。",
    ],
  });
}

const partsIndex = page({
  title: "部品",
  description: "商品を構成する全部品の寸法、材質、使用する商品数。",
  position: 3,
  body: [
    `部品は${items.parts.length}点です。部品名から、3D表示、元データ、使用する商品を確認できます。寸法はCAD上の外形です。`,
    ...items.kinds.flatMap((kind) => [
      `## ${kind.name}`,
      table(
        ["部品", "外形寸法", "材質", "使用する商品"],
        ["---", "---", "---", "---:"],
        items.parts
          .filter((part) => part.kind === kind.id)
          .map((part) => [
            partLink(part),
            describe(part).size,
            part.material,
            `${products.filter((p) => p.rows.some((row) => row.part === part)).length}商品`,
          ]),
      ),
    ]),
    "外形寸法の並びは、レール本体が長さ × 断面、バーが長さ × 幅 × 厚さ、ナットが幅 × レール方向 × 厚さ、サイドフレームとパッドが板の外形 × 板厚です。",
  ],
});

const quantityTable = (height) => {
  const group = products.filter(
    (product) => product.selection.height === height,
  );
  const names = [
    ...new Set(group.flatMap((product) => product.rows.map((row) => row.name))),
  ];
  const countOf = (product, name) =>
    product.rows.find((row) => row.name === name)?.count ?? 0;
  return table(
    [
      "部品",
      ...group.map(
        ({ id, selection }) =>
          `[${selection.style} ${selection.width}HP](/docs/catalog/products/${id}/)`,
      ),
    ],
    ["---", ...group.map(() => "---:")],
    [
      ...names.map((name) => [
        name,
        ...group.map((product) => countOf(product, name)),
      ]),
      ["**合計**", ...group.map((product) => `**${product.total}**`)],
    ],
  );
};
const productsIndex = page({
  title: "商品",
  description: `固定色${products.length}構成の商品ID、外形、部品数量。`,
  position: 4,
  body: [
    `商品は${products.length}構成です。NYは白の本体と黒のナイロンバー、NUは黒の本体と銀色のM3ナットの組み合わせに固定しています。どれを選ぶかは[選び方](/docs/catalog/choosing/)にあります。`,
    "## 一覧",
    table(
      ["商品ID", "固定方式", "組立外形（幅 × 高さ × 奥行）"],
      ["---", "---", "---"],
      products.map((product) => [
        productLink(product),
        product.selection.style,
        size(product.size),
      ]),
    ),
    "組立外形は、CADデータを配置して計算した値です。実物の測定値ではありません。",
    "## 部品数量",
    ...[
      ...new Set(products.map((product) => product.selection.height)),
    ].flatMap((height) => [`### ${height}`, quantityTable(height)]),
    "実機での嵌合は未検証です。ナットは表示用近似です。詳しくは[組立寸法と既知の限界](/docs/assembly/limits/)を参照してください。",
  ],
});

const output = new Map([
  ["parts/index.mdx", partsIndex],
  ["products/index.mdx", productsIndex],
  ...items.parts.map((part, i) => [`parts/${part.id}.mdx`, partPage(part, i)]),
  ...products.map((product, i) => [
    `products/${product.id}.mdx`,
    productPage(product, i),
  ]),
]);
const existing = ["parts", "products"].flatMap((dir) => {
  mkdirSync(new URL(dir, pages), { recursive: true });
  return readdirSync(new URL(dir, pages)).map((file) => `${dir}/${file}`);
});
for (const { id } of [...items.parts, ...products])
  for (const file of [`${id}.glb`, `${id}.stage.json`])
    assert(
      existsSync(new URL(`doc/public/models/${file}`, root)),
      `${file} is missing; run pnpm models`,
    );
const stale = existing.filter((file) => !output.has(file));

if (process.argv.includes("--check")) {
  const read = (file) =>
    existing.includes(file) ? readFileSync(new URL(file, pages), "utf8") : null;
  const changed = [...output]
    .filter(([file, text]) => read(file) !== text)
    .map(([file]) => file);
  assert.deepEqual(
    [...changed, ...stale],
    [],
    "Catalog pages are out of date; run pnpm catalog:build",
  );
  console.info(`${output.size} catalog pages match their sources`);
} else {
  for (const file of stale) rmSync(new URL(file, pages));
  for (const [file, text] of output) writeFileSync(new URL(file, pages), text);
  console.info(`Wrote ${output.size} catalog pages`);
}
