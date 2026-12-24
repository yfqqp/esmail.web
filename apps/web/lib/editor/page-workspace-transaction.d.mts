export interface WorkspaceTransactionStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
/** Executes synchronous workspace writes and restores captured storage keys if the operation fails. */
export function createPageWorkspaceTransaction<T>(storage: WorkspaceTransactionStorage, slugs: string[], operation: () => T): T;
