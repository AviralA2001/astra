export type ApiError = Error & { status?: number; conditions?: string[] };

// Throws an Error carrying the server's message (NestJS `{ message }`), or the fallback text.
export async function throwApiError(response: Response, fallback: string): Promise<never> {
  const body = await response.json().catch(() => ({}));
  const message = Array.isArray(body.message) ? body.message.join('. ') : body.message;
  const error = new Error(message || fallback) as ApiError;
  error.status = response.status;
  error.conditions = body.conditions;
  throw error;
}

export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}
