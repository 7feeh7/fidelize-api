import { Appointment } from "@/entities/Appointment";
import { ValidationError } from "@/errors/ValidationError";
import type { ITransactionProvider } from "@/providers/ITransactionProvider";
import type { IAppointmentsRepository } from "@/repositories/IAppointmentsRepository";
import type { ICustomerRewardsRepository } from "@/repositories/ICustomerRewardsRepository";
import type { ICustomersRepository } from "@/repositories/ICustomersRepository";
import type { IServicesRepository } from "@/repositories/IServicesRepository";
import type { IUsersRepository } from "@/repositories/IUsersRepository";
import type { CustomerRewardUsageService } from "@/services/CustomerRewardUsageService";
import { computeSubtotal, computeTotal } from "@/utils/appointmentCalculations";
import {
	parseAppointmentDate,
	prepareAppointmentItems,
} from "@/utils/prepareAppointmentItems";
import { resolveAppointmentCustomerReward } from "@/utils/resolveAppointmentCustomerReward";
import { syncAppointmentCustomerReward } from "@/utils/syncAppointmentCustomerReward";
import type { IUpdateAppointmentRequestDTO } from "./UpdateAppointmentDTO";

export class UpdateAppointmentUseCase {
	constructor(
		private appointmentsRepository: IAppointmentsRepository,
		private customersRepository: ICustomersRepository,
		private servicesRepository: IServicesRepository,
		private usersRepository: IUsersRepository,
		private customerRewardsRepository: ICustomerRewardsRepository,
		private customerRewardUsageService: CustomerRewardUsageService,
		private transactionProvider: ITransactionProvider,
	) {}

	async execute(
		tenantId: string,
		data: IUpdateAppointmentRequestDTO,
	): Promise<void> {
		if (!data.customerId?.trim()) {
			throw new ValidationError("Informe o cliente");
		}

		if (!data.loggedUserId?.trim()) {
			throw new ValidationError("Usuário não identificado");
		}

		const existingAppointment = await this.appointmentsRepository.findById(
			tenantId,
			data.id,
		);

		if (!existingAppointment) {
			throw new ValidationError("Atendimento não encontrado");
		}

		const existingDetail = await this.appointmentsRepository.findDetailById(
			tenantId,
			data.id,
		);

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
			{
				previousAppointmentDate: existingAppointment.appointmentDate,
				previousItems: existingDetail?.items ?? [],
			},
		);
		const subtotal = computeSubtotal(items);

		await this.transactionProvider.runInTransaction(async () => {
			const previousReward =
				await this.customerRewardsRepository.findUsedDetailByAppointmentId(
					tenantId,
					data.id,
				);
			const { rewardItem, discountAmount } =
				await resolveAppointmentCustomerReward({
					tenantId,
					customerRewardId: data.customerRewardId,
					customerId: data.customerId,
					appointmentId: data.id,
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

			const appointment = new Appointment(
				{
					customerId: data.customerId,
					userId: resolvedUserId,
					appointmentDate,
					subtotal,
					discountAmount,
					total: computeTotal(subtotal, discountAmount),
					notes: data.notes?.trim() ? data.notes.trim() : null,
				},
				data.id,
			);

			await this.appointmentsRepository.updateWithItems(
				tenantId,
				appointment,
				items,
			);

			await syncAppointmentCustomerReward({
				tenantId,
				appointmentId: data.id,
				previousReward,
				nextReward: rewardItem,
				customerRewardsRepository: this.customerRewardsRepository,
				rewardUsageService: this.customerRewardUsageService,
				now: appointmentDate,
			});
		});
	}
}
