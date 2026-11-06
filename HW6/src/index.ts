export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

interface Message {
  id: number;
  name: string;
  message: string;
  created_at: string;
}

const MAX_NAME = 50;
const MAX_MESSAGE = 500;
const PAGE_SIZE = 50;

let schemaReady: Promise<unknown> | null = null;

function ensureSchema(env: Env): Promise<unknown> {
  if (!schemaReady) {
    schemaReady = env.DB.batch([
      env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          message TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
      `),
      env.DB.prepare(
        "CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages (created_at DESC)"
      ),
    ]).catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function text(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

async function listMessages(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    "SELECT id, name, message, created_at FROM messages ORDER BY id DESC LIMIT ?"
  )
    .bind(PAGE_SIZE)
    .all<Message>();

  return json({ messages: results ?? [] });
}

async function createMessage(request: Request, env: Env): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body." }, 400);
  }

  const payload = (body ?? {}) as Record<string, unknown>;
  const name = text(payload.name, MAX_NAME);
  const message = text(payload.message, MAX_MESSAGE);

  if (!name) return json({ error: "Please enter your name." }, 400);
  if (!message) return json({ error: "Please enter a message." }, 400);

  const created = await env.DB.prepare(
    "INSERT INTO messages (name, message) VALUES (?, ?) RETURNING id, name, message, created_at"
  )
    .bind(name, message)
    .first<Message>();

  return json({ message: created }, 201);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/messages") {
      try {
        await ensureSchema(env);
        if (request.method === "GET") return await listMessages(env);
        if (request.method === "POST") return await createMessage(request, env);
        return json({ error: "Method not allowed." }, 405);
      } catch (err) {
        console.error("API error:", err);
        return json({ error: "Something went wrong. Please try again." }, 500);
      }
    }

    if (url.pathname.startsWith("/api/")) {
      return json({ error: "Not found." }, 404);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
