import { beforeEach, describe, expect, it, vi } from "vitest";
import { MessageTemplate } from "@/entities/MessageTemplate";
import { Tenant } from "@/entities/Tenant";
import type { IAppointmentsRepository } from "@/repositories/IAppointmentsRepository";
import type { ICustomerRewardsRepository } from "@/repositories/ICustomerRewardsRepository";
import type { ICustomersRepository } from "@/repositories/ICustomersRepository";
import type { IMessagesRepository } from "@/repositories/IMessagesRepository";
import type { IMessageTemplatesRepository } from "@/repositories/IMessageTemplatesRepository";
import type { IReturnRemindersRepository } from "@/repositories/IReturnRemindersRepository";
import type { ITenantsRepository } from "@/repositories/ITenantsRepository";
import { BuildMessageTemplateVariableValuesService } from "@/services/BuildMessageTemplateVariableValuesService";
import {
	GenerateReturnRemindersUseCase,
	RETURN_REMINDER_MAX_OVERDUE_DAYS,
} from "./GenerateReturnRemindersUseCase";

const TENANT = new Tenant(
	{ name: "Salão Teste", slug: "salao-teste", status: "ACTIVE" },
	"tenant-1",
);
const TEMPLATE = new MessageTemplate(
	{
		name: "Retorno",
		type: "RETURN_REMINDER",
		content: "Oi {nome}, aqui é o {negocio}!",
		active: true,
	},
	"template-1",
);
const CANDIDATE = {
	appointmentItemId: "item-1",
	customerId: "customer-1",
	customerName: "Maria Silva",
	serviceName: "Corte",
	appointmentDate: "2026-09-01",
	returnDueDate: "2026-10-01",
};

describe("GenerateReturnRemindersUseCase", () => {
	const referenceDate = new Date("2026-10-17T03:00:00.000Z");
	const findActiveAutomaticByType = vi.fn();
	const listEligibleForReminders = vi.fn();
	const saveIgnoringAppointmentItemConflict = vi.fn();
	const loggerProvider = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
	let sut: GenerateReturnRemindersUseCase;

	beforeEach(() => {
		vi.resetAllMocks();
		findActiveAutomaticByType.mockResolvedValue(TEMPLATE);
		listEligibleForReminders.mockResolvedValue([CANDIDATE]);
		saveIgnoringAppointmentItemConflict.mockResolvedValue(true);

		sut = new GenerateReturnRemindersUseCase(
			{ findActiveAutomaticByType } as unknown as IMessageTemplatesRepository,
			{ listEligibleForReminders } as unknown as IReturnRemindersRepository,
			{
				saveIgnoringAppointmentItemConflict,
			} as unknown as IMessagesRepository,
			new BuildMessageTemplateVariableValuesService(
				{} as ICustomersRepository,
				{} as IAppointmentsRepository,
				{
					findSoonestExpiringAvailable: vi.fn().mockResolvedValue(null),
				} as unknown as ICustomerRewardsRepository,
				{} as ITenantsRepository,
			),
			loggerProvider,
		);
	});

	it("não gera lembretes e avisa no log quando não há modelo ativo", async () => {
		findActiveAutomaticByType.mockResolvedValue(null);

		const result = await sut.execute(TENANT, referenceDate);

		expect(result).toEqual({
			generatedCount: 0,
			skippedNoActiveTemplate: true,
			executedAt: referenceDate,
		});
		expect(listEligibleForReminders).not.toHaveBeenCalled();
		expect(saveIgnoringAppointmentItemConflict).not.toHaveBeenCalled();
		expect(loggerProvider.warn).toHaveBeenCalledExactlyOnceWith(
			"Lembretes de retorno ignorados: nenhum modelo RETURN_REMINDER ativo",
			{
				tenantId: "tenant-1",
				step: "return-reminders",
				reason: "no-active-template",
			},
		);
	});

	it("usa o limite de 30 dias de atraso na seleção", async () => {
		await sut.execute(TENANT, referenceDate);

		expect(RETURN_REMINDER_MAX_OVERDUE_DAYS).toBe(30);
		expect(listEligibleForReminders).toHaveBeenCalledExactlyOnceWith(
			"tenant-1",
			"2026-10-17",
			RETURN_REMINDER_MAX_OVERDUE_DAYS,
		);
	});

	it("gera a mensagem com o modelo e o nome do próprio negócio", async () => {
		const result = await sut.execute(TENANT, referenceDate);

		expect(result.generatedCount).toBe(1);
		expect(findActiveAutomaticByType).toHaveBeenCalledExactlyOnceWith(
			"tenant-1",
			"RETURN_REMINDER",
		);
		expect(saveIgnoringAppointmentItemConflict).toHaveBeenCalledExactlyOnceWith(
			"tenant-1",
			expect.objectContaining({
				customerId: "customer-1",
				templateId: "template-1",
				appointmentItemId: "item-1",
				type: "RETURN_REMINDER",
				content: "Oi Maria, aqui é o Salão Teste!",
				status: "PENDING",
				scheduledFor: "2026-10-17",
			}),
		);
		expect(loggerProvider.warn).not.toHaveBeenCalled();
	});

	it("não conta lembrete que já existia para o mesmo item", async () => {
		listEligibleForReminders.mockResolvedValue([
			CANDIDATE,
			{ ...CANDIDATE, appointmentItemId: "item-2" },
		]);
		saveIgnoringAppointmentItemConflict.mockResolvedValueOnce(false);

		const result = await sut.execute(TENANT, referenceDate);

		expect(saveIgnoringAppointmentItemConflict).toHaveBeenCalledTimes(2);
		expect(result.generatedCount).toBe(1);
	});
});
