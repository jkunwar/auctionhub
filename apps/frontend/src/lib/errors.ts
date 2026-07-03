export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly fields?: Record<string, string>,
    public readonly status?: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}
