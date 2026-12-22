import { ValidationError } from "@/errors/ValidationError";
import type { IMessagesRepository } from "@/repositories/IMessagesRepository";
import { buildWhatsAppLink } from "@/utils/buildWhatsAppLink";
import type { IGetMessageWhatsAppLinkResponseDTO } from "./GetMessageWhatsAppLinkDTO";

export class GetMessageWhatsAppLinkUseCase {
	constructor(private messagesRepository: IMessagesRepository) {}

	async execute(
		tenantId: string,
		id: string,
	): Promise<IGetMessageWhatsAppLinkResponseDTO> {
		const messageId = id?.trim();

		if (!messageId) {
			throw new ValidationError("Informe a mensagem");
		}

		const listItem = await this.messagesRepository.findListItemById(
			tenantId,
			messageId,
		);

		if (!listItem) {
			throw new ValidationError("Mensagem não encontrada");
		}

		if (listItem.message.status !== "PENDING") {
			throw new ValidationError(
				"Somente mensagens pendentes possuem link de envio",
			);
		}

		const whatsappUrl = buildWhatsAppLink(
			listItem.customerPhone,
			listItem.message.content,
		);

		if (!whatsappUrl) {
			throw new ValidationError("Telefone do cliente inválido para WhatsApp");
		}

		return { whatsappUrl };
	}
}
