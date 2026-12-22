import { vi } from "vitest";
import type { ITransactionProvider } from "@/providers/ITransactionProvider";

export interface FakeTransactionProvider extends ITransactionProvider {
	isActive(): boolean;
}

export function createFakeTransactionProvider(): FakeTransactionProvider {
	let active = false;

	const provider: FakeTransactionProvider = {
		isActive: () => active,
		runInTransaction: async (work) => {
			active = true;

			try {
				return await work();
			} finally {
				active = false;
			}
		},
	};
	vi.spyOn(provider, "runInTransaction");

	return provider;
}
