import { CUSTOMER_REWARD_STATUSES } from "@/entities/CustomerReward";
import { ValidationError } from "@/errors/ValidationError";
import type { ICustomerRewardsRepository } from "@/repositories/ICustomerRewardsRepository";
import type { ICustomersRepository } from "@/repositories/ICustomersRepository";
import { mapCustomerRewardToDTO } from "@/utils/mapCustomerRewardToDTO";
import type {
	IListCustomerRewardsRequestDTO,
	IListCustomerRewardsResponseDTO,
} from "./ListCustomerRewardsDTO";

export class ListCustomerRewardsUseCase {
	constructor(
		private customerRewardsRepository: ICustomerRewardsRepository,
		private customersRepository: ICustomersRepository,
	) {}

	async execute(
		tenantId: string,
		data: IListCustomerRewardsRequestDTO,
	): Promise<IListCustomerRewardsResponseDTO> {
		if (data.status && !CUSTOMER_REWARD_STATUSES.includes(data.status)) {
			throw new ValidationError("Status de benefício inválido");
		}

		const customerId = data.customerId?.trim();

		if (!customerId) {
			throw new ValidationError("Informe o cliente");
		}

		const customer = await this.customersRepository.findActiveById(
			tenantId,
			customerId,
		);

		if (!customer) {
			throw new ValidationError("Cliente não encontrado");
		}

		const page = data.page != null && data.page > 0 ? data.page : undefined;
		const perPage =
			data.perPage != null && data.perPage > 0 ? data.perPage : undefined;

		const { items, total } =
			await this.customerRewardsRepository.listByCustomerId(tenantId, {
				customerId,
				status: data.status,
				page,
				perPage,
			});

		const resolvedPage = page ?? 1;
		const resolvedPerPage = perPage ?? Math.max(total, 1);
		const totalPages = total === 0 ? 0 : Math.ceil(total / resolvedPerPage);

		return {
			data: items.map(mapCustomerRewardToDTO),
			page: resolvedPage,
			totalPages,
		};
	}
}
