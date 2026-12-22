/** Calls to the API. Every failure becomes an ApiError with something a person can read. */

export const NOT_RESPONDING =
  "Accountable isn't responding. Check that it's still running, then try again"
export const NO_LONGER_EXISTS = 'This record no longer exists'

export class ApiError extends Error {
  constructor(
    /** 0 when there was no answer at all. */
    readonly status: number,
    /** For a refused request, a message for each field. */
    readonly errors: Record<string, string> = {},
  ) {
    super(
      status === 404
        ? NO_LONGER_EXISTS
        : status === 422
          ? Object.values(errors).join('. ')
          : NOT_RESPONDING,
    )
  }
}

export const isMissing = (error: unknown) => error instanceof ApiError && error.status === 404

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api/${path}`, {
      method,
      ...(body !== undefined && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    })
  } catch {
    throw new ApiError(0)
  }
  if (response.status === 422) throw new ApiError(422, (await response.json()).errors)
  if (!response.ok) throw new ApiError(response.status)
  return response.status === 204 ? (undefined as T) : response.json()
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: (path: string) => request<void>('DELETE', path),
}
