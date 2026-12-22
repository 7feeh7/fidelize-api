import { ValidationError } from "@/errors/ValidationError";
import type { ILoyaltyRulesRepository } from "@/repositories/ILoyaltyRulesRepository";
import { mapLoyaltyRuleToDTO } from "@/utils/mapLoyaltyRuleToDTO";
import type {
	IGetLoyaltyRuleRequestDTO,
	IGetLoyaltyRuleResponseDTO,
} from "./GetLoyaltyRuleDTO";

export class GetLoyaltyRuleUseCase {
	constructor(private loyaltyRulesRepository: ILoyaltyRulesRepository) {}

	async execute(
		tenantId: string,
		data: IGetLoyaltyRuleRequestDTO,
	): Promise<IGetLoyaltyRuleResponseDTO> {
		const record = await this.loyaltyRulesRepository.findById(
			tenantId,
			data.id,
		);

		if (!record) {
			throw new ValidationError("Regra de fidelidade não encontrada");
		}

		return mapLoyaltyRuleToDTO(record);
	}
}
