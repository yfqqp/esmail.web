export type MediaRuntimeHandler=(request:Request)=>Promise<Response>;
export type MediaRuntimeResolver=(request:Request)=>Promise<MediaRuntimeHandler|null>|MediaRuntimeHandler|null;
export declare function configureMediaRuntimeResolver(resolver:MediaRuntimeResolver):void;
export declare function getMediaRuntimeResolver():MediaRuntimeResolver|null;
export declare function createConfiguredMediaRouteAdapter():Readonly<{POST(request:Request):Promise<Response>}>;

export declare function configureMediaLibraryRuntimeResolver(resolver:MediaRuntimeResolver):void;
export declare function createConfiguredMediaLibraryRouteAdapter():Readonly<{GET(request:Request):Promise<Response>}>;
