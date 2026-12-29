import {createCmsRequestSecurity} from "../cms/cms-request-security.mjs";
import {CloudinaryMediaUploadService} from "./cloudinary-upload-service.mjs";
import {CloudinaryMediaVerificationService} from "./media-upload-verification.mjs";
import {MediaPostgresRepository} from "./media-postgres-repository.mjs";
import {createPostgresMediaRateLimitStore,createMediaUploadRateLimiter} from "./postgres-media-rate-limit-store.mjs";
import {createMediaUploadHttpHandler} from "./media-upload-http-handler.mjs";
import {createMediaLibraryHttpHandler} from "./media-library-http-handler.mjs";
export function createPostgresMediaRuntime({pool,resolveSession,verifyCsrf,consumeRateLimit,allowedOrigins,env=process.env,rateLimitOptions,nowSeconds}={}){
 if(!pool||typeof pool.connect!=="function"||typeof pool.query!=="function")throw new TypeError("A PostgreSQL pool is required.");
 const security=createCmsRequestSecurity({resolveSession,verifyCsrf,consumeRateLimit,allowedOrigins});
 const repository=new MediaPostgresRepository(pool);
 const rateLimitStore=createPostgresMediaRateLimitStore(pool);
 const rateLimiter=createMediaUploadRateLimiter(rateLimitStore,rateLimitOptions);
 const uploadService=new CloudinaryMediaUploadService({env,authorizer:security.authorizer,rateLimiter,uploadIntents:repository});
 const verificationService=new CloudinaryMediaVerificationService({env,uploadIntents:repository,assetRepository:repository,nowSeconds});
 const handler=createMediaUploadHttpHandler({uploadService,verificationService,security});
 const libraryHandler=createMediaLibraryHttpHandler({repository,security});
 return Object.freeze({handler,libraryHandler,security,repository,rateLimitStore,rateLimiter,uploadService,verificationService});
}
