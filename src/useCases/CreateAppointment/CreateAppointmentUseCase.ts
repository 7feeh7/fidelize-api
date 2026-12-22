import { Appointment } from "@/entities/Appointment";
import { ValidationError } from "@/errors/ValidationError";
import type { ITransactionProvider } from "@/providers/ITransactionProvider";
import type { IAppointmentsRepository } from "@/repositories/IAppointmentsRepository";
import type { ICustomerRewardsRepository } from "@/repositories/ICustomerRewardsRepository";
import type { ICustomersRepository } from "@/repositories/ICustomersRepository";
import type { IReferralsRepository } from "@/repositories/IReferralsRepository";
import type { IServicesRepository } from "@/repositories/IServicesRepository";
import type { IUsersRepository } from "@/repositories/IUsersRepository";
import type { CustomerRewardUsageService } from "@/services/CustomerRewardUsageService";
import type {
	GrantCustomerRewardsService,
	GrantedRewardDTO,
} from "@/services/GrantCustomerRewardsService";
import { computeSubtotal, computeTotal } from "@/utils/appointmentCalculations";
import {
	parseAppointmentDate,
	prepareAppointmentItems,
} from "@/utils/prepareAppointmentItems";
import { resolveAppointmentCustomerReward } from "@/utils/resolveAppointmentCustomerReward";
import { syncAppointmentCustomerReward } from "@/utils/syncAppointmentCustomerReward";
import type { ICreateAppointmentRequestDTO } from "./CreateAppointmentDTO";

export interface ICreateAppointmentResponseDTO {
	grantedRewards: GrantedRewardDTO[];
}

export class CreateAppointmentUseCase {
	constructor(
		private appointmentsRepository: IAppointmentsRepository,
		private customersRepository: ICustomersRepository,
		private servicesRepository: IServicesRepository,
		private usersRepository: IUsersRepository,
		private referralsRepository: IReferralsRepository,
		private customerRewardsRepository: ICustomerRewardsRepository,
		private grantCustomerRewardsService: GrantCustomerRewardsService,
		private customerRewardUsageService: CustomerRewardUsageService,
		private transactionProvider: ITransactionProvider,
	) {}

	async execute(
		tenantId: string,
		data: ICreateAppointmentRequestDTO,
	): Promise<ICreateAppointmentResponseDTO> {
		if (!data.customerId?.trim()) {
			throw new ValidationError("Informe o cliente");
		}

		if (!data.loggedUserId?.trim()) {
			throw new ValidationError("Usuário não identificado");
		}

		const customer = await this.customersRepository.findActiveById(
			tenantId,
			data.customerId,
		);

		if (!customer) {
			throw new ValidationError("Cliente não encontrado");
		}

		const resolvedUserId = data.userId?.trim() || data.loggedUserId;
		const user = await this.usersRepository.findById(tenantId, resolvedUserId);

		if (!user) {
			throw new ValidationError("Usuário não encontrado");
		}

		const appointmentDate = parseAppointmentDate(data.appointmentDate);
		const items = await prepareAppointmentItems(
			tenantId,
			this.servicesRepository,
			appointmentDate,
			data.items,
		);
		const subtotal = computeSubtotal(items);

		const grantedRewards = await this.transactionProvider.runInTransaction(
			async () => {
				const { rewardItem, discountAmount } =
					await resolveAppointmentCustomerReward({
						tenantId,
						customerRewardId: data.customerRewardId,
						customerId: data.customerId,
						subtotal,
						items: items.map((item) => ({
							serviceId: item.serviceId,
							price: item.price,
						})),
						discountAmount: data.discountAmount,
						notes: data.notes,
						customerRewardsRepository: this.customerRewardsRepository,
						rewardUsageService: this.customerRewardUsageService,
						now: appointmentDate,
					});

				if (discountAmount > subtotal) {
					throw new ValidationError(
						"O desconto não pode ser maior que o subtotal",
					);
				}

				const appointment = new Appointment({
					customerId: data.customerId,
					userId: resolvedUserId,
					appointmentDate,
					subtotal,
					discountAmount,
					total: computeTotal(subtotal, discountAmount),
					notes: data.notes?.trim() ? data.notes.trim() : null,
				});

				await this.appointmentsRepository.saveWithItems(
					tenantId,
					appointment,
					items,
				);

				await syncAppointmentCustomerReward({
					tenantId,
					appointmentId: appointment.id as string,
					previousReward: null,
					nextReward: rewardItem,
					customerRewardsRepository: this.customerRewardsRepository,
					rewardUsageService: this.customerRewardUsageService,
					now: appointmentDate,
				});

				return this.grantRewardsForVisit(
					tenantId,
					data.customerId,
					appointmentDate,
				);
			},
		);

		return { grantedRewards };
	}

	private async grantRewardsForVisit(
		tenantId: string,
		customerId: string,
		appointmentDate: Date,
	): Promise<GrantedRewardDTO[]> {
		const appointmentCount =
			await this.appointmentsRepository.countByCustomerId(tenantId, customerId);
		const visitRewards = await this.grantCustomerRewardsService.grantVisitCount(
			tenantId,
			customerId,
			appointmentCount,
		);

		if (appointmentCount !== 1) {
			return visitRewards;
		}

		const convertedReferrals =
			await this.referralsRepository.convertPendingByReferredId(
				tenantId,
				customerId,
				appointmentDate,
			);
		const referralRewards =
			await this.grantCustomerRewardsService.grantForConvertedReferrals(
				tenantId,
				convertedReferrals,
			);

		return [...visitRewards, ...referralRewards];
	}
}
