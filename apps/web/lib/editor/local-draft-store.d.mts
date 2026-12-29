import type { VisualPageDocument } from "./page-document.mjs";

export interface LocalDraftStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export interface LocalDraftReadResult {
  document: VisualPageDocument;
  savedAt: string;
}
export interface LocalDraftWriteResult {
  savedAt: string;
  bytes: number;
}
export function createLocalDraftEnvelope(document: VisualPageDocument, savedAt?: string): string;
export function readLocalDraft(storage: LocalDraftStorage, key: string): LocalDraftReadResult | null;
export function writeLocalDraft(storage: LocalDraftStorage, key: string, document: VisualPageDocument, savedAt?: string): LocalDraftWriteResult;
export const localDraftConstants: Readonly<{ MAX_DRAFT_BYTES: number; ENVELOPE_VERSION: number }>;
