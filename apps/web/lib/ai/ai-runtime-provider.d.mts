export type AiRuntimeRequestHandler = { POST(request: Request): Promise<Response> | Response };
export type AiRuntimeResolver = (request: Request) => AiRuntimeRequestHandler | null | Promise<AiRuntimeRequestHandler | null>;
export function configureAiRuntimeResolver(resolver: AiRuntimeResolver): void;
export function getAiRuntimeResolver(): AiRuntimeResolver | null;
export function createConfiguredAiRouteAdapter(): {
  POST(request: Request): Promise<Response>;
};
