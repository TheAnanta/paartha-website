export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "https://paartha-api-1088270011688.asia-south1.run.app").replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
