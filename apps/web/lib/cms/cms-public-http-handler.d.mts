export interface CmsPublicHttpHandlerOptions {
  service: {
    listPublished(input: { type?: "page" | "project" | "experience" | "achievement" | "article"; locale: "ar" | "en" | "ru"; search?: string; limit?: number; cursor?: string }): Promise<{ items: unknown[]; total: number; nextCursor: string | null }>;
    getPublishedBySlug(type: "page" | "project" | "experience" | "achievement" | "article", slug: string, locale: "ar" | "en" | "ru"): Promise<unknown | null>;
  };
  rateLimit: (request: Request) => boolean | Promise<boolean>;
}
export declare function createCmsPublicHttpHandler(options: CmsPublicHttpHandlerOptions): (request: Request) => Promise<Response>;
