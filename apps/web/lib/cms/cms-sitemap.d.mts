export type CmsSitemapFrequency="monthly"|"yearly";
export interface CmsSitemapEntry{url:string;lastModified?:Date;changeFrequency:CmsSitemapFrequency;priority:number;alternates:{languages:Record<string,string>}}
export interface CmsSitemapPublicItem{type:"page"|"project"|"experience"|"achievement"|"article";slug:string;locale:"ar"|"en"|"ru";publishedAt:string|null}
export interface CmsSitemapPublicClient{listPublished(input:{locale:"ar"|"en"|"ru";type:CmsSitemapPublicItem["type"];limit:number;cursor?:string}):Promise<{items:CmsSitemapPublicItem[];total:number;nextCursor:string|null}>}
export declare function createCmsSitemapEntries(documents:unknown[],siteUrl:string):CmsSitemapEntry[];
export declare function createPublishedCmsSitemapEntries(client:CmsSitemapPublicClient,siteUrl:string,options?:{pageSize?:number;maxPages?:number}):Promise<CmsSitemapEntry[]>;
