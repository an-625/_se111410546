import "./styles.css";
import {
  apiErrorMessage,
  createEntry,
  deleteEntry,
  fetchEntries,
  likeEntry,
} from "./api";
import { createEntryElement, renderEntries, updateEmptyState } from "./render";
import type { FieldErrors } from "./types";
import { validateEntry } from "./validate";

const form = document.querySelector<HTMLFormElement>("#entry-form")!;
const nameInput = document.querySelector<HTMLInputElement>("#name")!;
const messageInput = document.querySelector<HTMLTextAreaElement>("#message")!;
const submitButton = document.querySelector<HTMLButtonElement>("#submit")!;
const nameError = document.querySelector<HTMLElement>("#name-error")!;
const messageError = document.querySelector<HTMLElement>("#message-error")!;
const banner = document.querySelector<HTMLElement>("#error")!;
const list = document.querySelector<HTMLElement>("#entries")!;
const empty = document.querySelector<HTMLElement>("#empty-state")!;
const count = document.querySelector<HTMLElement>("#count")!;

function showBanner(message: string | null): void {
  banner.textContent = message ?? "";
  banner.hidden = message === null;
}

function showFieldErrors(errors: FieldErrors): void {
  nameError.textContent = errors.name ?? "";
  messageError.textContent = errors.message ?? "";
}

function updateCount(): void {
  count.textContent = String(list.children.length);
}

function refresh(): void {
  updateEmptyState(list, empty);
  updateCount();
}

async function loadEntries(): Promise<void> {
  try {
    const entries = await fetchEntries();
    renderEntries(list, empty, entries);
    updateCount();
  } catch (error) {
    showBanner(apiErrorMessage(error));
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showBanner(null);
  showFieldErrors({});

  const result = validateEntry({
    name: nameInput.value,
    message: messageInput.value,
  });

  if (!result.ok) {
    showFieldErrors(result.errors);
    return;
  }

  submitButton.disabled = true;
  try {
    const entry = await createEntry(result.value);
    list.prepend(createEntryElement(entry));
    form.reset();
    refresh();
  } catch (error) {
    showBanner(apiErrorMessage(error));
  } finally {
    submitButton.disabled = false;
  }
});

list.addEventListener("click", async (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
    "button[data-action]",
  );
  if (!button) {
    return;
  }

  const card = button.closest<HTMLElement>("[data-testid='entry-card']");
  const id = card?.dataset.id;
  if (!card || !id) {
    return;
  }

  button.disabled = true;
  try {
    if (button.dataset.action === "like") {
      const updated = await likeEntry(id);
      card.replaceWith(createEntryElement(updated));
    } else if (button.dataset.action === "delete") {
      await deleteEntry(id);
      card.remove();
      refresh();
    } else {
      button.disabled = false;
    }
  } catch (error) {
    showBanner(apiErrorMessage(error));
    button.disabled = false;
  }
});

void loadEntries();
