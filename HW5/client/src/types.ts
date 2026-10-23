export interface Entry {
  id: string;
  name: string;
  message: string;
  created_at: string;
  likes: number;
}

export interface FieldErrors {
  name?: string;
  message?: string;
}
