import { Message } from "@/entities/Message";
import type { Tenant } from "@/entities/Tenant";
import type { ILoggerProvider } from "@/providers/ILoggerProvider";
import type { IMessagesRepository } from "@/repositories/IMessagesRepository";
import type { IMessageTemplatesRepository } from "@/repositories/IMessageTemplatesRepository";
import type { IReturnRemindersRepository } from "@/repositories/IReturnRemindersRepository";
import type { BuildMessageTemplateVariableValuesService } from "@/services/BuildMessageTemplateVariableValuesService";
import { fillMessageTemplateVariables } from "@/utils/fillMessageTemplateVariables";
import { getTodayDateOnly } from "@/utils/getTodayDateOnly";
import type { IGenerateReturnRemindersResponseDTO } from "./GenerateReturnRemindersDTO";

export const RETURN_REMINDER_MAX_OVERDUE_DAYS = 30;

export class GenerateReturnRemindersUseCase {
	constructor(
		private messageTemplatesRepository: IMessageTemplatesRepository,
		private returnRemindersRepository: IReturnRemindersRepository,
		private messagesRepository: IMessagesRepository,
		private buildMessageTemplateVariableValuesService: BuildMessageTemplateVariableValuesService,
		private loggerProvider: ILoggerProvider,
	) {}

	async execute(
		tenant: Tenant,
		referenceDate = new Date(),
	): Promise<IGenerateReturnRemindersResponseDTO> {
		const tenantId = tenant.id as string;
		const asOfDate = getTodayDateOnly(referenceDate);
		const activeTemplate =
			await this.messageTemplatesRepository.findActiveAutomaticByType(
				tenantId,
				"RETURN_REMINDER",
			);

		if (!activeTemplate) {
			this.loggerProvider.warn(
				"Lembretes de retorno ignorados: nenhum modelo RETURN_REMINDER ativo",
				{ tenantId, step: "return-reminders", reason: "no-active-template" },
			);

			return {
				generatedCount: 0,
				skippedNoActiveTemplate: true,
				executedAt: referenceDate,
			};
		}

		const candidates =
			await this.returnRemindersRepository.listEligibleForReminders(
				tenantId,
				asOfDate,
				RETURN_REMINDER_MAX_OVERDUE_DAYS,
			);

		let generatedCount = 0;

		for (const candidate of candidates) {
			const { variables, customerRewardId } =
				await this.buildMessageTemplateVariableValuesService.buildForReturnReminder(
					tenant,
					{
						customerId: candidate.customerId,
						customerName: candidate.customerName,
						serviceName: candidate.serviceName,
						appointmentDate: candidate.appointmentDate,
						referenceDate,
					},
				);

			const message = new Message({
				customerId: candidate.customerId,
				templateId: activeTemplate.id as string,
				appointmentItemId: candidate.appointmentItemId,
				customerRewardId,
				type: "RETURN_REMINDER",
				content: fillMessageTemplateVariables(
					activeTemplate.content,
					variables,
				),
				status: "PENDING",
				scheduledFor: asOfDate,
				sentAt: null,
				sentBy: null,
				createdAt: new Date(),
			});

			const inserted =
				await this.messagesRepository.saveIgnoringAppointmentItemConflict(
					tenantId,
					message,
				);

			if (inserted) {
				generatedCount += 1;
			}
		}

		return {
			generatedCount,
			skippedNoActiveTemplate: false,
			executedAt: referenceDate,
		};
	}
}
