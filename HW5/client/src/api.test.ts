import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  apiErrorMessage,
  createEntry,
  deleteEntry,
  fetchEntries,
  likeEntry,
} from "./api";

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("fetchEntries", () => {
  it("requests the entries endpoint and returns the list", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ entries: [{ id: "1" }, { id: "2" }] }));
    vi.stubGlobal("fetch", fetchMock);

    const entries = await fetchEntries();

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/entries",
      expect.objectContaining({ method: "GET" }),
    );
    expect(entries).toHaveLength(2);
  });
});

describe("createEntry", () => {
  it("posts JSON and returns the created entry", async () => {
    const created = { id: "1", name: "Alice", message: "Hi", likes: 0 };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ entry: created }, 201));
    vi.stubGlobal("fetch", fetchMock);

    const entry = await createEntry({ name: "Alice", message: "Hi" });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/entries",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Alice", message: "Hi" }),
      }),
    );
    expect(entry).toEqual(created);
  });
});

describe("likeEntry", () => {
  it("url-encodes the id and returns the updated entry", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ entry: { id: "a b", likes: 1 } }));
    vi.stubGlobal("fetch", fetchMock);

    const entry = await likeEntry("a b");

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/entries/a%20b/like",
      expect.objectContaining({ method: "POST" }),
    );
    expect(entry.likes).toBe(1);
  });
});

describe("deleteEntry", () => {
  it("accepts a 204 response without parsing a body", async () => {
    const json = vi.fn().mockRejectedValue(new Error("no body"));
    const fetchMock = vi
      .fn()
      .mockResolvedValue({ ok: true, status: 204, json } as unknown as Response);
    vi.stubGlobal("fetch", fetchMock);

    await expect(deleteEntry("a b")).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/entries/a%20b",
      expect.objectContaining({ method: "DELETE" }),
    );
    expect(json).not.toHaveBeenCalled();
  });
});

describe("error handling", () => {
  it("throws ApiError with the server message", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ message: "伺服器錯誤" }, 500));
    vi.stubGlobal("fetch", fetchMock);

    const error = await createEntry({ name: "Alice", message: "Hi" }).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(500);
    expect(error.message).toBe("伺服器錯誤");
  });

  it("exposes validation fields from a 422 response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          error: "validation_failed",
          fields: { name: "名字為必填欄位" },
        },
        422,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const error = await createEntry({ name: "", message: "" }).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(422);
    expect(error.fields?.name).toBe("名字為必填欄位");
  });

  it("falls back to a generic message for non-JSON errors", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => {
        throw new Error("not json");
      },
    } as unknown as Response);
    vi.stubGlobal("fetch", fetchMock);

    const error = await createEntry({ name: "Alice", message: "Hi" }).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toBe("請求失敗（502）");
  });

  it("returns a readable message for unknown errors", () => {
    expect(apiErrorMessage(new Error("boom"))).toBe("boom");
    expect(apiErrorMessage("something")).toBe("發生未知的錯誤");
  });
});
