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

export class CmsAal2RequiredError extends Error {
  constructor() {
    super("Additional authenticator verification (AAL2) is required for this action. Your current session is authenticated at AAL1.");
    this.code = "CMS_AAL2_REQUIRED";
    this.name = "CmsAal2RequiredError";
  }
}
