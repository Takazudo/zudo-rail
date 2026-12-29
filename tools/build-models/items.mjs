// The catalog items that get a model. IDs are shared with the catalog pages.
import { readFileSync } from "node:fs";
import {
  assembly,
  bom,
  productId,
  railStyles,
  selections,
} from "../../preview/src/assembly.ts";

const contours = JSON.parse(
  readFileSync(
    new URL("../../preview/src/panel-contours.json", import.meta.url),
    "utf8",
  ),
);
const widths = [40, 60];
const select = (width, style) => ({
  height: "7U",
  width,
  style,
  color: railStyles[style].color,
});
const partIn = (selection, id) =>
  assembly(selection).find((part) => part.id === id);
const material = (selection, name) =>
  bom(selection).find((row) => row.name === name).material;

const rails = ["NY", "NU"].flatMap((style) =>
  ["single", "double"].flatMap((kind) =>
    widths.map((width) => {
      const selection = select(width, style);
      const sample = partIn(selection, `${kind}-1`);
      return {
        id: `rail-${style.toLowerCase()}-${kind}-${width}`,
        title: `${railStyles[style].name} ${kind} ${width}HP`,
        category: "body",
        color: selection.color,
        asset: sample.asset,
        sample,
        facts: [
          ["材質", material(selection, `${kind} レール本体`)],
          ["元データ", `cad/rails/${sample.asset}`],
          ...(kind === "double"
            ? [
                [
                  "7Uの取付軸",
                  "パネル穴から片軸約0.08〜0.10 mmずれる（未補正）",
                ],
              ]
            : []),
        ],
      };
    }),
  ),
);

const bars = [30, 40, 60].map((width) => {
  // No product uses the 30HP bar, so it borrows the 40HP bar's pose and material.
  const selection = select(width === 30 ? 40 : width, "NY");
  const asset = `bar-${width}hp.stl`;
  return {
    id: `bar-${width}`,
    title: `ナイロンバー ${width}HP`,
    category: "bar",
    asset,
    sample: partIn(selection, "bar-single-1"),
    facts: [
      ["材質", material(selection, "ナイロンバー")],
      ["元データ", `cad/rails/${asset}`],
      width === 30
        ? ["使う商品", "なし"]
        : ["座り位置", "溝寸法からの推定（実機未検証）"],
    ],
  };
});

const nut = {
  id: "slide-nut-m3",
  title: "M3スライドナット（表示用近似）",
  category: "nut",
  facts: [
    ["材質", material(select(40, "NU"), "スライドナット")],
    ["形状", "商品写真と溝寸法からの表示用近似。製造CADではない"],
  ],
};

const panels = [
  ["side-frame-3u", "サイドフレーム 3U", "frame3u", "3U side frame", "3U"],
  ["side-frame-7u", "サイドフレーム 7U", "frame7u", "7U side frame", "7U"],
  ["pad-3u", "パッド 3U", "pad3u", "3U pad", "7U"],
  ["pad-1u", "パッド 1U", "casePad1u", "1U pad", "7U"],
].map(([id, title, panel, row, height]) => {
  const selection = { ...select(40, "NY"), height };
  return {
    id,
    title,
    category: "panel",
    panel,
    samples: assembly(selection).filter((part) => part.panel === panel),
    row,
    facts: [
      ["材質", material(selection, row)],
      ["元データ", `cad/${contours[panel].path}`],
    ],
  };
});

export const parts = [...rails, ...bars, nut, ...panels];

export const products = selections.map((selection) => ({
  id: productId(selection).toLowerCase(),
  title: productId(selection),
  selection,
  assembly: assembly(selection),
}));

/** The catalog item that one entry of assembly() is an instance of. */
export const itemOf = (part) =>
  parts.find((item) =>
    part.category === "nut"
      ? item === nut
      : part.panel
        ? item.panel === part.panel
        : item.asset === part.asset,
  );

/** BOM quantities keyed by catalog item ID. */
export function bomCounts(rows, { width, style }) {
  const idOf = (name) => {
    if (name === "ナイロンバー") return `bar-${width}`;
    if (name === "スライドナット") return nut.id;
    const kind = /^(single|double) レール本体$/.exec(name)?.[1];
    if (kind) return `rail-${style.toLowerCase()}-${kind}-${width}`;
    return panels.find((panel) => panel.row === name).id;
  };
  return Object.fromEntries(rows.map(({ name, count }) => [idOf(name), count]));
}
