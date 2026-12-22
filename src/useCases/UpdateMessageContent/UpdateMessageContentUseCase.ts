import { ValidationError } from "@/errors/ValidationError";
import type { IMessagesRepository } from "@/repositories/IMessagesRepository";
import { mapMessageToDTO } from "@/utils/mapMessageToDTO";
import type {
	IUpdateMessageContentRequestDTO,
	IUpdateMessageContentResponseDTO,
} from "./UpdateMessageContentDTO";

export class UpdateMessageContentUseCase {
	constructor(private messagesRepository: IMessagesRepository) {}

	async execute(
		tenantId: string,
		data: IUpdateMessageContentRequestDTO,
	): Promise<IUpdateMessageContentResponseDTO> {
		const id = data.id?.trim();
		const content = data.content?.trim();

		if (!id) {
			throw new ValidationError("Informe a mensagem");
		}

		if (!content) {
			throw new ValidationError("Conteúdo obrigatório");
		}

		const message = await this.messagesRepository.findById(tenantId, id);

		if (!message) {
			throw new ValidationError("Mensagem não encontrada");
		}

		if (message.status !== "PENDING") {
			throw new ValidationError(
				"Somente mensagens pendentes podem ser editadas",
			);
		}

		await this.messagesRepository.updateContent(tenantId, id, content);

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
