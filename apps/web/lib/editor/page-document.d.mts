export type EditorNodeType = "section" | "container" | "grid" | "stack" | "heading" | "paragraph" | "image" | "button" | "spacer" | "divider";
export type EditorBreakpoint = "base" | "tablet" | "mobile";
export interface EditorNode {
  id: string;
  type: EditorNodeType;
  props: Record<string, string | number | boolean>;
  content?: Partial<Record<"ar" | "en" | "ru", string>>;
  styles?: Partial<Record<EditorBreakpoint, Record<string, string>>>;
  children?: EditorNode[];
}
export interface VisualPageDocument {
  id: string;
  slug: string;
  status: "draft" | "review" | "published";
  version: number;
  nodes: EditorNode[];
  updatedAt?: string;
  updatedBy?: string;
}
export type EditorOperation =
  | { type: "add"; node: EditorNode; parentId?: string; index?: number }
  | { type: "remove"; nodeId: string }
  | { type: "move"; nodeId: string; parentId?: string; index?: number }
  | { type: "set-props"; nodeId: string; props: Record<string, string | number | boolean> }
  | { type: "set-content"; nodeId: string; locale: "ar" | "en" | "ru"; value: string }
  | { type: "set-styles"; nodeId: string; breakpoint: EditorBreakpoint; styles: Record<string, string> };
export interface EditorValidationIssue { path: string; code: string; message: string; }
export function getLocalizedNodeText(node: Pick<EditorNode, "type" | "content" | "props">, locale: "ar" | "en" | "ru"): string;
export function validatePageDocument(document: unknown): EditorValidationIssue[];
export function serializePageDocument(document: VisualPageDocument): string;
export function parsePageDocument(serialized: string): VisualPageDocument;
export function applyEditorOperation(document: VisualPageDocument, operation: EditorOperation, actor: string): VisualPageDocument;
export function applyEditorOperations(document: VisualPageDocument, operations: EditorOperation[], actor: string): VisualPageDocument;
export interface EditorHistory {
  past: VisualPageDocument[];
  present: VisualPageDocument;
  future: VisualPageDocument[];
  limit: number;
}
export function createEditorHistory(document: VisualPageDocument, limit?: number): EditorHistory;
export function commitEditorHistory(history: EditorHistory, operation: EditorOperation, actor: string): EditorHistory;
export function commitEditorOperationsHistory(history: EditorHistory, operations: EditorOperation[], actor: string): EditorHistory;
export function undoEditorHistory(history: EditorHistory, actor: string): EditorHistory;
export function redoEditorHistory(history: EditorHistory, actor: string): EditorHistory;
export const visualEditorConstants: { readonly NODE_TYPES: readonly EditorNodeType[]; readonly BREAKPOINTS: readonly EditorBreakpoint[]; readonly MAX_NODES: number; readonly MAX_DEPTH: number };
