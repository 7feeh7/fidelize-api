import { CustomerReward } from "@/entities/CustomerReward";
import { Message } from "@/entities/Message";
import type { MessageTemplate } from "@/entities/MessageTemplate";
import type { Tenant } from "@/entities/Tenant";
import type { ILoggerProvider } from "@/providers/ILoggerProvider";
import type {
	BirthdayCustomerRecord,
	IBirthdaysRepository,
} from "@/repositories/IBirthdaysRepository";
import type { ICustomerRewardsRepository } from "@/repositories/ICustomerRewardsRepository";
import type {
	ILoyaltyRulesRepository,
	LoyaltyRuleRecord,
} from "@/repositories/ILoyaltyRulesRepository";
import type { IMessagesRepository } from "@/repositories/IMessagesRepository";
import type { IMessageTemplatesRepository } from "@/repositories/IMessageTemplatesRepository";
import type { BuildMessageTemplateVariableValuesService } from "@/services/BuildMessageTemplateVariableValuesService";
import {
	getCalendarYearFromDateOnly,
	getEndOfMonthExpiresAt,
} from "@/utils/birthday";
import { fillMessageTemplateVariables } from "@/utils/fillMessageTemplateVariables";
import { getTodayDateOnly } from "@/utils/getTodayDateOnly";
import { isPostgresUniqueViolation } from "@/utils/isPostgresUniqueViolation";
import type { IGenerateBirthdaysResponseDTO } from "./GenerateBirthdaysDTO";

export class GenerateBirthdaysUseCase {
	constructor(
		private messageTemplatesRepository: IMessageTemplatesRepository,
		private loyaltyRulesRepository: ILoyaltyRulesRepository,
		private birthdaysRepository: IBirthdaysRepository,
		private customerRewardsRepository: ICustomerRewardsRepository,
		private messagesRepository: IMessagesRepository,
		private buildMessageTemplateVariableValuesService: BuildMessageTemplateVariableValuesService,
		private loggerProvider: ILoggerProvider,
	) {}

	async execute(
		tenant: Tenant,
		referenceDate = new Date(),
	): Promise<IGenerateBirthdaysResponseDTO> {
		const tenantId = tenant.id as string;
		const activeTemplate =
			await this.messageTemplatesRepository.findActiveAutomaticByType(
				tenantId,
				"BIRTHDAY",
			);
		const birthdayRules =
			await this.loyaltyRulesRepository.listActiveByTriggerType(
				tenantId,
				"BIRTHDAY",
			);

		const skippedNoActiveTemplate = !activeTemplate;
		const skippedNoActiveRule = birthdayRules.length === 0;

		this.warnSkipped(tenantId, skippedNoActiveTemplate, skippedNoActiveRule);

		const candidates =
			skippedNoActiveTemplate && skippedNoActiveRule
				? []
				: await this.birthdaysRepository.listCandidatesForDate(
						tenantId,
						getTodayDateOnly(referenceDate),
					);

		let generatedCount = 0;
		let grantedCount = 0;

		for (const candidate of candidates) {
			const grantedRewardIds = await this.grantRewards(
				tenantId,
				candidate.customerId,
				birthdayRules,
				referenceDate,
			);
			grantedCount += grantedRewardIds.length;

			if (!activeTemplate) {
				continue;
			}

			const generated = await this.generateMessage(
				tenant,
				candidate,
				activeTemplate,
				grantedRewardIds.at(-1) ?? null,
				referenceDate,
			);

			if (generated) {
				generatedCount += 1;
			}
		}

		return {
			generatedCount,
			grantedCount,
			skippedNoActiveTemplate,
			skippedNoActiveRule,
			executedAt: referenceDate,
		};
	}

	private warnSkipped(
		tenantId: string,
		skippedNoActiveTemplate: boolean,
		skippedNoActiveRule: boolean,
	): void {
		if (skippedNoActiveTemplate) {
			this.loggerProvider.warn(
				"Aniversarios: nenhum modelo BIRTHDAY ativo - mensagens nao serao geradas",
				{ tenantId, step: "birthdays", reason: "no-active-birthday-template" },
			);
		}

		if (skippedNoActiveRule) {
			this.loggerProvider.warn(
				"Aniversarios: nenhuma regra BIRTHDAY ativa - beneficios nao serao concedidos",
				{ tenantId, step: "birthdays", reason: "no-active-birthday-rule" },
			);
		}
	}

	private async grantRewards(
		tenantId: string,
		customerId: string,
		birthdayRules: LoyaltyRuleRecord[],
		referenceDate: Date,
	): Promise<string[]> {
		const asOfDate = getTodayDateOnly(referenceDate);
		const grantYear = getCalendarYearFromDateOnly(asOfDate);
		const grantedRewardIds: string[] = [];

		for (const { rule } of birthdayRules) {
			const loyaltyRuleId = rule.id as string;
			const alreadyGranted =
				await this.customerRewardsRepository.existsBirthdayGrantForYear(
					tenantId,
					customerId,
					loyaltyRuleId,
					grantYear,
				);

			if (alreadyGranted) {
				continue;
			}

			const reward = new CustomerReward({
				customerId,
				loyaltyRuleId,
				referralId: null,
				appointmentId: null,
				grantYear,
				status: "AVAILABLE",
				grantedAt: referenceDate,
				expiresAt: getEndOfMonthExpiresAt(asOfDate),
				usedAt: null,
			});

			if (await this.saveIgnoringDuplicate(tenantId, reward)) {
				grantedRewardIds.push(reward.id as string);
			}
		}

		return grantedRewardIds;
	}

	private async saveIgnoringDuplicate(
		tenantId: string,
		reward: CustomerReward,
	): Promise<boolean> {
		try {
			await this.customerRewardsRepository.save(tenantId, reward);
			return true;
		} catch (error) {
			if (!isPostgresUniqueViolation(error)) {
				throw error;
			}

			return false;
		}
	}

	private async generateMessage(
		tenant: Tenant,
		candidate: BirthdayCustomerRecord,
		template: MessageTemplate,
		grantedRewardId: string | null,
		referenceDate: Date,
	): Promise<boolean> {
		const tenantId = tenant.id as string;
		const asOfDate = getTodayDateOnly(referenceDate);
		const alreadyMessaged =
			await this.messagesRepository.existsBirthdayMessageForYear(
				tenantId,
				candidate.customerId,
				getCalendarYearFromDateOnly(asOfDate),
			);

		if (alreadyMessaged) {
			return false;
		}

		const { variables, customerRewardId } =
			await this.buildMessageTemplateVariableValuesService.buildForBirthday(
				tenant,
				{
					customerId: candidate.customerId,
					customerName: candidate.customerName,
					customerRewardId: grantedRewardId,
					referenceDate,
				},
			);

		const message = new Message({
			customerId: candidate.customerId,
			templateId: template.id as string,
			appointmentItemId: null,
			customerRewardId,
			type: "BIRTHDAY",
			content: fillMessageTemplateVariables(template.content, variables),
			status: "PENDING",
			scheduledFor: asOfDate,
			sentAt: null,
			sentBy: null,
			createdAt: new Date(),
		});

		await this.messagesRepository.save(tenantId, message);
		return true;
	}
}
