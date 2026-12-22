import type { Knex } from "knex";
import { runInTransaction } from "@/database/transactionContext";
import type { ITransactionProvider } from "../ITransactionProvider";

export class KnexTransactionProvider implements ITransactionProvider {
	constructor(private connection: Knex) {}

	runInTransaction<T>(work: () => Promise<T>): Promise<T> {
		return runInTransaction(this.connection, work);
	}
}
