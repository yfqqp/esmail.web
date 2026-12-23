export function interceptEditorSelection(event, nodeId, onSelect) {
  if (typeof onSelect !== "function") return false;
  event.preventDefault();
  event.stopPropagation();
  onSelect(nodeId);
  return true;
}
