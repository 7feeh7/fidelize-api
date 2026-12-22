import { ValidationError } from "@/errors/ValidationError";
import type { ICustomerRewardsRepository } from "@/repositories/ICustomerRewardsRepository";
import type { ICustomersRepository } from "@/repositories/ICustomersRepository";
import type { ICancelCustomerRewardRequestDTO } from "./CancelCustomerRewardDTO";

export class CancelCustomerRewardUseCase {
	constructor(
		private customerRewardsRepository: ICustomerRewardsRepository,
		private customersRepository: ICustomersRepository,
	) {}

	async execute(
		tenantId: string,
		data: ICancelCustomerRewardRequestDTO,
	): Promise<void> {
		const customerId = data.customerId?.trim();
		const rewardId = data.rewardId?.trim();

		if (!customerId || !rewardId) {
			throw new ValidationError("Benefício não encontrado");
		}

		const customer = await this.customersRepository.findActiveById(
			tenantId,
			customerId,
		);

		if (!customer) {
			throw new ValidationError("Cliente não encontrado");
		}

		const reward = await this.customerRewardsRepository.findById(
			tenantId,
			rewardId,
		);

		if (!reward || reward.customerId !== customerId) {
			throw new ValidationError("Benefício não encontrado");
		}

		if (reward.status !== "AVAILABLE") {
			throw new ValidationError(
				"Somente benefícios disponíveis podem ser cancelados",
			);
		}

		reward.status = "CANCELED";
		await this.customerRewardsRepository.update(tenantId, reward);
	}
}
