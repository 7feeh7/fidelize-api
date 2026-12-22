import {
	MESSAGE_TEMPLATE_TYPES,
	type MessageTemplateType,
} from "@/entities/MessageTemplate";
import { ValidationError } from "@/errors/ValidationError";

export interface MessageTemplateInput {
	name: string;
	type: MessageTemplateType;
	content: string;
}

export function validateMessageTemplateInput(data: MessageTemplateInput): void {
	const name = data.name?.trim();
	if (!name) {
		throw new ValidationError("Nome obrigatório");
	}

	if (name.length > 100) {
		throw new ValidationError("Nome inválido");
	}

	if (!(MESSAGE_TEMPLATE_TYPES as readonly string[]).includes(data.type)) {
		throw new ValidationError("Tipo inválido");
	}

	const content = data.content?.trim();
	if (!content) {
		throw new ValidationError("Conteúdo obrigatório");
	}
}

export function normalizeMessageTemplateInput(
	data: MessageTemplateInput,
): MessageTemplateInput {
	return {
		name: data.name.trim(),
		type: data.type,
		content: data.content.trim(),
	};
}
