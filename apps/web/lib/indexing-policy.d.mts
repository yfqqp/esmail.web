export interface IndexingPolicyOptions {
  nodeEnv?: string;
  vercelEnv?: string;
  override?: string;
}

export function isIndexingAllowed(options?: IndexingPolicyOptions): boolean;
