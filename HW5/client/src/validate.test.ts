import { describe, expect, it } from "vitest";
import { MAX_MESSAGE_LEN, MAX_NAME_LEN, validateEntry } from "./validate";

describe("validateEntry", () => {
  it("trims and returns normalized values", () => {
    expect(validateEntry({ name: "  Alice  ", message: "  Hello  " })).toEqual({
      ok: true,
      value: { name: "Alice", message: "Hello" },
    });
  });

  it("requires both fields", () => {
    const result = validateEntry({ name: "   ", message: "" });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toEqual({
        name: "請輸入名字",
        message: "請輸入留言內容",
      });
    }
  });

  it("reports only the invalid field", () => {
    const result = validateEntry({ name: "Alice", message: "" });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toEqual({ message: "請輸入留言內容" });
    }
  });

  it("accepts values exactly at the limits", () => {
    const result = validateEntry({
      name: "好".repeat(MAX_NAME_LEN),
      message: "好".repeat(MAX_MESSAGE_LEN),
    });

    expect(result.ok).toBe(true);
  });

  it("counts unicode characters instead of utf-16 units", () => {
    const result = validateEntry({
      name: "😀".repeat(MAX_NAME_LEN + 1),
      message: "hi",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.name).toBe(`名字不可超過 ${MAX_NAME_LEN} 個字`);
    }
  });

  it("rejects messages longer than the limit", () => {
    const result = validateEntry({
      name: "Alice",
      message: "x".repeat(MAX_MESSAGE_LEN + 1),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.message).toBe(`留言不可超過 ${MAX_MESSAGE_LEN} 個字`);
    }
  });
});
