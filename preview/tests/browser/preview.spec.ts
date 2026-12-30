import { test, expect } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { selections, productId, type Selection } from "../../src/assembly";
for (const s of selections)
  test(`${productId(s)} renders with correct part counts`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const failures: string[] = [];
    page.on("requestfailed", (r) => failures.push(r.url()));
    await page.goto("/");
    await page.locator("[name=height]").selectOption(s.height);
    await page.locator("[name=width]").selectOption(String(s.width));
    await page.locator(`[name=style][value=${s.style}]`).check();
    await expect(page.locator("[name=color]")).toHaveCount(0);
    await expect(page.locator(".resin")).toHaveText(
      s.style === "NY" ? "9000HE Resin / 白" : "JLC Black Resin / 黒",
    );
    await expect(page.locator(".help")).toContainText(
      s.style === "NY" ? "黒のナイロンバー" : "銀色のM3ナット",
    );
    await expect(page.locator(".product-id")).toHaveText(productId(s));
    await expect(page.locator(".scene-message")).toHaveAttribute(
      "data-state",
      "ready",
    );
    const count =
      s.height === "3U"
        ? s.style === "NY"
          ? 8
          : 6 + 2 * s.width
        : s.style === "NY"
          ? 18
          : 12 + 6 * s.width;
    await expect(page.locator(".scene-message")).toHaveText(
      `${count}部品を表示中`,
    );
    await expect(page.locator("canvas")).toBeVisible();
    await expect(page.locator("tbody td:last-child")).toHaveText([
      "2",
      ...(s.height === "7U" ? ["2"] : []),
      String((s.height === "7U" ? 6 : 2) * (s.style === "NU" ? s.width : 1)),
      "2",
      ...(s.height === "7U" ? ["4", "2"] : ["2"]),
    ]);
    await page.screenshot({
      path: `test-results/screenshots/${productId(s)}.png`,
      fullPage: true,
    });
    expect(errors).toEqual([]);
    expect(failures).toEqual([]);
  });
test("exploded view and mobile controls", async ({ page }) => {
  await page.goto("/");
  await page.locator("[name=width]").selectOption("60");
  await page.locator("[name=style][value=NU]").check();

  await expect(page.locator(".scene-message")).toHaveAttribute(
    "data-state",
    "ready",
  );
  await page.getByRole("button", { name: "側面", exact: true }).click();
  await page.getByRole("button", { name: "全体・リセット" }).click();
  await page.locator(".explode").fill("100");
  await page.screenshot({
    path: "test-results/screenshots/exploded.png",
    fullPage: true,
  });
  await page.locator(".explode").fill("0");
  await page.locator("[data-layer=panel]").uncheck();
  await page.locator("[data-layer=panel]").check();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/screenshots/mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("failed asset is visible and later selection recovers", async ({
  page,
}) => {
  await page.route("**/cad/rails/nylon-single-v3-40hp.stl*", (route) =>
    route.request().resourceType() === "fetch"
      ? route.abort()
      : route.continue(),
  );
  await page.goto("/");
  await expect(page.locator(".scene-message")).toHaveAttribute(
    "data-state",
    "error",
  );
  await page.unrouteAll();
  await page.locator("[name=width]").selectOption("60");
  await expect(page.locator(".scene-message")).toHaveAttribute(
    "data-state",
    "ready",
  );
});

test("integration lifecycle, camera, visibility, explode, rapid selection and CSS isolation", async ({
  page,
}) => {
  await page.goto("/tests/browser/fixture.html");
  await expect(page.locator(".scene-message")).toHaveAttribute(
    "data-state",
    "ready",
  );
  expect(
    await page
      .locator("#host-main")
      .evaluate((el) => getComputedStyle(el).display),
  ).toBe("block");
  const snapshot = () => page.evaluate(() => window.rail.snapshot()!);
  const initial = await snapshot();
  await page.getByRole("button", { name: "正面", exact: true }).click();
  expect((await snapshot()).camera).not.toEqual(initial.camera);
  const front = await snapshot();
  await page.getByRole("button", { name: "拡大", exact: true }).click();
  expect((await snapshot()).camera).not.toEqual(front.camera);
  await page.getByRole("button", { name: "側面", exact: true }).click();
  expect((await snapshot()).camera).not.toEqual(front.camera);
  await page.getByRole("button", { name: "全体・リセット" }).click();
  (await snapshot()).camera.forEach((value, index) =>
    expect(value).toBeCloseTo(initial.camera[index], 8),
  );
  const canvas = page.locator("canvas");
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width / 2 + 60,
    box.y + box.height / 2 + 30,
    { steps: 5 },
  );
  await page.mouse.up();
  await page.getByRole("button", { name: "全体・リセット" }).click();
  await page.waitForTimeout(200);
  (await snapshot()).camera.forEach((value, index) =>
    expect(value).toBeCloseTo(initial.camera[index], 8),
  );
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width / 2 + 70,
    box.y + box.height / 2 + 30,
    { steps: 5 },
  );
  await page.mouse.up();
  expect((await snapshot()).camera).not.toEqual(initial.camera);
  await page.locator(".explode").fill("100");
  expect(
    (await snapshot()).items.every((x) => x.position.some((v) => v !== 0)),
  ).toBe(true);
  await page.locator("[data-layer=panel]").uncheck();
  expect((await snapshot()).items.filter((x) => !x.visible)).toHaveLength(4);
  await page.locator("[data-layer=panel]").check();
  await page.locator(".explode").fill("0");
  expect(
    (await snapshot()).items.every((x) => x.position.every((v) => v === 0)),
  ).toBe(true);
  await page.route("**/cad/rails/nuts-single-v3-60hp.stl*", async (route) => {
    if (route.request().resourceType() === "fetch")
      await new Promise((resolve) => setTimeout(resolve, 250));
    await route.continue();
  });
  await page.evaluate(() => {
    window.rail.setSelection({
      height: "3U",
      width: 60,
      style: "NU",
      color: "BK",
    });
    window.rail.setSelection({
      height: "3U",
      width: 40,
      style: "NY",
      color: "WH",
    });
  });
  await expect(page.locator(".product-id")).toHaveText("RAIL-3U-NY-WH-40");
  await expect(page.locator(".scene-message")).toHaveAttribute(
    "data-state",
    "ready",
  );
  await page.waitForTimeout(400);
  expect((await snapshot()).parts).toBe(8);
  await page.evaluate(() => window.rail.dispose());
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.locator("#fixture")).toBeEmpty();
});

declare global {
  interface Window {
    changes: Selection[];
    initialSelection: Selection;
    catalog: Selection[];
    mountPreview: typeof import("../../src/preview").mountRailPreview;
    rail: ReturnType<typeof import("../../src/preview").mountRailPreview>;
  }
}

test("body and insert colors match all eight selections and nuts are instanced", async ({
  page,
}) => {
  await page.goto("/tests/browser/fixture.html");
  for (const s of selections) {
    await page.evaluate((s) => window.rail.setSelection(s), s);
    await expect(page.locator(".scene-message")).toHaveAttribute(
      "data-state",
      "ready",
    );
    const items = await page.evaluate(() => window.rail.snapshot()!.items);
    const bodies = items.filter((x) => /^(single|double)-/.test(x.id));
    expect(bodies).toHaveLength(s.height === "3U" ? 2 : 4);
    expect(
      bodies.every((x) => x.color === (s.style === "NY" ? 0xf8f6ee : 0x282c31)),
    ).toBe(true);
    expect(items.filter((x) => x.id.startsWith("frame"))).toHaveLength(2);
    const inserts = items.filter((x) =>
      x.id.startsWith(s.style === "NY" ? "bar-" : "nuts-"),
    );
    expect(inserts).toHaveLength(s.height === "3U" ? 2 : 6);
    for (const item of inserts) {
      expect(item.color).toBe(s.style === "NY" ? 0x202124 : 0xc4c8cc);
      expect(item.instances).toBe(s.style === "NU" ? s.width : 0);
    }
  }
});

test("7U nut visibility and panel surfaces", async ({ page }) => {
  await page.goto("/tests/browser/fixture.html");
  await page.evaluate(() =>
    window.rail.setSelection({
      height: "7U",
      width: 60,
      style: "NU",
      color: "BK",
    }),
  );
  await page.locator("[data-state=ready]").waitFor();
  await page.locator(".explode").fill("100");
  await page.screenshot({
    path: "test-results/screenshots/nuts-exploded.png",
    fullPage: true,
  });
  for (const view of ["side", "left"]) {
    await page.locator(`[data-view=${view}]`).click();
    await page.screenshot({
      path: `test-results/screenshots/panel-${view}.png`,
      fullPage: true,
    });
  }
  await page.locator("[data-layer=nut]").uncheck();
  expect(
    (await page.evaluate(() => window.rail.snapshot()!.items)).filter(
      (x) => !x.visible,
    ),
  ).toHaveLength(6);
  await page.locator("[data-layer=nut]").check();
});

test("3U nut detail", async ({ page }) => {
  await page.goto("/tests/browser/fixture.html");
  await page.locator("[name=style][value=NU]").check();
  await expect(page.locator(".scene-message")).toHaveAttribute(
    "data-state",
    "ready",
  );
  await page.locator(".explode").fill("30");
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: "拡大", exact: true }).click();
  await page
    .locator("canvas")
    .screenshot({ path: "test-results/screenshots/nut-detail.png" });
});

test("invalid mount and updates leave DOM, viewer and callbacks intact", async ({
  page,
}) => {
  await page.goto("/tests/browser/fixture.html");
  await page.locator("[data-state=ready]").waitFor();
  const results = await page.evaluate((variants) => {
    const host = document.querySelector<HTMLElement>("#fixture")!;
    const before = host.innerHTML,
      snapshot = window.rail.snapshot();
    const errors = [];
    for (const s of variants) {
      const selection: Selection = {
        ...s,
        color: s.style === "NU" ? "WH" : "BK",
      };
      for (const run of [
        () => window.mountPreview(host, { selection }),
        () => window.rail.setSelection(selection),
      ]) {
        try {
          run();
        } catch (error) {
          errors.push((error as Error).message);
        }
      }
    }
    return {
      errors,
      unchanged:
        before === host.innerHTML &&
        JSON.stringify(snapshot) === JSON.stringify(window.rail.snapshot()),
      changes: window.changes,
    };
  }, selections);
  expect(results).toEqual({
    errors: Array(16).fill("未対応の構成です"),
    unchanged: true,
    changes: [selections[0]],
  });
  await page.locator("[name=style]:checked").press("ArrowDown");
  await expect(page.locator(".product-id")).toHaveText("RAIL-3U-NU-BK-40");
  await page.locator("[name=style]:checked").press("ArrowUp");
  await expect(page.locator(".product-id")).toHaveText("RAIL-3U-NY-WH-40");
  expect(await page.evaluate(() => window.changes)).toEqual([
    selections[0],
    selections[1],
    selections[0],
  ]);
});

test("catalog mutation cannot authorize inverse colors or disable valid IDs", async ({
  page,
}) => {
  await page.goto("/tests/browser/fixture.html");
  await page.locator("[data-state=ready]").waitFor();
  const result = await page.evaluate((valid) => {
    const host = document.querySelector<HTMLElement>("#fixture")!;
    const state = () =>
      JSON.stringify([host.innerHTML, window.rail.snapshot(), window.changes]);
    const before = state();
    window.catalog[0].color = "BK";
    window.catalog.splice(1, window.catalog.length - 1, {
      ...valid[1],
      color: "WH",
    });
    const errors = [];
    for (const selection of window.catalog) {
      for (const run of [
        () => window.rail.setSelection(selection),
        () => window.mountPreview(host, { selection }),
      ]) {
        try {
          run();
        } catch (error) {
          errors.push((error as Error).message);
        }
      }
    }
    return {
      errors,
      unchanged: before === state(),
      id: host.querySelector(".product-id")?.textContent,
    };
  }, selections);
  expect(result).toEqual({
    errors: Array(4).fill("未対応の構成です"),
    unchanged: true,
    id: "RAIL-3U-NY-WH-40",
  });
  for (const s of selections) {
    await page.evaluate((s) => window.rail.setSelection(s), s);
    await page.locator("[data-state=ready]").waitFor();
    await expect(page.locator(".product-id")).toHaveText(productId(s));
  }
  expect(await page.evaluate(() => window.changes)).toEqual([
    selections[0],
    ...selections,
  ]);
});

test("invalid exported defaults fail before mounting or subscribing", async ({
  page,
}) => {
  await page.goto("/tests/browser/fixture.html");
  await page.locator("[data-state=ready]").waitFor();
  await expect(page.locator(".product-id")).toHaveText("RAIL-3U-NY-WH-40");
  const attempts = await page.evaluate(() => {
    const original = { ...window.initialSelection };
    try {
      return (["NY", "NU"] as const).map((style) => {
        Object.assign(window.initialSelection, {
          style,
          color: style === "NY" ? "BK" : "WH",
        });
        const host = document.createElement("div");
        const child = host.appendChild(document.createElement("button"));
        let subscriptions = 0,
          callbacks = 0;
        const listen = host.addEventListener.bind(host);
        host.addEventListener = (
          ...args: Parameters<HTMLElement["addEventListener"]>
        ) => {
          subscriptions++;
          listen(...args);
        };
        let error = "";
        try {
          window.mountPreview(host, {
            onSelection: () => callbacks++,
            onError: () => callbacks++,
          });
        } catch (e) {
          error = (e as Error).message;
        }
        return {
          error,
          subscriptions,
          callbacks,
          originalChild: host.firstChild === child,
          className: host.className,
          canvases: host.querySelectorAll("canvas").length,
        };
      });
    } finally {
      Object.assign(window.initialSelection, original);
    }
  });
  expect(attempts).toEqual(
    Array(2).fill({
      error: "未対応の構成です",
      subscriptions: 0,
      callbacks: 0,
      originalChild: true,
      className: "",
      canvases: 0,
    }),
  );
  await page.evaluate(() => {
    window.rail.dispose();
    window.initialSelection.color = "BK";
    window.rail = window.mountPreview(
      document.querySelector<HTMLElement>("#fixture")!,
      {
        selection: { height: "3U", width: 40, style: "NU", color: "BK" },
      },
    );
  });
  await page.locator("[data-state=ready]").waitFor();
  await expect(page.locator(".product-id")).toHaveText("RAIL-3U-NU-BK-40");
  await page.evaluate(() => window.rail.dispose());
  await expect(page.locator("#fixture")).toBeEmpty();
});

// Vite serves files outside its root under /@fs/.
const railsUrl = `/@fs${fileURLToPath(new URL("../../../cad/rails", import.meta.url))}`;

test("standalone viewer reports an unsupported selection and keeps its model", async ({
  page,
}) => {
  const uncaught: string[] = [];
  page.on("pageerror", (e) => uncaught.push(e.message));
  await page.goto("/tests/browser/fixture.html");
  const result = await page.evaluate(async (railsUrl) => {
    const { createRailViewer } = await import("/src/viewer.ts" as string);
    const host = document.body.appendChild(document.createElement("div"));
    const errors: string[] = [];
    const viewer = createRailViewer(host, {
      resolveAsset: (name: string) => `${railsUrl}/${name}`,
      onError: (e: Error) => errors.push(e.message),
    });
    await viewer.setSelection(window.catalog[0]);
    const before = JSON.stringify(viewer.snapshot().items);
    await viewer.setSelection({ ...window.catalog[0], color: "BK" });
    const after = JSON.stringify(viewer.snapshot().items);
    viewer.dispose();
    host.remove();
    return { errors, loaded: before !== "[]", unchanged: before === after };
  }, railsUrl);
  expect(result).toEqual({
    errors: ["未対応の構成です"],
    loaded: true,
    unchanged: true,
  });
  expect(uncaught).toEqual([]);
});
