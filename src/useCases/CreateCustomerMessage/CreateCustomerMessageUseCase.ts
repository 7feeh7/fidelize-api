import { Message } from "@/entities/Message";
import { ValidationError } from "@/errors/ValidationError";
import type { ICustomersRepository } from "@/repositories/ICustomersRepository";
import type { IMessagesRepository } from "@/repositories/IMessagesRepository";
import type { IMessageTemplatesRepository } from "@/repositories/IMessageTemplatesRepository";
import type { FillMessageTemplateService } from "@/services/FillMessageTemplateService";
import { getTodayDateOnly } from "@/utils/getTodayDateOnly";
import { mapMessageToDTO } from "@/utils/mapMessageToDTO";
import type {
	ICreateCustomerMessageRequestDTO,
	ICreateCustomerMessageResponseDTO,
} from "./CreateCustomerMessageDTO";

export class CreateCustomerMessageUseCase {
	constructor(
		private customersRepository: ICustomersRepository,
		private messageTemplatesRepository: IMessageTemplatesRepository,
		private messagesRepository: IMessagesRepository,
		private fillMessageTemplateService: FillMessageTemplateService,
	) {}

	async execute(
		tenantId: string,
		data: ICreateCustomerMessageRequestDTO,
	): Promise<ICreateCustomerMessageResponseDTO> {
		const customerId = data.customerId?.trim();

		if (!customerId) {
			throw new ValidationError("Informe o cliente");
		}

		const customer = await this.customersRepository.findActiveById(
			tenantId,
			customerId,
		);

		if (!customer) {
			throw new ValidationError("Cliente não encontrado");
		}

		const templateId = data.templateId?.trim();
		let content = data.content?.trim();
		let resolvedTemplateId: string | null = null;

		if (templateId) {
			const template = await this.messageTemplatesRepository.findById(
				tenantId,
				templateId,
			);

			if (!template) {
				throw new ValidationError("Modelo de mensagem não encontrado");
			}

			content = await this.fillMessageTemplateService.execute(
				tenantId,
				template.content,
				customerId,
			);
			resolvedTemplateId = templateId;
		}

		if (!content) {
			throw new ValidationError("Informe o texto ou selecione um modelo");
		}

		const scheduledFor = data.scheduledFor?.trim() || getTodayDateOnly();

		const message = new Message({
			customerId,
			templateId: resolvedTemplateId,
			appointmentItemId: null,
			customerRewardId: null,
			type: "CUSTOM",
			content,
			status: "PENDING",
			scheduledFor,
			sentAt: null,
			sentBy: null,
			createdAt: new Date(),
		});

		await this.messagesRepository.save(tenantId, message);

		const listItem = await this.messagesRepository.findListItemById(
			tenantId,
			message.id as string,
		);

		if (!listItem) {
			throw new ValidationError("Não foi possível carregar a mensagem criada");
		}

		return {
			message: mapMessageToDTO(listItem),
		};
	}
}
