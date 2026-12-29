import { parsePageDocument } from "./page-document.mjs";
import { readLocalDraft, writeLocalDraft } from "./local-draft-store.mjs";
import { pageDraftStorageKey, pageWorkspaceConstants, readPageWorkspace, writePageWorkspace } from "./page-workspace.mjs";
import { readPageRevisions, pageRevisionHistoryConstants } from "./page-revision-history.mjs";

const BACKUP_KIND = "qamariya-editor-workspace";
const BACKUP_VERSION = 1;
const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
const utf8Bytes = (value) => new TextEncoder().encode(value).byteLength;
function assertStorage(storage) {
  if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function" || typeof storage.removeItem !== "function") throw new TypeError("A browser-compatible storage adapter is required.");
}
function normalizeWorkspace(workspace) {
  if (!workspace || workspace.schemaVersion !== 1 || !Array.isArray(workspace.slugs) || workspace.slugs.length < 1 || workspace.slugs.length > pageWorkspaceConstants.MAX_PAGES) throw new RangeError("The backup must contain between 1 and 50 pages.");
  const slugs=[], seen=new Set();
  for (const slug of workspace.slugs) {
    if (typeof slug!=="string"||slug.length>60||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||seen.has(slug)) throw new TypeError("The backup contains an invalid or duplicate page slug.");
    seen.add(slug); slugs.push(slug);
  }
  if(!seen.has(workspace.activeSlug))throw new TypeError("The active page must belong to the backup workspace.");
  return {schemaVersion:1,slugs,activeSlug:workspace.activeSlug};
}
function normalizeDocument(slug,value) {
  const document=parsePageDocument(JSON.stringify(value));
  if(document.slug!==slug)throw new TypeError("A page document slug does not match its workspace entry.");
  return document;
}
function revisionKey(slug){return pageRevisionHistoryConstants.KEY_PREFIX+slug;}
function normalizeRevisions(slug,value) {
  if(value===undefined)return [];
  if(!Array.isArray(value)||value.length>pageRevisionHistoryConstants.MAX_REVISIONS)throw new TypeError("A page revision list is malformed.");
  const raw=JSON.stringify({schemaVersion:1,revisions:value});
  const adapter={getItem:()=>raw,setItem(){},removeItem(){}};
  return readPageRevisions(adapter,slug);
}
function writeRevisions(storage,slug,revisions) {
  const key=revisionKey(slug);
  if(!revisions.length){storage.removeItem(key);return;}
  const raw=JSON.stringify({schemaVersion:1,revisions});
  if(utf8Bytes(raw)>pageRevisionHistoryConstants.MAX_HISTORY_BYTES)throw new RangeError("A page revision history exceeds its 4 MB limit.");
  storage.setItem(key,raw);
}

/** Build a validated export of every page and its bounded local revision history. */
export function createPageWorkspaceBackup(storage,workspace,activeDocument,savedAt=new Date().toISOString()) {
  assertStorage(storage);
  if(typeof savedAt!=="string"||Number.isNaN(Date.parse(savedAt)))throw new TypeError("A valid backup timestamp is required.");
  const normalizedWorkspace=normalizeWorkspace(workspace);
  const pageIds=new Set();
  const pages=normalizedWorkspace.slugs.map(slug=>{
    const localDraft=slug===normalizedWorkspace.activeSlug?null:readLocalDraft(storage,pageDraftStorageKey(slug));
    const document=slug===normalizedWorkspace.activeSlug?activeDocument:localDraft?.document;
    if(!document)throw new Error("The local draft for page /"+slug+" is missing; save or restore it before exporting the workspace.");
    const normalizedDocument=normalizeDocument(slug,document);
    if(pageIds.has(normalizedDocument.id))throw new TypeError("Each workspace page must have a unique document identity.");
    pageIds.add(normalizedDocument.id);
    return {slug,savedAt:localDraft?.savedAt??savedAt,document:normalizedDocument,revisions:readPageRevisions(storage,slug)};
  });
  const serialized=JSON.stringify({kind:BACKUP_KIND,schemaVersion:BACKUP_VERSION,savedAt,workspace:normalizedWorkspace,pages},null,2);
  if(utf8Bytes(serialized)>MAX_BACKUP_BYTES)throw new RangeError("The complete workspace backup exceeds the 5 MB export limit.");
  return serialized;
}

/** Validate all documents and revision timelines before changing local storage. */
export function parsePageWorkspaceBackup(serialized) {
  if(typeof serialized!=="string"||utf8Bytes(serialized)>MAX_BACKUP_BYTES)throw new RangeError("Workspace backup files must not exceed 5 MB.");
  let value;try{value=JSON.parse(serialized);}catch{throw new SyntaxError("Workspace backup is not valid JSON.");}
  if(!value||typeof value!=="object"||Array.isArray(value)||value.kind!==BACKUP_KIND||value.schemaVersion!==BACKUP_VERSION||typeof value.savedAt!=="string"||Number.isNaN(Date.parse(value.savedAt))||!Array.isArray(value.pages))throw new TypeError("Unsupported QAMARIYA workspace backup format.");
  const workspace=normalizeWorkspace(value.workspace);
  if(value.pages.length!==workspace.slugs.length)throw new TypeError("The backup must include exactly one draft for every page.");
  const seen=new Set(), pageIds=new Set();
  const pages=value.pages.map(entry=>{
    if(!entry||typeof entry!=="object"||typeof entry.slug!=="string"||typeof entry.savedAt!=="string"||Number.isNaN(Date.parse(entry.savedAt))||seen.has(entry.slug)||!workspace.slugs.includes(entry.slug))throw new TypeError("The backup contains an invalid or duplicate page entry.");
    seen.add(entry.slug);
    const document=normalizeDocument(entry.slug,entry.document);
    if(pageIds.has(document.id))throw new TypeError("Each workspace page must have a unique document identity.");
    pageIds.add(document.id);
    return {slug:entry.slug,savedAt:entry.savedAt,document,revisions:normalizeRevisions(entry.slug,entry.revisions)};
  });
  if(seen.size!==workspace.slugs.length)throw new TypeError("The backup is missing one or more page drafts.");
  return {kind:BACKUP_KIND,schemaVersion:BACKUP_VERSION,savedAt:value.savedAt,workspace,pages};
}

/** Restore pages and revision timelines as one rollback-protected local transaction. */
export function restorePageWorkspaceBackup(storage,input) {
  assertStorage(storage);
  const backup=typeof input==="string"?parsePageWorkspaceBackup(input):parsePageWorkspaceBackup(JSON.stringify(input));
  const previousWorkspace=readPageWorkspace(storage);
  const indexKey=pageWorkspaceConstants.STORAGE_KEY;
  const incomingKeys=backup.pages.flatMap(page=>[pageDraftStorageKey(page.slug),revisionKey(page.slug)]);
  const previousKeys=(previousWorkspace?.slugs??[]).flatMap(slug=>[pageDraftStorageKey(slug),revisionKey(slug)]);
  const touchedKeys=[...new Set([indexKey,...incomingKeys,...previousKeys])];
  const snapshot=new Map(touchedKeys.map(key=>[key,storage.getItem(key)]));
  try {
    for(const page of backup.pages){
      writeLocalDraft(storage,pageDraftStorageKey(page.slug),page.document,page.savedAt);
      writeRevisions(storage,page.slug,page.revisions);
    }
    writePageWorkspace(storage,backup.workspace);
    for(const slug of previousWorkspace?.slugs??[])if(!backup.workspace.slugs.includes(slug)){
      storage.removeItem(pageDraftStorageKey(slug));
      storage.removeItem(revisionKey(slug));
    }
  } catch(error) {
    for(const [key,value] of snapshot)try{if(value===null)storage.removeItem(key);else storage.setItem(key,value);}catch{/* Best-effort rollback; preserve the original error. */}
    throw error;
  }
  return {workspace:backup.workspace,restoredPages:backup.pages.length,restoredRevisionCount:backup.pages.reduce((sum,page)=>sum+page.revisions.length,0)};
}
export const pageWorkspaceBackupConstants=Object.freeze({BACKUP_KIND,BACKUP_VERSION,MAX_BACKUP_BYTES});
