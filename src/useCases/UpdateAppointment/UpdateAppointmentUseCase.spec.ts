// biome-ignore-all lint/complexity/useArrowFunction: o Vitest 5 instancia o mock com new
import type { Knex } from "knex";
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
import { PostgresAppointmentsRepository } from "@/repositories/implementations/PostgresAppointmentsRepository";
import { PostgresCustomerRewardsRepository } from "@/repositories/implementations/PostgresCustomerRewardsRepository";
import { UpdateAppointmentUseCase } from "./UpdateAppointmentUseCase";

vi.mock(
	"@/repositories/implementations/PostgresAppointmentsRepository",
	() => ({
		PostgresAppointmentsRepository: vi.fn(),
	}),
);
vi.mock(
	"@/repositories/implementations/PostgresCustomerRewardsRepository",
	() => ({
		PostgresCustomerRewardsRepository: vi.fn(),
	}),
);

const TENANT_ID = "tenant-1";

describe("UpdateAppointmentUseCase", () => {
	let appointmentsRepository: IAppointmentsRepository;
	let customersRepository: ICustomersRepository;
	let servicesRepository: IServicesRepository;
	let usersRepository: IUsersRepository;
	let customerRewardsRepository: ICustomerRewardsRepository;
	let trxAppointmentsRepository: IAppointmentsRepository;
	let trxCustomerRewardsRepository: ICustomerRewardsRepository;
	let connection: Knex;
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
		trxAppointmentsRepository = {
			saveWithItems: vi.fn(),
			updateWithItems: vi.fn(),
			findById: vi.fn(),
			findDetailById: vi.fn(),
			list: vi.fn(),
			countByCustomerId: vi.fn(),
			getStatsByCustomerId: vi.fn(),
		};
		trxCustomerRewardsRepository = {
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
		vi.mocked(PostgresAppointmentsRepository).mockImplementation(function () {
			return trxAppointmentsRepository as never;
		});
		vi.mocked(PostgresCustomerRewardsRepository).mockImplementation(
			function () {
				return trxCustomerRewardsRepository as never;
			},
		);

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
		connection = {
			transaction: vi.fn(async (callback) => callback({} as Knex.Transaction)),
		} as unknown as Knex;
		sut = new UpdateAppointmentUseCase(
			appointmentsRepository,
			customersRepository,
			servicesRepository,
			usersRepository,
			customerRewardsRepository,
			connection,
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

		expect(trxAppointmentsRepository.updateWithItems).toHaveBeenCalledTimes(1);

		const [, appointment, items] =
			vi.mocked(trxAppointmentsRepository.updateWithItems).mock.calls[0] ?? [];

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

		await sut.execute(TENANT_ID, {
			id: "appointment-id",
			customerId: "customer-id",
			appointmentDate: "2026-10-20T15:00:00.000Z",
			loggedUserId: "user-id",
			discountAmount: 0,
			items: [{ serviceId: "service-id", price: 75 }],
		});

		expect(trxCustomerRewardsRepository.update).toHaveBeenCalledTimes(1);
		expect(usedReward.status).toBe("AVAILABLE");
		expect(usedReward.appointmentId).toBeNull();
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
			vi.mocked(trxAppointmentsRepository.updateWithItems).mock.calls[0] ?? [];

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
			trxCustomerRewardsRepository.markAsUsedIfAvailable,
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
			trxCustomerRewardsRepository.markAsUsedIfAvailable,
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
});
