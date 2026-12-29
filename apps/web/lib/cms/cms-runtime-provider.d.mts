export interface CmsRuntimeResolvers {
  getAdminHandler(request: Request): Promise<((request: Request) => Promise<Response> | Response) | null> | ((request: Request) => Promise<Response> | Response) | null;
  getPublicHandler(request: Request): Promise<((request: Request) => Promise<Response> | Response) | null> | ((request: Request) => Promise<Response> | Response) | null;
}
export declare function configureCmsRuntimeResolvers(resolvers: CmsRuntimeResolvers): void;
export declare function getCmsRuntimeResolvers(): Readonly<CmsRuntimeResolvers> | null;
export declare function createConfiguredCmsRouteAdapter(): {
  readonly admin: Readonly<{ GET(request: Request): Promise<Response>; POST(request: Request): Promise<Response>; PATCH(request: Request): Promise<Response> }>;
  readonly public: Readonly<{ GET(request: Request): Promise<Response> }>;
};
