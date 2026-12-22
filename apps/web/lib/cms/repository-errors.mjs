export class CmsConflictError extends Error {
  constructor(expectedVersion, actualVersion) {
    super(`Content changed since it was opened (expected v${expectedVersion}, found v${actualVersion}).`);
    this.code = "CMS_VERSION_CONFLICT";
    this.expectedVersion = expectedVersion;
    this.actualVersion = actualVersion;
    this.name = "CmsConflictError";
  }
}

export class CmsPermissionError extends Error {
  constructor(message = "You do not have permission to perform this content action.") {
    super(message);
    this.code = "CMS_PERMISSION_DENIED";
    this.name = "CmsPermissionError";
  }
}
