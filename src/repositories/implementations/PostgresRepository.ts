import type { Knex } from "knex";
import {
	resolveExecutor,
	runInTransaction,
} from "@/database/transactionContext";

export abstract class PostgresRepository {
	constructor(private readonly baseConnection: Knex) {}

	protected get connection(): Knex {
		return resolveExecutor(this.baseConnection);
	}

	protected runInTransaction<T>(work: () => Promise<T>): Promise<T> {
		return runInTransaction(this.baseConnection, work);
	}
}
