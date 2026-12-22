import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoyaltyRule } from "@/entities/LoyaltyRule";
import { MessageTemplate } from "@/entities/MessageTemplate";
import { Tenant } from "@/entities/Tenant";
import type { IAppointmentsRepository } from "@/repositories/IAppointmentsRepository";
import type { IBirthdaysRepository } from "@/repositories/IBirthdaysRepository";
import type { ICustomerRewardsRepository } from "@/repositories/ICustomerRewardsRepository";
import type { ICustomersRepository } from "@/repositories/ICustomersRepository";
import type { ILoyaltyRulesRepository } from "@/repositories/ILoyaltyRulesRepository";
import type { IMessagesRepository } from "@/repositories/IMessagesRepository";
import type { IMessageTemplatesRepository } from "@/repositories/IMessageTemplatesRepository";
import type { ITenantsRepository } from "@/repositories/ITenantsRepository";
import { BuildMessageTemplateVariableValuesService } from "@/services/BuildMessageTemplateVariableValuesService";
import { GenerateBirthdaysUseCase } from "./GenerateBirthdaysUseCase";

const TENANT = new Tenant(
	{ name: "Salão Teste", slug: "salao-teste", status: "ACTIVE" },
	"tenant-1",
);
const TEMPLATE = new MessageTemplate(
	{
		name: "Aniversário",
		type: "BIRTHDAY",
		content: "Parabéns, {nome}! {negocio}",
		active: true,
	},
	"template-1",
);

function buildRuleRecord(id: string) {
	const rule = new LoyaltyRule(
		{
			name: "Aniversário",
			description: null,
			triggerType: "BIRTHDAY",
			visitCount: null,
			rewardType: "PERCENT_DISCOUNT",
			rewardValue: 10,
			freeServiceId: null,
			validDays: null,
			active: true,
		},
		id,
	);

	return { rule, freeServiceName: null };
}

describe("GenerateBirthdaysUseCase", () => {
	const referenceDate = new Date("2026-10-17T03:00:00.000Z");
	const findActiveAutomaticByType = vi.fn();
	const listActiveByTriggerType = vi.fn();
	const listCandidatesForDate = vi.fn();
	const saveReward = vi.fn();
	const existsBirthdayGrantForYear = vi.fn();
	const saveMessage = vi.fn();
	const existsBirthdayMessageForYear = vi.fn();
	const loggerProvider = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
	let sut: GenerateBirthdaysUseCase;

	beforeEach(() => {
		vi.resetAllMocks();
		findActiveAutomaticByType.mockResolvedValue(TEMPLATE);
		listActiveByTriggerType.mockResolvedValue([buildRuleRecord("rule-1")]);
		listCandidatesForDate.mockResolvedValue([
			{
				customerId: "customer-1",
				customerName: "Maria Silva",
				customerPhone: "11999999999",
				dateOfBirth: "1990-10-17",
			},
		]);
		existsBirthdayGrantForYear.mockResolvedValue(false);
		existsBirthdayMessageForYear.mockResolvedValue(false);

		const customerRewardsRepository = {
			save: saveReward,
			existsBirthdayGrantForYear,
			findDetailById: vi.fn().mockResolvedValue(null),
			findSoonestExpiringAvailable: vi.fn().mockResolvedValue(null),
		} as unknown as ICustomerRewardsRepository;

		sut = new GenerateBirthdaysUseCase(
			{ findActiveAutomaticByType } as unknown as IMessageTemplatesRepository,
			{ listActiveByTriggerType } as unknown as ILoyaltyRulesRepository,
			{ listCandidatesForDate } as unknown as IBirthdaysRepository,
			customerRewardsRepository,
			{
				save: saveMessage,
				existsBirthdayMessageForYear,
			} as unknown as IMessagesRepository,
			new BuildMessageTemplateVariableValuesService(
				{} as ICustomersRepository,
				{} as IAppointmentsRepository,
				customerRewardsRepository,
				{} as ITenantsRepository,
			),
			loggerProvider,
		);
	});

	it("não processa aniversários quando não há modelo nem regra ativos", async () => {
		findActiveAutomaticByType.mockResolvedValue(null);
		listActiveByTriggerType.mockResolvedValue([]);

		const result = await sut.execute(TENANT, referenceDate);

		expect(result).toEqual({
			generatedCount: 0,
			grantedCount: 0,
			skippedNoActiveTemplate: true,
			skippedNoActiveRule: true,
			executedAt: referenceDate,
		});
		expect(listCandidatesForDate).not.toHaveBeenCalled();
		expect(saveMessage).not.toHaveBeenCalled();
		expect(saveReward).not.toHaveBeenCalled();
		expect(loggerProvider.warn.mock.calls).toEqual([
			[
				"Aniversarios: nenhum modelo BIRTHDAY ativo - mensagens nao serao geradas",
				{
					tenantId: "tenant-1",
					step: "birthdays",
					reason: "no-active-birthday-template",
				},
			],
			[
				"Aniversarios: nenhuma regra BIRTHDAY ativa - beneficios nao serao concedidos",
				{
					tenantId: "tenant-1",
					step: "birthdays",
					reason: "no-active-birthday-rule",
				},
			],
		]);
	});

	it("concede o benefício até o fim do mês e o vincula à mensagem", async () => {
		const result = await sut.execute(TENANT, referenceDate);

		expect(result).toMatchObject({ generatedCount: 1, grantedCount: 1 });
		expect(listCandidatesForDate).toHaveBeenCalledExactlyOnceWith(
			"tenant-1",
			"2026-10-17",
		);
		expect(saveReward).toHaveBeenCalledExactlyOnceWith(
			"tenant-1",
			expect.objectContaining({
				customerId: "customer-1",
				loyaltyRuleId: "rule-1",
				grantYear: 2026,
				status: "AVAILABLE",
				grantedAt: referenceDate,
				expiresAt: new Date("2026-10-31T23:59:59.999Z"),
			}),
		);
		expect(saveMessage).toHaveBeenCalledExactlyOnceWith(
			"tenant-1",
			expect.objectContaining({
				customerId: "customer-1",
				templateId: "template-1",
				customerRewardId: saveReward.mock.calls[0][1].id,
				type: "BIRTHDAY",
				content: "Parabéns, Maria! Salão Teste",
				status: "PENDING",
				scheduledFor: "2026-10-17",
			}),
		);
		expect(loggerProvider.warn).not.toHaveBeenCalled();
	});

	it("vincula à mensagem o último benefício quando há várias regras", async () => {
		listActiveByTriggerType.mockResolvedValue([
			buildRuleRecord("rule-1"),
			buildRuleRecord("rule-2"),
		]);

		const result = await sut.execute(TENANT, referenceDate);

		expect(result).toMatchObject({ generatedCount: 1, grantedCount: 2 });
		expect(saveMessage.mock.calls[0][1].customerRewardId).toBe(
			saveReward.mock.calls[1][1].id,
		);
	});

	it("concede o benefício sem gerar mensagem quando não há modelo", async () => {
		findActiveAutomaticByType.mockResolvedValue(null);

		const result = await sut.execute(TENANT, referenceDate);

		expect(result).toMatchObject({
			generatedCount: 0,
			grantedCount: 1,
			skippedNoActiveTemplate: true,
			skippedNoActiveRule: false,
		});
		expect(saveMessage).not.toHaveBeenCalled();
	});

	it("gera a mensagem sem conceder benefício quando não há regra", async () => {
		listActiveByTriggerType.mockResolvedValue([]);

		const result = await sut.execute(TENANT, referenceDate);

		expect(result).toMatchObject({
			generatedCount: 1,
			grantedCount: 0,
			skippedNoActiveTemplate: false,
			skippedNoActiveRule: true,
		});
		expect(saveReward).not.toHaveBeenCalled();
		expect(saveMessage.mock.calls[0][1].customerRewardId).toBeNull();
	});

	it("não repete benefício nem mensagem no mesmo ano", async () => {
		existsBirthdayGrantForYear.mockResolvedValue(true);
		existsBirthdayMessageForYear.mockResolvedValue(true);

		const result = await sut.execute(TENANT, referenceDate);

		expect(result).toMatchObject({ generatedCount: 0, grantedCount: 0 });
		expect(existsBirthdayGrantForYear).toHaveBeenCalledExactlyOnceWith(
			"tenant-1",
			"customer-1",
			"rule-1",
			2026,
		);
		expect(existsBirthdayMessageForYear).toHaveBeenCalledExactlyOnceWith(
			"tenant-1",
			"customer-1",
			2026,
		);
		expect(saveReward).not.toHaveBeenCalled();
		expect(saveMessage).not.toHaveBeenCalled();
	});

	it("segue para a mensagem quando o benefício foi concedido em paralelo", async () => {
		saveReward.mockRejectedValue(
			Object.assign(new Error("duplicado"), { code: "23505" }),
		);

		const result = await sut.execute(TENANT, referenceDate);

		expect(result).toMatchObject({ generatedCount: 1, grantedCount: 0 });
		expect(saveMessage.mock.calls[0][1].customerRewardId).toBeNull();
	});

	it("propaga outras falhas ao salvar o benefício", async () => {
		saveReward.mockRejectedValue(new Error("banco indisponível"));

		await expect(sut.execute(TENANT, referenceDate)).rejects.toThrow(
			"banco indisponível",
		);
		expect(saveMessage).not.toHaveBeenCalled();
	});
});
