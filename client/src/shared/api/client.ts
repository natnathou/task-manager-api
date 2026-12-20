/** Error raised for any failed API call, with the message to show the user. */
export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const NETWORK_ERROR_MESSAGE = 'Cannot reach the server. Please try again.'

/** Nest answers errors with `{ message: string | string[] }`. */
function extractMessage(body: unknown, fallback: string): string {
  if (typeof body === 'object' && body !== null && 'message' in body) {
    const { message } = body as { message: unknown }
    if (typeof message === 'string') return message
    if (Array.isArray(message)) return message.join(', ')
  }
  return fallback
}

/** The only place that calls `fetch`: base URL, JSON and error handling. */
export async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      ...init,
      headers: { 'content-type': 'application/json', ...init.headers },
    })
  } catch (error) {
    // Let aborted requests surface as such; anything else is a network failure.
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    throw new ApiError(NETWORK_ERROR_MESSAGE, 0)
  }

  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(
      extractMessage(body, `Request failed (${response.status})`),
      response.status,
    )
  }
  if (body === null) {
    // A success without a JSON body is a misbehaving server or proxy.
    throw new ApiError('Unexpected response from the server.', response.status)
  }
  return body as T
}
