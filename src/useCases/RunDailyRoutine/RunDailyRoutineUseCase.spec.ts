import { beforeEach, describe, expect, it, vi } from "vitest";
import { Tenant } from "@/entities/Tenant";
import type { ITenantsRepository } from "@/repositories/ITenantsRepository";
import type { ExpireCustomerRewardsUseCase } from "../ExpireCustomerRewards/ExpireCustomerRewardsUseCase";
import type { GenerateBirthdaysUseCase } from "../GenerateBirthdays/GenerateBirthdaysUseCase";
import type { GenerateReturnRemindersUseCase } from "../GenerateReturnReminders/GenerateReturnRemindersUseCase";
import { RunDailyRoutineUseCase } from "./RunDailyRoutineUseCase";

describe("RunDailyRoutineUseCase", () => {
	const salao = new Tenant(
		{ name: "Salão", slug: "salao", status: "ACTIVE" },
		"tenant-a",
	);
	const barbearia = new Tenant(
		{ name: "Barbearia", slug: "barbearia", status: "TRIAL" },
		"tenant-b",
	);
	const executedAt = new Date("2026-01-15T06:00:00.000Z");
	const returnRemindersResult = {
		generatedCount: 2,
		skippedNoActiveTemplate: false,
		executedAt,
	};
	const listWithAccess = vi.fn();
	const expireCustomerRewards = vi.fn();
	const generateReturnReminders = vi.fn();
	const generateBirthdays = vi.fn();
	const loggerProvider = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
	let sut: RunDailyRoutineUseCase;

	beforeEach(() => {
		vi.resetAllMocks();
		listWithAccess.mockResolvedValue([salao, barbearia]);
		expireCustomerRewards.mockResolvedValue({ expiredCount: 1, executedAt });
		generateReturnReminders.mockResolvedValue(returnRemindersResult);
		generateBirthdays.mockResolvedValue({
			generatedCount: 3,
			grantedCount: 4,
			skippedNoActiveTemplate: false,
			skippedNoActiveRule: false,
			executedAt,
		});

		sut = new RunDailyRoutineUseCase(
			{ listWithAccess } as unknown as ITenantsRepository,
			{
				execute: expireCustomerRewards,
			} as unknown as ExpireCustomerRewardsUseCase,
			{
				execute: generateReturnReminders,
			} as unknown as GenerateReturnRemindersUseCase,
			{ execute: generateBirthdays } as unknown as GenerateBirthdaysUseCase,
			loggerProvider,
		);
	});

	it("roda as três etapas para cada negócio com acesso", async () => {
		const result = await sut.execute();

		for (const step of [
			expireCustomerRewards,
			generateReturnReminders,
			generateBirthdays,
		]) {
			expect(step.mock.calls).toEqual([[salao], [barbearia]]);
		}

		expect(result.tenants.map((item) => item.tenantId)).toEqual([
			"tenant-a",
			"tenant-b",
		]);
		expect(result.failedTenantIds).toEqual([]);
	});

	it("registra no log o resultado de cada etapa", async () => {
		listWithAccess.mockResolvedValue([salao]);

		await sut.execute();

		const common = {
			tenantId: "tenant-a",
			executedAt: "2026-01-15T06:00:00.000Z",
		};
		expect(loggerProvider.info.mock.calls).toEqual([
			[
				"Beneficios expirados na rotina diaria",
				{ ...common, step: "expire-customer-rewards", expiredCount: 1 },
			],
			[
				"Lembretes de retorno gerados na rotina diaria",
				{ ...common, step: "return-reminders", generatedCount: 2 },
			],
			[
				"Aniversarios processados na rotina diaria",
				{ ...common, step: "birthdays", generatedCount: 3, grantedCount: 4 },
			],
		]);
	});

	it("uma falha não impede os outros negócios, mas a execução termina com erro", async () => {
		const failure = new Error("falha no salão");
		generateReturnReminders.mockImplementation(async (tenant: Tenant) => {
			if (tenant.id === "tenant-a") {
				throw failure;
			}

			return returnRemindersResult;
		});

		await expect(sut.execute()).rejects.toThrow(
			"Rotina diária falhou em 1 de 2 negócios",
		);

		expect(generateBirthdays).toHaveBeenCalledExactlyOnceWith(barbearia);
		expect(loggerProvider.error).toHaveBeenCalledExactlyOnceWith(
			"Falha na rotina diaria do negocio",
			{ err: failure, tenantId: "tenant-a" },
		);
	});

	it("não faz nada quando nenhum negócio tem acesso", async () => {
		listWithAccess.mockResolvedValue([]);

		const result = await sut.execute();

		expect(expireCustomerRewards).not.toHaveBeenCalled();
		expect(result).toEqual({ tenants: [], failedTenantIds: [] });
	});
});
