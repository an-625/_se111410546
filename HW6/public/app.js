const form = document.getElementById("guestbook-form");
const nameInput = document.getElementById("name");
const messageInput = document.getElementById("message");
const submitBtn = document.getElementById("submit-btn");
const statusEl = document.getElementById("status");
const listEl = document.getElementById("list");
const countEl = document.getElementById("count");
const charCount = document.getElementById("char-count");

const MAX_MESSAGE = 500;

function setStatus(text, type = "") {
  statusEl.textContent = text;
  statusEl.className = "status" + (type ? " " + type : "");
}

function formatDate(value) {
  const date = new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z");
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function initials(name) {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]).join("").toUpperCase() || "?";
}

function messageCard(item) {
  const article = document.createElement("article");
  article.className = "message";

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = initials(item.name);
  avatar.setAttribute("aria-hidden", "true");

  const body = document.createElement("div");
  body.className = "message-body";

  const meta = document.createElement("div");
  meta.className = "message-meta";

  const name = document.createElement("span");
  name.className = "message-name";
  name.textContent = item.name;

  const time = document.createElement("time");
  time.className = "message-time";
  time.dateTime = item.created_at;
  time.textContent = formatDate(item.created_at);

  const text = document.createElement("p");
  text.className = "message-text";
  text.textContent = item.message;

  meta.append(name, time);
  body.append(meta, text);
  article.append(avatar, body);
  return article;
}

function render(messages) {
  listEl.replaceChildren();

  if (!messages.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No messages yet. Be the first to sign!";
    listEl.append(empty);
  } else {
    const fragment = document.createDocumentFragment();
    for (const item of messages) fragment.append(messageCard(item));
    listEl.append(fragment);
  }

  countEl.textContent = messages.length
    ? `${messages.length} message${messages.length === 1 ? "" : "s"}`
    : "";
}

async function loadMessages() {
  try {
    const res = await fetch("/api/messages");
    if (!res.ok) throw new Error("Failed to load messages.");
    const data = await res.json();
    render(data.messages);
  } catch (err) {
    listEl.replaceChildren();
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Could not load messages. Please refresh.";
    listEl.append(empty);
    console.error(err);
  }
}

async function submitMessage(event) {
  event.preventDefault();
  setStatus("");

  const name = nameInput.value.trim();
  const message = messageInput.value.trim();

  if (!name) {
    setStatus("Please enter your name.", "error");
    nameInput.focus();
    return;
  }
  if (!message) {
    setStatus("Please enter a message.", "error");
    messageInput.focus();
    return;
  }

  submitBtn.disabled = true;
  setStatus("Posting…");

  try {
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, message }),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data.error || "Failed to post message.");
    }

    messageInput.value = "";
    charCount.textContent = "0";
    setStatus("Thanks for signing!", "ok");
    await loadMessages();
    messageInput.focus();
  } catch (err) {
    setStatus(err.message || "Failed to post message.", "error");
  } finally {
    submitBtn.disabled = false;
  }
}

messageInput.addEventListener("input", () => {
  const length = Math.min(messageInput.value.length, MAX_MESSAGE);
  charCount.textContent = String(length);
});

form.addEventListener("submit", submitMessage);

loadMessages();
