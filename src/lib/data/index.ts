import type { DataSource } from "./data-source";
import { localStorageSource } from "./local-storage-source";

export type { DataSource } from "./data-source";

/**
 * The active data source. Phase 2: replace with an API-backed source
 * (e.g. `apiSource` that calls /api/* routes) and nothing else changes.
 */
export const dataSource: DataSource = localStorageSource;
