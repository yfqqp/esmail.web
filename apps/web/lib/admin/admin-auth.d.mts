export function requestAdminOtp(request: Request): Promise<Response>;
export function verifyAdminOtp(code: string): Promise<Response>;
export function getAdminSession(request: Request): Promise<Response>;
export function logoutAdmin(request: Request): Promise<Response>;
export function unauthorizedResponse(): Response;
export function isTrustedAdminOrigin(request: Request): boolean;
export function resolveAdminPrincipal(request: Request): Promise<{ authenticated: true; id: string; roles: ["owner"]; assuranceLevel: "aal1" } | null>;
export function verifyAdminCsrf(request: Request): Promise<boolean>;
