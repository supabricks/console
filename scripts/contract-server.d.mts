// Types of contract-server.mjs, for the page tests.
export interface ContractServer {
  readonly profile: "local" | "governed";
  // For example http://127.0.0.1:50123
  readonly origin: string;
  // The address of the console: the origin's / or /auth/v1/console.
  readonly url: string;
  close(): Promise<void>;
}
export function startContractServer(options: {
  profile: "local" | "governed";
  dist: string;
  port?: number;
}): Promise<ContractServer>;
export const POLICY: {
  local: string;
  localIndex(nonce: string): string;
  governed: string;
  governedRefusal: string;
};
