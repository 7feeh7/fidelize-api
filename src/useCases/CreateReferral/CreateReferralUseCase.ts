import { Referral } from "@/entities/Referral";
import { ValidationError } from "@/errors/ValidationError";
import type { ITransactionProvider } from "@/providers/ITransactionProvider";
import type { ICustomersRepository } from "@/repositories/ICustomersRepository";
import type { IReferralsRepository } from "@/repositories/IReferralsRepository";
import type {
	GrantCustomerRewardsService,
	GrantedRewardDTO,
} from "@/services/GrantCustomerRewardsService";
import type { ICreateReferralRequestDTO } from "./CreateReferralDTO";

export interface ICreateReferralResponseDTO {
	grantedRewards: GrantedRewardDTO[];
}

export class CreateReferralUseCase {
	constructor(
		private referralsRepository: IReferralsRepository,
		private customersRepository: ICustomersRepository,
		private grantCustomerRewardsService: GrantCustomerRewardsService,
		private transactionProvider: ITransactionProvider,
	) {}

	async execute(
		tenantId: string,
		data: ICreateReferralRequestDTO,
	): Promise<ICreateReferralResponseDTO> {
		const referrerId = data.referrerId?.trim();
		const referredId = data.referredId?.trim();

		if (!referrerId) {
			throw new ValidationError("Informe quem indicou o cliente");
		}

		if (!referredId) {
			throw new ValidationError("Informe o cliente indicado");
		}

		if (referrerId === referredId) {
			throw new ValidationError(
				"Indicador e indicado devem ser clientes diferentes",
			);
		}

		const grantedRewards = await this.transactionProvider.runInTransaction(() =>
			this.registerReferral(tenantId, referrerId, referredId),
		);

		return { grantedRewards };
	}

	private async registerReferral(
		tenantId: string,
		referrerId: string,
		referredId: string,
	): Promise<GrantedRewardDTO[]> {
		const existingReferral = await this.referralsRepository.findByReferredId(
			tenantId,
			referredId,
		);

		if (existingReferral) {
			throw new ValidationError("Este cliente já foi indicado");
		}

		const referrer = await this.customersRepository.findActiveById(
			tenantId,
			referrerId,
		);

		if (!referrer) {
			throw new ValidationError("Indicador não encontrado");
		}

		const referred = await this.customersRepository.findActiveById(
			tenantId,
			referredId,
		);

		if (!referred) {
			throw new ValidationError("Cliente indicado não encontrado");
		}

		const referral = new Referral({
			referrerId,
			referredId,
			status: "PENDING",
			convertedAt: null,
		});

		await this.referralsRepository.save(tenantId, referral);

		return this.grantCustomerRewardsService.grantForNewReferral(
			tenantId,
			referral,
		);
	}
}
