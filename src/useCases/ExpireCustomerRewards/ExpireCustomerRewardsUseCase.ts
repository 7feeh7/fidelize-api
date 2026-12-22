import type { Tenant } from "@/entities/Tenant";
import type { ICustomerRewardsRepository } from "@/repositories/ICustomerRewardsRepository";
import type { IExpireCustomerRewardsResponseDTO } from "./ExpireCustomerRewardsDTO";

export class ExpireCustomerRewardsUseCase {
	constructor(private customerRewardsRepository: ICustomerRewardsRepository) {}

	async execute(
		tenant: Tenant,
		referenceDate = new Date(),
	): Promise<IExpireCustomerRewardsResponseDTO> {
		const expiredCount =
			await this.customerRewardsRepository.expireAvailablePastDue(
				tenant.id as string,
				referenceDate,
			);

		return { expiredCount, executedAt: referenceDate };
	}
}
