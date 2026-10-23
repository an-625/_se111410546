import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page, request }) => {
  const response = await request.get("/api/entries");
  const { entries } = (await response.json()) as { entries: Array<{ id: string }> };
  for (const entry of entries) {
    await request.delete(`/api/entries/${entry.id}`);
  }

  await page.goto("/");
  await expect(page.getByTestId("empty-state")).toBeVisible();
});

async function createEntry(page: Page, name: string, message: string) {
  await page.getByTestId("name-input").fill(name);
  await page.getByTestId("message-input").fill(message);
  await page.getByTestId("submit").click();

  const card = page.getByTestId("entry-card").filter({ hasText: name });
  await expect(card).toBeVisible();
  return card;
}

test("shows validation errors for blank fields", async ({ page }) => {
  await page.getByTestId("submit").click();

  await expect(page.getByTestId("name-error")).toHaveText("請輸入名字");
  await expect(page.getByTestId("message-error")).toHaveText("請輸入留言內容");
  await expect(page.getByTestId("entry-card")).toHaveCount(0);
});

test("creates an entry and clears the form", async ({ page }) => {
  const card = await createEntry(page, "測試使用者", "第一則留言");

  await expect(card.getByText("第一則留言")).toBeVisible();
  await expect(page.getByTestId("name-input")).toHaveValue("");
  await expect(page.getByTestId("message-input")).toHaveValue("");
  await expect(page.getByTestId("empty-state")).toBeHidden();
  await expect(page.getByTestId("count")).toHaveText("1");
});

test("likes an entry", async ({ page }) => {
  const card = await createEntry(page, "按讚者", "幫我按讚");
  await expect(card.getByTestId("like-count")).toHaveText("0");

  await card.getByTestId("like-button").click();

  await expect(
    page.getByTestId("entry-card").filter({ hasText: "按讚者" }).getByTestId("like-count"),
  ).toHaveText("1");
});

test("deletes an entry", async ({ page }) => {
  const card = await createEntry(page, "待刪除", "再見");

  await card.getByTestId("delete-button").click();

  await expect(page.getByTestId("entry-card").filter({ hasText: "待刪除" })).toHaveCount(0);
  await expect(page.getByTestId("empty-state")).toBeVisible();
});

test("keeps entries after reloading the page", async ({ page }) => {
  await createEntry(page, "持久化", "重新整理還在");

  await page.reload();

  await expect(
    page.getByTestId("entry-card").filter({ hasText: "持久化" }),
  ).toBeVisible();
});

test("shows a banner when the API fails", async ({ page }) => {
  await page.route("**/api/entries", async (route) => {
    if (route.request().method() === "POST") {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ message: "伺服器錯誤" }),
      });
    } else {
      await route.continue();
    }
  });

  await page.getByTestId("name-input").fill("小明");
  await page.getByTestId("message-input").fill("這筆會失敗");
  await page.getByTestId("submit").click();

  await expect(page.getByTestId("error-banner")).toBeVisible();
  await expect(page.getByTestId("error-banner")).toHaveText("伺服器錯誤");
  await expect(page.getByTestId("entry-card")).toHaveCount(0);
});
