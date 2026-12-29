export interface CmsNextRouteResolvers {
  getAdminHandler: (request: Request) => ((request: Request) => Promise<Response> | Response) | Promise<((request: Request) => Promise<Response> | Response)>;
  getPublicHandler: (request: Request) => ((request: Request) => Promise<Response> | Response) | Promise<((request: Request) => Promise<Response> | Response)>;
}
export interface CmsNextRouteMethods {
  GET(request: Request): Promise<Response>;
  POST(request: Request): Promise<Response>;
  PATCH(request: Request): Promise<Response>;
}
export interface CmsNextPublicRouteMethods {
  GET(request: Request): Promise<Response>;
}
export function createCmsNextRouteAdapter(resolvers: CmsNextRouteResolvers): {
  readonly admin: Readonly<CmsNextRouteMethods>;
  readonly public: Readonly<CmsNextPublicRouteMethods>;
};
