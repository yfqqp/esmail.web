export class CmsConflictError extends Error {
  readonly code: "CMS_VERSION_CONFLICT";
  readonly expectedVersion: number;
  readonly actualVersion: number;
  constructor(expectedVersion: number, actualVersion: number);
}
export class CmsPermissionError extends Error {
  readonly code: "CMS_PERMISSION_DENIED";
  constructor(message?: string);
}
