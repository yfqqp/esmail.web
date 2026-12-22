export class CmsConflictError extends Error {
  readonly code = "CMS_VERSION_CONFLICT";
  readonly expectedVersion: number;
  readonly actualVersion: number;
  constructor(expectedVersion: number, actualVersion: number) {
    super(`Content changed since it was opened (expected v${expectedVersion}, found v${actualVersion}).`);
    this.expectedVersion = expectedVersion;
    this.actualVersion = actualVersion;
    this.name = "CmsConflictError";
  }
}

export class CmsPermissionError extends Error {
  readonly code = "CMS_PERMISSION_DENIED";
  constructor(message = "You do not have permission to perform this content action.") {
    super(message);
    this.name = "CmsPermissionError";
  }
}
