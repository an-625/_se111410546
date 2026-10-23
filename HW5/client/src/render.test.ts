import { afterEach, describe, expect, it } from "vitest";
import { createEntryElement, formatDate, renderEntries } from "./render";
import type { Entry } from "./types";

const entry: Entry = {
  id: "entry-1",
  name: "Alice",
  message: "Hello world",
  created_at: "2026-01-02T03:04:05.000Z",
  likes: 3,
};

afterEach(() => {
  document.body.replaceChildren();
});

describe("createEntryElement", () => {
  it("renders the name, message, likes and timestamp", () => {
    const element = createEntryElement(entry);

    expect(element.dataset.id).toBe("entry-1");
    expect(element.querySelector(".entry-name")?.textContent).toBe("Alice");
    expect(element.querySelector(".entry-message")?.textContent).toBe("Hello world");
    expect(element.querySelector("[data-testid='like-count']")?.textContent).toBe("3");
    expect(element.querySelector("time")?.getAttribute("datetime")).toBe(entry.created_at);
  });

  it("exposes like and delete actions", () => {
    const element = createEntryElement(entry);

    expect(element.querySelector("[data-testid='like-button']")).not.toBeNull();
    expect(element.querySelector("[data-testid='delete-button']")?.textContent).toBe("刪除");
  });

  it("renders user content as text instead of HTML", () => {
    const evil = {
      ...entry,
      name: "<b>Bob</b>",
      message: "<img src=x onerror=alert(1)>",
    };

    const element = createEntryElement(evil);

    expect(element.querySelector("b")).toBeNull();
    expect(element.querySelector("img")).toBeNull();
    expect(element.querySelector(".entry-name")?.textContent).toBe("<b>Bob</b>");
    expect(element.querySelector(".entry-message")?.textContent).toBe(
      "<img src=x onerror=alert(1)>",
    );
  });
});

describe("renderEntries", () => {
  it("renders a card per entry and hides the empty state", () => {
    const list = document.createElement("div");
    const empty = document.createElement("p");
    empty.hidden = false;

    renderEntries(list, empty, [entry, { ...entry, id: "entry-2", name: "Bob" }]);

    expect(list.children).toHaveLength(2);
    expect(empty.hidden).toBe(true);
  });

  it("shows the empty state when there are no entries", () => {
    const list = document.createElement("div");
    const empty = document.createElement("p");

    renderEntries(list, empty, []);

    expect(list.children).toHaveLength(0);
    expect(empty.hidden).toBe(false);
  });
});

describe("formatDate", () => {
  it("returns the original value for invalid dates", () => {
    expect(formatDate("not-a-date")).toBe("not-a-date");
  });

  it("formats a valid ISO timestamp", () => {
    const formatted = formatDate(entry.created_at);

    expect(formatted).not.toBe(entry.created_at);
    expect(formatted.length).toBeGreaterThan(0);
  });
});
