import { ValidationError } from "@/errors/ValidationError";
import type { IMessagesRepository } from "@/repositories/IMessagesRepository";

export class CancelMessageUseCase {
	constructor(private messagesRepository: IMessagesRepository) {}

	async execute(tenantId: string, id: string): Promise<void> {
		const messageId = id?.trim();

		if (!messageId) {
			throw new ValidationError("Informe a mensagem");
		}

		const message = await this.messagesRepository.findById(tenantId, messageId);

		if (!message) {
			throw new ValidationError("Mensagem não encontrada");
		}

		if (message.status !== "PENDING") {
			throw new ValidationError(
				"Somente mensagens pendentes podem ser descartadas",
			);
		}

		await this.messagesRepository.cancel(tenantId, messageId);
	}
}
