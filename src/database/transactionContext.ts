import { AsyncLocalStorage } from "node:async_hooks";
import type { Knex } from "knex";

const activeTransaction = new AsyncLocalStorage<Knex.Transaction>();

export function resolveExecutor(connection: Knex): Knex {
	return activeTransaction.getStore() ?? connection;
}

export async function runInTransaction<T>(
	connection: Knex,
	work: () => Promise<T>,
): Promise<T> {
	if (activeTransaction.getStore()) {
		return work();
	}

	return connection.transaction((trx) => activeTransaction.run(trx, work));
}
