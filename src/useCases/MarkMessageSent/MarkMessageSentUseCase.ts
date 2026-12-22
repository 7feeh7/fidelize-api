import { ValidationError } from "@/errors/ValidationError";
import type { IMessagesRepository } from "@/repositories/IMessagesRepository";
import type { IUsersRepository } from "@/repositories/IUsersRepository";
import { mapMessageToDTO } from "@/utils/mapMessageToDTO";
import type {
	IMarkMessageSentRequestDTO,
	IMarkMessageSentResponseDTO,
} from "./MarkMessageSentDTO";

export class MarkMessageSentUseCase {
	constructor(
		private messagesRepository: IMessagesRepository,
		private usersRepository: IUsersRepository,
	) {}

	async execute(
		tenantId: string,
		data: IMarkMessageSentRequestDTO,
	): Promise<IMarkMessageSentResponseDTO> {
		const id = data.id?.trim();
		const loggedUserId = data.loggedUserId?.trim();

		if (!id) {
			throw new ValidationError("Informe a mensagem");
		}

		if (!loggedUserId) {
			throw new ValidationError("Informe o usuário logado");
		}

		const user = await this.usersRepository.findById(tenantId, loggedUserId);

		if (!user) {
			throw new ValidationError("Usuário não encontrado");
		}

		const message = await this.messagesRepository.findById(tenantId, id);

		if (!message) {
			throw new ValidationError("Mensagem não encontrada");
		}

		if (message.status !== "PENDING") {
			throw new ValidationError(
				"Somente mensagens pendentes podem ser marcadas como enviadas",
			);
		}

		const sentAt = new Date();
		await this.messagesRepository.markSent(tenantId, id, loggedUserId, sentAt);

		const listItem = await this.messagesRepository.findListItemById(
			tenantId,
			id,
		);

		if (!listItem) {
			throw new ValidationError(
				"Não foi possível carregar a mensagem atualizada",
			);
		}

		return {
			message: mapMessageToDTO(listItem),
		};
	}
}
