export interface AiHttpGenerationResult {
  text: string;
  provider: "openai" | "anthropic";
  model: string;
  usedFallback?: boolean;
}
export interface AiHttpGenerationService {
  generate(input: unknown, options?: { allowFallback?: boolean; httpRequest?: Request }): Promise<AiHttpGenerationResult>;
}
export function createAiHttpHandler(input: {
  service: AiHttpGenerationService;
  verifyRequest: (request: Request) => boolean | Promise<boolean>;
  maxBodyBytes?: number;
}): Readonly<{
  POST(request: Request): Promise<Response>;
  handle(request: Request): Promise<Response>;
}>;
export const aiHttpHandlerConstants: Readonly<{ maxBodyBytes: number }>;
