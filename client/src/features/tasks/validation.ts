/** Same limit as the API's CreateTaskDto. */
export const MAX_TITLE_LENGTH = 200

/** Returns an error message for an invalid title, or null when it is valid. */
export function validateTitle(title: string): string | null {
  const trimmed = title.trim()
  if (trimmed.length === 0) return 'Title is required.'
  if (trimmed.length > MAX_TITLE_LENGTH) {
    return `Title must be at most ${MAX_TITLE_LENGTH} characters.`
  }
  return null
}
