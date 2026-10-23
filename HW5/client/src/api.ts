import type { Entry, FieldErrors } from "./types";

const API_BASE = "/api";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fields?: FieldErrors,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers: options.body === undefined ? undefined : { "Content-Type": "application/json" },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  if (!response.ok) {
    let message = `請求失敗（${response.status}）`;
    let fields: FieldErrors | undefined;

    try {
      const data = await response.json();
      if (typeof data?.message === "string") {
        message = data.message;
      }
      if (data?.fields && typeof data.fields === "object") {
        fields = data.fields as FieldErrors;
      }
    } catch {
      // Non-JSON error body, keep the default message.
    }

    throw new ApiError(message, response.status, fields);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function fetchEntries(): Promise<Entry[]> {
  const data = await request<{ entries: Entry[] }>("/entries");
  return data.entries;
}

export async function createEntry(input: { name: string; message: string }): Promise<Entry> {
  const data = await request<{ entry: Entry }>("/entries", {
    method: "POST",
    body: input,
  });
  return data.entry;
}

export async function likeEntry(id: string): Promise<Entry> {
  const data = await request<{ entry: Entry }>(`/entries/${encodeURIComponent(id)}/like`, {
    method: "POST",
  });
  return data.entry;
}

export async function deleteEntry(id: string): Promise<void> {
  await request<void>(`/entries/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export function apiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "發生未知的錯誤";
}
