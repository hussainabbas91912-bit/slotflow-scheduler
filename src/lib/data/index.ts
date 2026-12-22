import type { DataSource } from "./data-source";
import { apiSource } from "./api-source";

export type { DataSource } from "./data-source";
export { ApiClientError } from "./api-source";

/** The active data source: the /api routes backed by PostgreSQL. */
export const dataSource: DataSource = apiSource;
