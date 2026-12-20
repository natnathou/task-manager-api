export class DuplicateTaskTitleError extends Error {
  constructor(readonly title: string) {
    super(`A task titled "${title}" already exists`);
    this.name = 'DuplicateTaskTitleError';
  }
}
