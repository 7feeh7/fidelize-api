import { beforeEach, describe, expect, it, vi } from "vitest";
import { Appointment } from "@/entities/Appointment";
import { Customer } from "@/entities/Customer";
import { CustomerReward } from "@/entities/CustomerReward";
import { Service } from "@/entities/Service";
import { User } from "@/entities/User";
import type { IAppointmentsRepository } from "@/repositories/IAppointmentsRepository";
import type { ICustomerRewardsRepository } from "@/repositories/ICustomerRewardsRepository";
import type { ICustomersRepository } from "@/repositories/ICustomersRepository";
import type { IServicesRepository } from "@/repositories/IServicesRepository";
import type { IUsersRepository } from "@/repositories/IUsersRepository";
import { CustomerRewardUsageService } from "@/services/CustomerRewardUsageService";
import {
	createFakeTransactionProvider,
	type FakeTransactionProvider,
} from "@/test/createFakeTransactionProvider";
import { UpdateAppointmentUseCase } from "./UpdateAppointmentUseCase";

const TENANT_ID = "tenant-1";

describe("UpdateAppointmentUseCase", () => {
	let appointmentsRepository: IAppointmentsRepository;
	let customersRepository: ICustomersRepository;
	let servicesRepository: IServicesRepository;
	let usersRepository: IUsersRepository;
	let customerRewardsRepository: ICustomerRewardsRepository;
	let transactionProvider: FakeTransactionProvider;
	let sut: UpdateAppointmentUseCase;

	beforeEach(() => {
		appointmentsRepository = {
			saveWithItems: vi.fn(),
			updateWithItems: vi.fn(),
			findById: vi.fn(),
			findDetailById: vi.fn(),
			list: vi.fn(),
			countByCustomerId: vi.fn(),
			getStatsByCustomerId: vi.fn(),
		};

		customersRepository = {
			findByPhone: vi.fn(),
			findActiveById: vi.fn(),
			findActiveProfileById: vi.fn(),
			save: vi.fn(),
			list: vi.fn(),
			update: vi.fn(),
			deactivate: vi.fn(),
		};
		servicesRepository = {
			save: vi.fn(),
			findByName: vi.fn(),
			findById: vi.fn(),
			findActiveById: vi.fn(),
			listAll: vi.fn(),
			update: vi.fn(),
			deactivate: vi.fn(),
		};
		usersRepository = {
			save: vi.fn(),
			update: vi.fn(),
			findByEmail: vi.fn(),
			markFirstLogin: vi.fn(),
			findById: vi.fn(),
			listAll: vi.fn(),
		};
		customerRewardsRepository = {
			save: vi.fn(),
			existsByGrantKey: vi.fn(),
			existsBirthdayGrantForYear: vi.fn(),
			listAvailableExpiringWithinDays: vi.fn(),
			findSoonestExpiringAvailable: vi.fn(),
			findById: vi.fn(),
			findDetailById: vi.fn(),
			findUsedDetailByAppointmentId: vi.fn(),
			expireAvailablePastDue: vi.fn(),
			listByCustomerId: vi.fn(),
			update: vi.fn(),
			markAsUsedIfAvailable: vi.fn().mockResolvedValue(true),
		};
		transactionProvider = createFakeTransactionProvider();
		sut = new UpdateAppointmentUseCase(
			appointmentsRepository,
			customersRepository,
			servicesRepository,
			usersRepository,
			customerRewardsRepository,
			new CustomerRewardUsageService(),
			transactionProvider,
		);
	});

	it("atualiza atendimento recalculando valores e datas de retorno", async () => {
		const existing = new Appointment(
			{
				customerId: "customer-id",
				userId: "user-id",
				appointmentDate: new Date("2026-10-01T10:00:00.000Z"),
				subtotal: 50,
				discountAmount: 0,
				total: 50,
				notes: null,
			},
			"appointment-id",
		);

		vi.mocked(appointmentsRepository.findById).mockResolvedValue(existing);
		vi.mocked(appointmentsRepository.findDetailById).mockResolvedValue({
			id: "appointment-id",
			customerId: "customer-id",
			customerName: "Maria",
			userId: "user-id",
			userName: "Pro",
			appointmentDate: existing.appointmentDate,
			subtotal: 50,
			discountAmount: 0,
			total: 50,
			notes: null,
			items: [
				{
					id: "item-id",
					serviceId: "service-id",
					serviceName: "Escova",
					price: 70,
					returnDueDate: "2026-10-16",
				},
			],
		});
		vi.mocked(
			customerRewardsRepository.findUsedDetailByAppointmentId,
		).mockResolvedValue(null);
		vi.mocked(customersRepository.findActiveById).mockResolvedValue(
			new Customer(
				{
					name: "Maria",
					phone: "11999990000",
					dateOfBirth: null,
					leadSource: "INSTAGRAM",
					active: true,
				},
				"customer-id",
			),
		);
		vi.mocked(usersRepository.findById).mockResolvedValue(
			new User(
				{
					tenantId: TENANT_ID,
					role: "ATTENDANT",
					firstLoginAt: null,
					name: "Pro",
					email: "a@b.com",
					password: "hash",
				},
				"user-id",
			),
		);
		vi.mocked(servicesRepository.findActiveById).mockResolvedValue(
			new Service(
				{
					name: "Escova",
					description: null,
					price: 70,
					durationMinutes: null,
					suggestedReturnDays: 15,
					active: true,
				},
				"service-id",
			),
		);

		await sut.execute(TENANT_ID, {
			id: "appointment-id",
			customerId: "customer-id",
			appointmentDate: "2026-10-20T15:00:00.000Z",
			loggedUserId: "user-id",
			discountAmount: 5,
			items: [{ serviceId: "service-id", price: 75 }],
		});

		expect(appointmentsRepository.updateWithItems).toHaveBeenCalledTimes(1);

		const [, appointment, items] =
			vi.mocked(appointmentsRepository.updateWithItems).mock.calls[0] ?? [];

		expect(appointment?.subtotal).toBe(75);
		expect(appointment?.total).toBe(70);
		expect(items?.[0]?.returnDueDate).toBe("2026-11-04");
	});

	it("libera benefício removido do atendimento", async () => {
		const existing = new Appointment(
			{
				customerId: "customer-id",
				userId: "user-id",
				appointmentDate: new Date("2026-10-01T10:00:00.000Z"),
				subtotal: 80,
				discountAmount: 8,
				total: 72,
				notes: null,
			},
			"appointment-id",
		);
		const usedReward = new CustomerReward(
			{
				customerId: "customer-id",
				loyaltyRuleId: "rule-id",
				referralId: null,
				appointmentId: "appointment-id",
				grantYear: null,
				status: "USED",
				grantedAt: new Date("2026-10-01T12:00:00.000Z"),
				expiresAt: new Date("2026-12-01T12:00:00.000Z"),
				usedAt: new Date("2026-10-01T10:00:00.000Z"),
			},
			"reward-id",
		);

		vi.mocked(appointmentsRepository.findById).mockResolvedValue(existing);
		vi.mocked(appointmentsRepository.findDetailById).mockResolvedValue({
			id: "appointment-id",
			customerId: "customer-id",
			customerName: "Maria",
			userId: "user-id",
			userName: "Pro",
			appointmentDate: existing.appointmentDate,
			subtotal: 80,
			discountAmount: 8,
			total: 72,
			notes: null,
			items: [
				{
					id: "item-id",
					serviceId: "service-id",
					serviceName: "Escova",
					price: 70,
					returnDueDate: "2026-10-16",
				},
			],
		});
		vi.mocked(
			customerRewardsRepository.findUsedDetailByAppointmentId,
		).mockResolvedValue({
			reward: usedReward,
			ruleName: "Boas-vindas",
			triggerType: "FIRST_VISIT",
			visitCount: null,
			rewardType: "PERCENT_DISCOUNT",
			rewardValue: 10,
			freeServiceId: null,
			freeServiceName: null,
			validDays: 30,
		});
		vi.mocked(customersRepository.findActiveById).mockResolvedValue(
			new Customer(
				{
					name: "Maria",
					phone: "11999990000",
					dateOfBirth: null,
					leadSource: "INSTAGRAM",
					active: true,
				},
				"customer-id",
			),
		);
		vi.mocked(usersRepository.findById).mockResolvedValue(
			new User(
				{
					tenantId: TENANT_ID,
					role: "ATTENDANT",
					firstLoginAt: null,
					name: "Pro",
					email: "a@b.com",
					password: "hash",
				},
				"user-id",
			),
		);
		vi.mocked(servicesRepository.findActiveById).mockResolvedValue(
			new Service(
				{
					name: "Escova",
					description: null,
					price: 70,
					durationMinutes: null,
					suggestedReturnDays: 15,
					active: true,
				},
				"service-id",
			),
		);

		const activeDuringWrites: boolean[] = [];
		const recordWrite = async () => {
			activeDuringWrites.push(transactionProvider.isActive());
		};
		vi.mocked(appointmentsRepository.updateWithItems).mockImplementation(
			recordWrite,
		);
		vi.mocked(customerRewardsRepository.update).mockImplementation(recordWrite);

		await sut.execute(TENANT_ID, {
			id: "appointment-id",
			customerId: "customer-id",
			appointmentDate: "2026-10-20T15:00:00.000Z",
			loggedUserId: "user-id",
			discountAmount: 0,
			items: [{ serviceId: "service-id", price: 75 }],
		});

		expect(customerRewardsRepository.update).toHaveBeenCalledTimes(1);
		expect(usedReward.status).toBe("AVAILABLE");
		expect(usedReward.appointmentId).toBeNull();
		expect(activeDuringWrites).toEqual([true, true]);
	});

	it("mantém return_due_date quando a data do atendimento não muda", async () => {
		const appointmentDate = new Date("2026-10-20T15:00:00.000Z");
		const existing = new Appointment(
			{
				customerId: "customer-id",
				userId: "user-id",
				appointmentDate,
				subtotal: 75,
				discountAmount: 0,
				total: 75,
				notes: null,
			},
			"appointment-id",
		);

		vi.mocked(appointmentsRepository.findById).mockResolvedValue(existing);
		vi.mocked(appointmentsRepository.findDetailById).mockResolvedValue({
			id: "appointment-id",
			customerId: "customer-id",
			customerName: "Maria",
			userId: "user-id",
			userName: "Pro",
			appointmentDate,
			subtotal: 75,
			discountAmount: 0,
			total: 75,
			notes: null,
			items: [
				{
					id: "item-id",
					serviceId: "service-id",
					serviceName: "Escova",
					price: 75,
					returnDueDate: "2026-11-04",
				},
			],
		});
		vi.mocked(
			customerRewardsRepository.findUsedDetailByAppointmentId,
		).mockResolvedValue(null);
		vi.mocked(customersRepository.findActiveById).mockResolvedValue(
			new Customer(
				{
					name: "Maria",
					phone: "11999990000",
					dateOfBirth: null,
					leadSource: "INSTAGRAM",
					active: true,
				},
				"customer-id",
			),
		);
		vi.mocked(usersRepository.findById).mockResolvedValue(
			new User(
				{
					tenantId: TENANT_ID,
					role: "ATTENDANT",
					firstLoginAt: null,
					name: "Pro",
					email: "a@b.com",
					password: "hash",
				},
				"user-id",
			),
		);
		vi.mocked(servicesRepository.findActiveById).mockResolvedValue(
			new Service(
				{
					name: "Escova",
					description: null,
					price: 70,
					durationMinutes: null,
					suggestedReturnDays: 30,
					active: true,
				},
				"service-id",
			),
		);

		await sut.execute(TENANT_ID, {
			id: "appointment-id",
			customerId: "customer-id",
			appointmentDate: "2026-10-20T15:00:00.000Z",
			loggedUserId: "user-id",
			items: [{ serviceId: "service-id", price: 75 }],
		});

		const [, , items] =
			vi.mocked(appointmentsRepository.updateWithItems).mock.calls[0] ?? [];

		expect(items?.[0]?.returnDueDate).toBe("2026-11-04");
	});

	it("lança erro quando o benefício já foi consumido por outra requisição", async () => {
		const appointmentDate = new Date("2026-10-20T15:00:00.000Z");

		vi.mocked(appointmentsRepository.findById).mockResolvedValue(
			new Appointment(
				{
					customerId: "customer-id",
					userId: "user-id",
					appointmentDate,
					subtotal: 80,
					discountAmount: 0,
					total: 80,
					notes: null,
				},
				"appointment-id",
			),
		);
		vi.mocked(appointmentsRepository.findDetailById).mockResolvedValue(null);
		vi.mocked(
			customerRewardsRepository.findUsedDetailByAppointmentId,
		).mockResolvedValue(null);
		vi.mocked(customerRewardsRepository.findDetailById).mockResolvedValue({
			reward: new CustomerReward(
				{
					customerId: "customer-id",
					loyaltyRuleId: "rule-id",
					referralId: null,
					appointmentId: null,
					grantYear: null,
					status: "AVAILABLE",
					grantedAt: new Date("2026-10-01T12:00:00.000Z"),
					expiresAt: new Date("2026-12-01T12:00:00.000Z"),
					usedAt: null,
				},
				"reward-id",
			),
			ruleName: "Boas-vindas",
			triggerType: "FIRST_VISIT",
			visitCount: null,
			rewardType: "PERCENT_DISCOUNT",
			rewardValue: 10,
			freeServiceId: null,
			freeServiceName: null,
			validDays: 30,
		});
		vi.mocked(customersRepository.findActiveById).mockResolvedValue(
			new Customer(
				{
					name: "Maria",
					phone: "11999990000",
					dateOfBirth: null,
					leadSource: "INSTAGRAM",
					active: true,
				},
				"customer-id",
			),
		);
		vi.mocked(usersRepository.findById).mockResolvedValue(
			new User(
				{
					tenantId: TENANT_ID,
					role: "ATTENDANT",
					firstLoginAt: null,
					name: "Pro",
					email: "a@b.com",
					password: "hash",
				},
				"user-id",
			),
		);
		vi.mocked(servicesRepository.findActiveById).mockResolvedValue(
			new Service(
				{
					name: "Escova",
					description: null,
					price: 80,
					durationMinutes: null,
					suggestedReturnDays: 15,
					active: true,
				},
				"service-id",
			),
		);
		vi.mocked(
			customerRewardsRepository.markAsUsedIfAvailable,
		).mockResolvedValue(false);

		await expect(
			sut.execute(TENANT_ID, {
				id: "appointment-id",
				customerId: "customer-id",
				appointmentDate: appointmentDate.toISOString(),
				loggedUserId: "user-id",
				customerRewardId: "reward-id",
				discountAmount: 8,
				items: [{ serviceId: "service-id", price: 80 }],
			}),
		).rejects.toThrow("O benefício não está disponível para uso");

		expect(
			customerRewardsRepository.markAsUsedIfAvailable,
		).toHaveBeenCalledTimes(1);
	});

	it("lança erro quando o atendimento não existe", async () => {
		vi.mocked(appointmentsRepository.findById).mockResolvedValue(null);

		await expect(
			sut.execute(TENANT_ID, {
				id: "missing",
				customerId: "customer-id",
				appointmentDate: "2026-10-20T15:00:00.000Z",
				loggedUserId: "user-id",
				items: [{ serviceId: "service-id", price: 75 }],
			}),
		).rejects.toThrow("Atendimento não encontrado");
	});

	it("lê o benefício somente dentro da transação e rejeita desconto maior que o subtotal", async () => {
		const appointmentDate = new Date("2026-10-20T15:00:00.000Z");
		vi.mocked(appointmentsRepository.findById).mockResolvedValue(
			new Appointment(
				{
					customerId: "customer-id",
					userId: "user-id",
					appointmentDate,
					subtotal: 80,
					discountAmount: 0,
					total: 80,
					notes: null,
				},
				"appointment-id",
			),
		);
		vi.mocked(appointmentsRepository.findDetailById).mockResolvedValue(null);
		vi.mocked(customersRepository.findActiveById).mockResolvedValue(
			{} as Customer,
		);
		vi.mocked(usersRepository.findById).mockResolvedValue({} as User);
		vi.mocked(servicesRepository.findActiveById).mockResolvedValue(
			new Service(
				{
					name: "Escova",
					description: null,
					price: 80,
					durationMinutes: null,
					suggestedReturnDays: 15,
					active: true,
				},
				"service-id",
			),
		);
		const request = {
			id: "appointment-id",
			customerId: "customer-id",
			appointmentDate: appointmentDate.toISOString(),
			loggedUserId: "user-id",
			discountAmount: 100,
			items: [{ serviceId: "service-id", price: 80 }],
		};
		vi.mocked(transactionProvider.runInTransaction).mockRejectedValueOnce(
			new Error("transação não iniciada"),
		);

		await expect(sut.execute(TENANT_ID, request)).rejects.toThrow(
			"transação não iniciada",
		);
		expect(
			customerRewardsRepository.findUsedDetailByAppointmentId,
		).not.toHaveBeenCalled();

		await expect(sut.execute(TENANT_ID, request)).rejects.toThrow(
			"O desconto não pode ser maior que o subtotal",
		);
		expect(appointmentsRepository.updateWithItems).not.toHaveBeenCalled();
	});
});
