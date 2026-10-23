import type { FieldErrors } from "./types";

export const MAX_NAME_LEN = 50;
export const MAX_MESSAGE_LEN = 500;

export interface EntryInput {
  name: string;
  message: string;
}

export type ValidationResult =
  | { ok: true; value: { name: string; message: string } }
  | { ok: false; errors: FieldErrors };

export function validateEntry(input: EntryInput): ValidationResult {
  const name = input.name.trim();
  const message = input.message.trim();
  const errors: FieldErrors = {};

  if (name.length === 0) {
    errors.name = "請輸入名字";
  } else if ([...name].length > MAX_NAME_LEN) {
    errors.name = `名字不可超過 ${MAX_NAME_LEN} 個字`;
  }

  if (message.length === 0) {
    errors.message = "請輸入留言內容";
  } else if ([...message].length > MAX_MESSAGE_LEN) {
    errors.message = `留言不可超過 ${MAX_MESSAGE_LEN} 個字`;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, value: { name, message } };
}
