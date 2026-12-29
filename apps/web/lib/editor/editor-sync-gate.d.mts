export interface EditorSyncGate {
  begin(slug:string):number;
  markReady(token:number):boolean;
  capture(slug:string):number|null;
  isCurrent(slug:string,token:number):boolean;
  isReady(slug:string):boolean;
  invalidateIfCurrent(slug:string,token:number):boolean;
}
export declare function createEditorSyncGate():EditorSyncGate;

export type EditorVersionReconciliation = "use-remote" | "local-ahead" | "identical" | "remote-ahead" | "same-version-conflict";
export declare function reconcileEditorVersions(localDocument: {version:number;snapshot:string}|null, remoteDocument: {version:number;snapshot?:string}):EditorVersionReconciliation;
