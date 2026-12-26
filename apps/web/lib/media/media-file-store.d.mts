export function saveMediaFiles(entries: Array<{ id: string; file: Blob }>): Promise<void>;
export function loadMediaFiles(ids: string[]): Promise<Map<string, Blob>>;
export function removeMediaFiles(ids: string[]): Promise<void>;
export function clearMediaFiles(): Promise<void>;
