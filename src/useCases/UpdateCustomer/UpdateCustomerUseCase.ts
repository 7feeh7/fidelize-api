import { LEAD_SOURCES } from "@/entities/Customer";
import { ValidationError } from "@/errors/ValidationError";
import type { ICustomersRepository } from "@/repositories/ICustomersRepository";
import type { IReferralsRepository } from "@/repositories/IReferralsRepository";
import type { CreateReferralUseCase } from "../CreateReferral/CreateReferralUseCase";
import type { IUpdateCustomerRequestDTO } from "./UpdateCustomerDTO";

export class UpdateCustomerUseCase {
	constructor(
		private customersRepository: ICustomersRepository,
		private referralsRepository: IReferralsRepository,
		private createReferralUseCase: CreateReferralUseCase,
	) {}

	async execute(
		tenantId: string,
		data: IUpdateCustomerRequestDTO,
	): Promise<void> {
		if (!LEAD_SOURCES.includes(data.leadSource)) {
			throw new ValidationError("Origem do lead inválida");
		}

		const customer = await this.customersRepository.findActiveById(
			tenantId,
			data.id,
		);

		if (!customer) {
			throw new ValidationError("Cliente não encontrado");
		}

		if (data.phone !== customer.phone) {
			const phoneInUse = await this.customersRepository.findByPhone(
				tenantId,
				data.phone,
			);
			if (phoneInUse && phoneInUse.id !== customer.id) {
				throw new ValidationError("O cliente já existe");
			}
		}

		const existingReferral = await this.referralsRepository.findByReferredId(
			tenantId,
			data.id,
		);

		if (
			data.leadSource === "INDICACAO" &&
			!existingReferral &&
			!data.referrerId?.trim()
		) {
			throw new ValidationError("Informe quem indicou o cliente");
		}

		customer.name = data.name;
		customer.phone = data.phone;
		customer.dateOfBirth = data.dateOfBirth ?? null;
		customer.leadSource = data.leadSource;

		await this.customersRepository.update(tenantId, customer);

		if (
			data.leadSource === "INDICACAO" &&
			!existingReferral &&
			data.referrerId?.trim()
		) {
			await this.createReferralUseCase.execute(tenantId, {
				referrerId: data.referrerId.trim(),
				referredId: data.id,
			});
		}
	}
}
