import { expect, test } from "@playwright/test";

test("landing links into the live incident", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Contain the defect/ })).toBeVisible();
  await expect(page.getByText(/each square = 100 shafts/)).toBeVisible();
  await page.getByRole("link", { name: "See a live incident" }).click();
  await expect(page).toHaveURL(/\/incident\/demo/);
  await expect(page.getByText("INC-0417")).toBeVisible();
});

test("recording a Line 2 pass clears OEM-B", async ({ page }) => {
  await page.goto("/incident/demo");
  await expect(page.getByText("INC-0417")).toBeVisible();
  const oemB = page.locator("[data-order='OEM-B']");
  await expect(oemB).toBeVisible();
  await expect(oemB).not.toHaveAttribute("data-status", "clear");
  await page.getByRole("button", { name: "Record PASS on the Line 2 retained shaft" }).click();
  await expect(oemB).toHaveAttribute("data-status", "clear");
});

test("a narrow screen uses the flat floor", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/incident/demo");
  await expect(page.getByText(/Flat floor/)).toBeVisible();
});

test("validation does not invent results", async ({ page }) => {
  await page.goto("/validation");
  await expect(page.getByText("Not yet run — see /notebooks/README.md").first()).toBeVisible();
});

test("shift A clears OEM-C and the copilot names pallet P6", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop flow covers the copilot");
  await page.goto("/incident/demo");
  const oemC = page.locator("[data-order='OEM-C']");
  await expect(oemC).toBeVisible();
  await page.getByRole("button", { name: /Shift A/ }).click();
  await expect(oemC).toHaveAttribute("data-status", "clear");
  await page.getByRole("button", { name: "Ask “Why is OEM-C held?”" }).click();
  await expect(page.getByText(/Pallet P6/)).toBeVisible();
});

test("v3 pages render from the live incident", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop covers the new routes");
  await page.goto("/mission/demo/agents");
  await expect(page.getByRole("heading", { name: /You approve what ships/ })).toBeVisible();
  await page.goto("/plant/early-warning");
  await expect(page.getByRole("heading", { name: /Catch the drift/ })).toBeVisible();
  await page.goto("/mission/demo/risk");
  await expect(page.getByText("Model not trained yet").first()).toBeVisible();
  await page.goto("/mission/demo/root-cause");
  await expect(page.getByRole("heading", { name: /fastest way to be sure/ })).toBeVisible();
  await page.goto("/mesh");
  await expect(page.getByText("Signature verified")).toBeVisible();
});

test("lineage, records, closure, and settings render", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop covers the sibling screens");
  await page.goto("/incident/demo/lineage");
  await expect(page.getByRole("heading", { name: "Lineage" })).toBeVisible();
  await expect(page.getByRole("button", { name: /SL-2291/ }).first()).toBeVisible();
  await page.goto("/incident/demo/records");
  await expect(page.getByRole("heading", { name: "Records" })).toBeVisible();
  await expect(page.getByText("Needs review").first()).toBeVisible();
  await page.goto("/incident/demo/closure");
  await expect(page.getByRole("heading", { name: "Closure" })).toBeVisible();
  await expect(page.getByText(/REC-/).first()).toBeVisible({ timeout: 30_000 });
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Demo assumptions" })).toBeVisible();
  await expect(page.getByText("demo assumption").first()).toBeVisible();
});
