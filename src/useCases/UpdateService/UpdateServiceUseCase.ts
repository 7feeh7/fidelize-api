import { ValidationError } from "@/errors/ValidationError";
import type { IServicesRepository } from "@/repositories/IServicesRepository";
import { validateServiceInput } from "@/utils/serviceValidation";
import type { IUpdateServiceRequestDTO } from "./UpdateServiceDTO";

export class UpdateServiceUseCase {
	constructor(private servicesRepository: IServicesRepository) {}

	async execute(
		tenantId: string,
		data: IUpdateServiceRequestDTO,
	): Promise<void> {
		validateServiceInput(data);

		if (typeof data.active !== "boolean") {
			throw new ValidationError("Status do serviço inválido");
		}

		const existing = await this.servicesRepository.findById(tenantId, data.id);

		if (!existing) {
			throw new ValidationError("Serviço não encontrado");
		}

		const serviceAlreadyExists = await this.servicesRepository.findByName(
			tenantId,
			data.name,
		);

		if (serviceAlreadyExists && serviceAlreadyExists.id !== data.id) {
			throw new ValidationError("O serviço já existe");
		}

		existing.name = data.name;
		existing.description = data.description ?? null;
		existing.price = data.price;
		existing.durationMinutes = data.durationMinutes ?? null;
		existing.suggestedReturnDays = data.suggestedReturnDays ?? null;
		existing.active = data.active;

		await this.servicesRepository.update(tenantId, existing);
	}
}
