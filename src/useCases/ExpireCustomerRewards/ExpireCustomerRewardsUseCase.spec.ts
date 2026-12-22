import { describe, expect, it, vi } from "vitest";
import { Tenant } from "@/entities/Tenant";
import type { ICustomerRewardsRepository } from "@/repositories/ICustomerRewardsRepository";
import { ExpireCustomerRewardsUseCase } from "./ExpireCustomerRewardsUseCase";

const TENANT = new Tenant(
	{ name: "Salão Teste", slug: "salao-teste", status: "ACTIVE" },
	"tenant-1",
);

describe("ExpireCustomerRewardsUseCase", () => {
	it("expira os benefícios do negócio e retorna a quantidade", async () => {
		const expireAvailablePastDue = vi.fn().mockResolvedValue(4);
		const sut = new ExpireCustomerRewardsUseCase({
			expireAvailablePastDue,
		} as unknown as ICustomerRewardsRepository);
		const referenceDate = new Date("2026-10-17T03:00:00.000Z");

		const result = await sut.execute(TENANT, referenceDate);

		expect(expireAvailablePastDue).toHaveBeenCalledExactlyOnceWith(
			"tenant-1",
			referenceDate,
		);
		expect(result).toEqual({ expiredCount: 4, executedAt: referenceDate });
	});
});
