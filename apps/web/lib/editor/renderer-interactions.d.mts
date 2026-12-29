export interface EditorSelectionEvent {
  preventDefault(): void;
  stopPropagation(): void;
}
export function interceptEditorSelection(
  event: EditorSelectionEvent,
  nodeId: string,
  onSelect?: ((id: string) => void)
): boolean;
