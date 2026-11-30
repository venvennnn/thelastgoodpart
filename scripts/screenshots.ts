import { chromium, type Page, type Request } from "@playwright/test";
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";

const base = (process.env.SHOTS_URL ?? "http://localhost:3000").replace(/\/$/, "");
const dir = path.resolve("screenshots");
const names = ["mission-before.png", "mission-after.png", "evidence-package.png", "landing.png"] as const;

async function resetDemo(page: Page) {
  const response = await page.request.post(`${base}/api/incidents/demo/evidence`, {
    data: { type: "reset" },
  });
  if (!response.ok()) throw new Error(`Could not reset the demo incident (${response.status()})`);
}

function isBackground(request: Request) {
  const url = request.url();
  return url.startsWith("blob:") || url.startsWith("data:") || request.resourceType() === "websocket";
}

function waitForNetworkIdle(page: Page, quietMs = 500, timeoutMs = 20_000) {
  return new Promise<void>((resolve, reject) => {
    const pending = new Set<Request>();
    let quiet: NodeJS.Timeout | undefined;
    const arm = () => {
      if (quiet) clearTimeout(quiet);
      if (pending.size === 0) quiet = setTimeout(finish, quietMs);
    };
    const finish = () => {
      cleanup();
      resolve();
    };
    const add = (request: Request) => {
      if (isBackground(request)) return;
      pending.add(request);
      if (quiet) clearTimeout(quiet);
    };
    const remove = (request: Request) => {
      pending.delete(request);
      arm();
    };
    const fail = setTimeout(() => {
      const urls = [...pending].map((request) => request.url()).join(", ");
      cleanup();
      reject(new Error(`network idle timed out with ${pending.size} requests: ${urls}`));
    }, timeoutMs);
    const cleanup = () => {
      clearTimeout(fail);
      if (quiet) clearTimeout(quiet);
      page.off("request", add);
      page.off("requestfinished", remove);
      page.off("requestfailed", remove);
    };
    page.on("request", add);
    page.on("requestfinished", remove);
    page.on("requestfailed", remove);
    arm();
  });
}

async function settle(page: Page, floor: boolean) {
  await page.evaluate(() => document.fonts.ready);
  await waitForNetworkIdle(page);
  if (!floor) return;
  const handle = await page.waitForFunction(() => {
    const mode = document.querySelector("[data-floor-mode]")?.getAttribute("data-floor-mode");
    if (mode === "svg") return "svg";
    if (document.querySelector("[data-floor-frame='1']")) return "webgl";
    return undefined;
  }, undefined, { timeout: 30_000 });
  if ((await handle.jsonValue()) !== "webgl") {
    throw new Error("The floor fell back to SVG, so there is no 3D frame to wait for");
  }
}

async function save(page: Page, name: string) {
  await page.screenshot({ path: path.join(dir, name) });
}

async function main() {
  await mkdir(dir, { recursive: true });
  const browser = await chromium.launch({
    args: ["--use-gl=angle", "--use-angle=swiftshader"],
  });
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
    deviceScaleFactor: 2,
    colorScheme: "light",
  });
  page.setDefaultTimeout(45_000);
  page.setDefaultNavigationTimeout(45_000);
  try {
    await resetDemo(page);

    await page.goto(`${base}/mission/demo`, { waitUntil: "load" });
    await settle(page, true);
    await page.getByText("INC-0417").waitFor();
    await save(page, "mission-before.png");

    const pass = page.getByRole("button", { name: /Record PASS/ }).first();
    await pass.scrollIntoViewIfNeeded();
    await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes("/api/incidents/demo/evidence") &&
          response.request().method() === "POST" &&
          response.ok(),
      ),
      pass.click(),
    ]);
    await settle(page, true);
    await page.locator("[data-select-pallet='P6']").evaluate((el) => (el as HTMLButtonElement).click());
    const panel = page.getByRole("heading", { name: /^P6/ });
    await panel.waitFor();
    await panel.scrollIntoViewIfNeeded();
    await settle(page, true);
    await save(page, "mission-after.png");

    await resetDemo(page);
    await page.goto(`${base}/mesh`, { waitUntil: "load" });
    await page.getByText("Signature verified").scrollIntoViewIfNeeded();
    await settle(page, false);
    await save(page, "evidence-package.png");

    await page.goto(`${base}/`, { waitUntil: "load" });
    await page.locator("#top").scrollIntoViewIfNeeded();
    await settle(page, true);
    await save(page, "landing.png");
  } finally {
    await resetDemo(page).catch(() => undefined);
    await browser.close();
  }

  for (const name of names) {
    const file = path.join(dir, name);
    const info = await stat(file);
    console.log(`${file}\t${info.size}`);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
