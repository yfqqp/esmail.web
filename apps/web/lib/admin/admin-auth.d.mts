export function requestAdminOtp(request: Request): Promise<Response>;
export function verifyAdminOtp(code: string): Promise<Response>;
export function getAdminSession(request: Request): Promise<Response>;
export function logoutAdmin(request: Request): Promise<Response>;
export function unauthorizedResponse(): Response;
export function isTrustedAdminOrigin(request: Request): boolean;
