import { useId, useState, type ChangeEvent, type SyntheticEvent } from 'react'
import { MAX_TITLE_LENGTH, validateTitle } from '../../validation'
import styles from './TaskForm.module.css'

interface TaskFormProps {
  /** Resolves to true when the task was created. */
  onCreate: (title: string) => Promise<boolean>
  isSubmitting: boolean
  /** Error returned by the API for the last submit, if any. */
  submitError: string | null
  /** Called when the user edits the title, to dismiss `submitError`. */
  onEdit: () => void
}

export function TaskForm({
  onCreate,
  isSubmitting,
  submitError,
  onEdit,
}: TaskFormProps) {
  const [title, setTitle] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)
  const inputId = useId()
  const errorId = useId()

  const error = validationError ?? submitError

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    setTitle(event.target.value)
    setValidationError(null)
    onEdit()
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = validateTitle(title)
    setValidationError(message)
    if (message) return

    // On failure the title stays in the field so it can be corrected.
    const created = await onCreate(title.trim())
    if (created) setTitle('')
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <label className={styles.label} htmlFor={inputId}>
        New task
      </label>
      <div className={styles.row}>
        <input
          id={inputId}
          className={styles.input}
          type="text"
          value={title}
          onChange={handleChange}
          placeholder="What needs to be done?"
          // Allows typing a bit past the limit so the validation message can
          // explain it, instead of silently stopping the keystrokes.
          maxLength={MAX_TITLE_LENGTH + 50}
          autoComplete="off"
          aria-invalid={error !== null}
          aria-describedby={error ? errorId : undefined}
        />
        <button className={styles.button} type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Adding…' : 'Add task'}
        </button>
      </div>
      {error && (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
