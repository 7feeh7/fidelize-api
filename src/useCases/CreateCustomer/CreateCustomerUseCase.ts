import { Customer, LEAD_SOURCES } from "@/entities/Customer";
import { ValidationError } from "@/errors/ValidationError";
import type { ITransactionProvider } from "@/providers/ITransactionProvider";
import type { ICustomersRepository } from "@/repositories/ICustomersRepository";
import type {
	GrantCustomerRewardsService,
	GrantedRewardDTO,
} from "@/services/GrantCustomerRewardsService";
import type { CreateReferralUseCase } from "../CreateReferral/CreateReferralUseCase";
import type { ICreateCustomerRequestDTO } from "./CreateCustomerDTO";

export interface ICreateCustomerResponseDTO {
	grantedRewards: GrantedRewardDTO[];
}

export class CreateCustomerUseCase {
	constructor(
		private customersRepository: ICustomersRepository,
		private createReferralUseCase: CreateReferralUseCase,
		private grantCustomerRewardsService: GrantCustomerRewardsService,
		private transactionProvider: ITransactionProvider,
	) {}

	async execute(
		tenantId: string,
		data: ICreateCustomerRequestDTO,
	): Promise<ICreateCustomerResponseDTO> {
		if (!LEAD_SOURCES.includes(data.leadSource)) {
			throw new ValidationError("Origem do lead inválida");
		}

		if (data.leadSource === "INDICACAO" && !data.referrerId?.trim()) {
			throw new ValidationError("Informe quem indicou o cliente");
		}

		const customerAlreadyExists = await this.customersRepository.findByPhone(
			tenantId,
			data.phone,
		);
		if (customerAlreadyExists) {
			throw new ValidationError("O cliente já existe");
		}

		const customer = new Customer({
			name: data.name,
			phone: data.phone,
			dateOfBirth: data.dateOfBirth ?? null,
			leadSource: data.leadSource,
		});

		const grantedRewards: GrantedRewardDTO[] = [];

		await this.transactionProvider.runInTransaction(async () => {
			await this.customersRepository.save(tenantId, customer);

			if (data.leadSource === "INDICACAO" && data.referrerId?.trim()) {
				const referralResult = await this.createReferralUseCase.execute(
					tenantId,
					{
						referrerId: data.referrerId.trim(),
						referredId: customer.id as string,
					},
				);
				grantedRewards.push(...referralResult.grantedRewards);
			}

			if (!data.isExistingCustomer) {
				grantedRewards.push(
					...(await this.grantCustomerRewardsService.grantFirstVisit(
						tenantId,
						customer.id as string,
					)),
				);
			}
		});

		return { grantedRewards };
	}
}
