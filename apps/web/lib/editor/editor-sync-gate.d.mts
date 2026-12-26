export interface EditorSyncGate {
  begin(slug:string):number;
  markReady(token:number):boolean;
  capture(slug:string):number|null;
  isCurrent(slug:string,token:number):boolean;
  isReady(slug:string):boolean;
  invalidateIfCurrent(slug:string,token:number):boolean;
}
export declare function createEditorSyncGate():EditorSyncGate;
