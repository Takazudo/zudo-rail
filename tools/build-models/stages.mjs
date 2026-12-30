import { itemOf } from "./items.mjs";

/** Reads against both white and black resin, in either page theme. */
const background = "slate";
const source = (id) => [{ id: "model", url: `${id}.glb` }];

export function partStage(item) {
  return {
    version: 1,
    title: item.title,
    background,
    sources: source(item.id),
    layers: [{ id: "part", label: item.title, match: "*" }],
    parts: { [item.id]: { label: item.title, facts: item.facts } },
  };
}

const layerNames = [
  ["body", "レール本体", (part) => part.category === "body"],
  ["bar", "ナイロンバー", (part) => part.category === "bar"],
  ["nut", "M3スライドナット（表示用近似）", (part) => part.category === "nut"],
  ["frame", "サイドフレーム", (part) => part.panel?.startsWith("frame")],
  ["pad", "パッド", (part) => part.panel && !part.panel.startsWith("frame")],
];

/** Parts that travel together in the exploded view share a nested layer. */
function sublayer({ explode: [x, y] }) {
  if (x !== 0) return x < 0 ? ["left", "左"] : ["right", "右"];
  if (y !== 0) return y < 0 ? ["bottom", "single 下"] : ["top", "single 上"];
  return ["middle", "double"];
}

function layers(assembly) {
  return layerNames.flatMap(([id, label, belongs]) => {
    const groups = Map.groupBy(assembly.filter(belongs), (part) =>
      sublayer(part).join(),
    );
    if (groups.size === 0) return [];
    return {
      id,
      label,
      layers: [...groups].map(([key, members]) => {
        const [side, name] = key.split(",");
        return {
          id: `${id}-${side}`,
          label: name,
          match: members.map((part) => part.id),
          explode: members[0].explode,
        };
      }),
    };
  });
}

/** Where a part sits in the front view, so that equal parts get different names. */
function position(part, assembly) {
  const x = part.category === "panel" ? Math.sign(part.matrix[12]) : 0;
  const row = (p) => (p.instances?.[0] ?? p.matrix)[13];
  const column = assembly
    .filter(
      (p) =>
        itemOf(p) === itemOf(part) &&
        (x === 0 || Math.sign(p.matrix[12]) === x),
    )
    .sort((a, b) => row(a) - row(b));
  const rank = column.indexOf(part);
  return [
    x === 0 ? "" : x < 0 ? "左" : "右",
    column.length === 1
      ? ""
      : column.length === 2
        ? ["下", "上"][rank]
        : `下から${rank + 1}段目`,
  ].join("");
}

export function productStage({ id, title, assembly }) {
  return {
    version: 1,
    title,
    background,
    sources: source(id),
    // A row of nuts selects as one part: nuts-single-0~01 belongs to nuts-single-0.
    partPattern: "^([^~]+)",
    layers: layers(assembly),
    parts: Object.fromEntries(
      assembly.map((part) => {
        const item = itemOf(part);
        return [
          part.id,
          {
            label: `${item.title} ${position(part, assembly)}`,
            facts: [
              ...item.facts,
              ...(part.instances
                ? [
                    ["数量", `${part.instances.length}個`],
                    ["配置", "1HP間隔の例示。実際の位置はモジュールによる"],
                  ]
                : []),
            ],
            href: `/docs/catalog/parts/${item.id}/`,
            linkLabel: "部品ページを見る",
          },
        ];
      }),
    ),
    scenes: [
      { id: "assembled", label: "組立", view: "iso", explode: 0 },
      { id: "exploded", label: "分解", view: "iso", explode: 1 },
    ],
  };
}
