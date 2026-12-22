import { ValidationError } from "@/errors/ValidationError";
export interface ServiceInput {
	name: string;
	description?: string | null;
	price: number;
	durationMinutes?: number | null;
	suggestedReturnDays?: number | null;
}

export function validateServiceInput(data: ServiceInput): void {
	if (data.price < 0) {
		throw new ValidationError("Preço inválido");
	}

	if (
		data.durationMinutes != null &&
		(!Number.isInteger(data.durationMinutes) || data.durationMinutes <= 0)
	) {
		throw new ValidationError("Duração inválida");
	}

	if (
		data.suggestedReturnDays != null &&
		(!Number.isInteger(data.suggestedReturnDays) ||
			data.suggestedReturnDays <= 0)
	) {
		throw new ValidationError("Prazo de retorno sugerido inválido");
	}
}
