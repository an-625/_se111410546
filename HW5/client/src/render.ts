import type { Entry } from "./types";

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat("zh-TW", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function createEntryElement(entry: Entry): HTMLElement {
  const article = document.createElement("article");
  article.className = "entry";
  article.dataset.id = entry.id;
  article.dataset.testid = "entry-card";

  const header = document.createElement("div");
  header.className = "entry-header";

  const name = document.createElement("h3");
  name.className = "entry-name";
  name.textContent = entry.name;

  const time = document.createElement("time");
  time.className = "entry-time";
  time.dateTime = entry.created_at;
  time.textContent = formatDate(entry.created_at);

  header.append(name, time);

  const message = document.createElement("p");
  message.className = "entry-message";
  message.textContent = entry.message;

  const footer = document.createElement("div");
  footer.className = "entry-footer";

  const like = document.createElement("button");
  like.type = "button";
  like.className = "like-button";
  like.dataset.action = "like";
  like.dataset.testid = "like-button";
  like.setAttribute("aria-label", `對 ${entry.name} 的留言按讚`);

  const heart = document.createElement("span");
  heart.textContent = "♥";
  heart.setAttribute("aria-hidden", "true");

  const likes = document.createElement("span");
  likes.dataset.testid = "like-count";
  likes.textContent = String(entry.likes);

  like.append(heart, likes);

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "delete-button";
  remove.dataset.action = "delete";
  remove.dataset.testid = "delete-button";
  remove.textContent = "刪除";
  remove.setAttribute("aria-label", `刪除 ${entry.name} 的留言`);

  footer.append(like, remove);
  article.append(header, message, footer);

  return article;
}

export function renderEntries(
  list: HTMLElement,
  empty: HTMLElement,
  entries: Entry[],
): void {
  list.replaceChildren(...entries.map(createEntryElement));
  updateEmptyState(list, empty);
}

export function updateEmptyState(list: HTMLElement, empty: HTMLElement): void {
  empty.hidden = list.children.length > 0;
}
