export interface MediaUploadSession {
  begin(id: string): boolean;
  complete(id: string): boolean;
  fail(id: string): boolean;
  remove(id: string): boolean;
  clear(): boolean;
  isBusy(): boolean;
  isUploading(id: string): boolean;
  hasUploaded(id: string): boolean;
}
export function createMediaUploadSession(): MediaUploadSession;
