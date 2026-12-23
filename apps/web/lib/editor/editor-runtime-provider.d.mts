import type{EditorSecurity}from"./editor-http-handler.mjs";
export declare function configureEditorRuntimeResolver(fn:(request:Request)=>Promise<((request:Request)=>Promise<Response>)|null>|((request:Request)=>Promise<Response>)|null):void;
export declare function getEditorRuntimeResolver():((request:Request)=>Promise<((request:Request)=>Promise<Response>)|null>|((request:Request)=>Promise<Response>)|null)|null;
export declare function createConfiguredEditorRouteAdapter():{GET(request:Request):Promise<Response>;POST(request:Request):Promise<Response>;PUT(request:Request):Promise<Response>};
export declare function createEditorRuntimeHandler(options:{pool:ConstructorParameters<typeof import("./editor-postgres-repository.mjs").EditorPostgresRepository>[0];security:EditorSecurity}):Promise<(request:Request)=>Promise<Response>>;
