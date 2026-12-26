export interface EditorSecurityPrincipal {
  id: string;
  roles: string[];
  authenticated: true;
  assuranceLevel: "aal1" | "aal2";
}
export interface EditorRequestSecurityOptions {
  resolveSession(request: Request): Promise<EditorSecurityPrincipal | { principal: EditorSecurityPrincipal } | null>;
  verifyCsrf(request: Request, principal: EditorSecurityPrincipal): Promise<boolean> | boolean;
  consumeRateLimit(input: { request: Request; principal: EditorSecurityPrincipal }): Promise<boolean> | boolean;
  allowedOrigins: string[];
}
export interface EditorRequestSecurity {
  withPrincipal<T>(request: Request, callback: () => Promise<T>): Promise<T>;
  verifyRequest(): Promise<boolean>;
  rateLimit(request: Request): Promise<boolean>;
  authorizer: { resolvePrincipal(): Promise<EditorSecurityPrincipal | null> };
}
export function createEditorRequestSecurity(options: EditorRequestSecurityOptions): EditorRequestSecurity;
