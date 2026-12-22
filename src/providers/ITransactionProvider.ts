export interface ITransactionProvider {
	runInTransaction<T>(work: () => Promise<T>): Promise<T>;
}
