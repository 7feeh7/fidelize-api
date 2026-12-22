import { beforeEach, describe, expect, it, vi } from "vitest";
import { Customer } from "@/entities/Customer";
import { CustomerReward } from "@/entities/CustomerReward";
import { Service } from "@/entities/Service";
import { User } from "@/entities/User";
import type { IAppointmentsRepository } from "@/repositories/IAppointmentsRepository";
import type { ICustomerRewardsRepository } from "@/repositories/ICustomerRewardsRepository";
import type { ICustomersRepository } from "@/repositories/ICustomersRepository";
import type { IReferralsRepository } from "@/repositories/IReferralsRepository";
import type { IServicesRepository } from "@/repositories/IServicesRepository";
import type { IUsersRepository } from "@/repositories/IUsersRepository";
import { CustomerRewardUsageService } from "@/services/CustomerRewardUsageService";
import type {
	GrantCustomerRewardsService,
	GrantedRewardDTO,
} from "@/services/GrantCustomerRewardsService";
import {
	createFakeTransactionProvider,
	type FakeTransactionProvider,
} from "@/test/createFakeTransactionProvider";
import { CreateAppointmentUseCase } from "./CreateAppointmentUseCase";

const TENANT_ID = "tenant-1";

describe("CreateAppointmentUseCase", () => {
	let appointmentsRepository: IAppointmentsRepository;
	let customersRepository: ICustomersRepository;
	let servicesRepository: IServicesRepository;
	let usersRepository: IUsersRepository;
	let referralsRepository: IReferralsRepository;
	let customerRewardsRepository: ICustomerRewardsRepository;
	let transactionProvider: FakeTransactionProvider;
	let grantCustomerRewardsService: GrantCustomerRewardsService;
	let sut: CreateAppointmentUseCase;

	const activeCustomer = new Customer(
		{
			name: "Maria",
			phone: "11999990000",
			dateOfBirth: null,
			leadSource: "INSTAGRAM",
			active: true,
		},
		"customer-id",
	);

	const activeService = new Service(
		{
			name: "Corte",
			description: null,
			price: 80,
			durationMinutes: 60,
			suggestedReturnDays: 30,
			active: true,
		},
		"service-id",
	);

	const loggedUser = new User(
		{
			tenantId: TENANT_ID,
			role: "ATTENDANT",
			firstLoginAt: null,
			name: "Profissional",
			email: "pro@salon.com",
			password: "hash",
		},
		"user-id",
	);

	beforeEach(() => {
		appointmentsRepository = {
			saveWithItems: vi.fn(),
			updateWithItems: vi.fn(),
			findById: vi.fn(),
			findDetailById: vi.fn(),
			list: vi.fn(),
			countByCustomerId: vi.fn().mockResolvedValue(1),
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
		referralsRepository = {
			save: vi.fn(),
			findByReferredId: vi.fn(),
			findById: vi.fn(),
			update: vi.fn(),
			list: vi.fn(),
			countByReferrerId: vi.fn(),
			convertPendingByReferredId: vi.fn().mockResolvedValue([]),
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
		grantCustomerRewardsService = {
			grantVisitCount: vi.fn().mockResolvedValue([]),
			grantForConvertedReferrals: vi.fn().mockResolvedValue([]),
		} as unknown as GrantCustomerRewardsService;
		transactionProvider = createFakeTransactionProvider();
		sut = new CreateAppointmentUseCase(
			appointmentsRepository,
			customersRepository,
			servicesRepository,
			usersRepository,
			referralsRepository,
			customerRewardsRepository,
			grantCustomerRewardsService,
			new CustomerRewardUsageService(),
			transactionProvider,
		);
	});

	it("registra atendimento calculando subtotal, total e data de retorno", async () => {
		vi.mocked(customersRepository.findActiveById).mockResolvedValue(
			activeCustomer,
		);
		vi.mocked(usersRepository.findById).mockResolvedValue(loggedUser);
		vi.mocked(servicesRepository.findActiveById).mockResolvedValue(
			activeService,
		);

		await sut.execute(TENANT_ID, {
			customerId: "customer-id",
			appointmentDate: "2026-10-17T14:30:00.000Z",
			loggedUserId: "user-id",
			discountAmount: 10,
			items: [{ serviceId: "service-id", price: 90 }],
		});

		expect(appointmentsRepository.saveWithItems).toHaveBeenCalledTimes(1);

		const [, appointment, items] =
			vi.mocked(appointmentsRepository.saveWithItems).mock.calls[0] ?? [];

		expect(appointment?.subtotal).toBe(90);
		expect(appointment?.discountAmount).toBe(10);
		expect(appointment?.total).toBe(80);
		expect(appointment?.userId).toBe("user-id");
		expect(items?.[0]?.returnDueDate).toBe("2026-11-16");
		expect(referralsRepository.convertPendingByReferredId).toHaveBeenCalledWith(
			TENANT_ID,
			"customer-id",
			new Date("2026-10-17T14:30:00.000Z"),
		);
	});

	it("não converte indicação quando não é o primeiro atendimento", async () => {
		vi.mocked(customersRepository.findActiveById).mockResolvedValue(
			activeCustomer,
		);
		vi.mocked(usersRepository.findById).mockResolvedValue(loggedUser);
		vi.mocked(servicesRepository.findActiveById).mockResolvedValue(
			activeService,
		);
		vi.mocked(appointmentsRepository.countByCustomerId).mockResolvedValue(2);

		await sut.execute(TENANT_ID, {
			customerId: "customer-id",
			appointmentDate: "2026-10-17T14:30:00.000Z",
			loggedUserId: "user-id",
			items: [{ serviceId: "service-id", price: 80 }],
		});

		expect(
			referralsRepository.convertPendingByReferredId,
		).not.toHaveBeenCalled();
	});

	it("usa o usuário logado quando nenhum profissional é informado", async () => {
		vi.mocked(customersRepository.findActiveById).mockResolvedValue(
			activeCustomer,
		);
		vi.mocked(usersRepository.findById).mockResolvedValue(loggedUser);
		vi.mocked(servicesRepository.findActiveById).mockResolvedValue(
			activeService,
		);

		await sut.execute(TENANT_ID, {
			customerId: "customer-id",
			appointmentDate: "2026-10-17T14:30:00.000Z",
			loggedUserId: "user-id",
			items: [{ serviceId: "service-id", price: 80 }],
		});

		const [, appointment] =
			vi.mocked(appointmentsRepository.saveWithItems).mock.calls[0] ?? [];
		expect(appointment?.userId).toBe("user-id");
	});

	it("lança erro quando o desconto é maior que o subtotal", async () => {
		vi.mocked(customersRepository.findActiveById).mockResolvedValue(
			activeCustomer,
		);
		vi.mocked(usersRepository.findById).mockResolvedValue(loggedUser);
		vi.mocked(servicesRepository.findActiveById).mockResolvedValue(
			activeService,
		);

		await expect(
			sut.execute(TENANT_ID, {
				customerId: "customer-id",
				appointmentDate: "2026-10-17T14:30:00.000Z",
				loggedUserId: "user-id",
				discountAmount: 100,
				items: [{ serviceId: "service-id", price: 80 }],
			}),
		).rejects.toThrow("O desconto não pode ser maior que o subtotal");

		expect(appointmentsRepository.saveWithItems).not.toHaveBeenCalled();
	});

	it("lança erro quando não há serviços", async () => {
		vi.mocked(customersRepository.findActiveById).mockResolvedValue(
			activeCustomer,
		);
		vi.mocked(usersRepository.findById).mockResolvedValue(loggedUser);

		await expect(
			sut.execute(TENANT_ID, {
				customerId: "customer-id",
				appointmentDate: "2026-10-17T14:30:00.000Z",
				loggedUserId: "user-id",
				items: [],
			}),
		).rejects.toThrow("Informe pelo menos um serviço");
	});

	it("aplica benefício disponível calculando o desconto", async () => {
		vi.mocked(customersRepository.findActiveById).mockResolvedValue(
			activeCustomer,
		);
		vi.mocked(usersRepository.findById).mockResolvedValue(loggedUser);
		vi.mocked(servicesRepository.findActiveById).mockResolvedValue(
			activeService,
		);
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

		await sut.execute(TENANT_ID, {
			customerId: "customer-id",
			appointmentDate: "2026-10-17T14:30:00.000Z",
			loggedUserId: "user-id",
			customerRewardId: "reward-id",
			discountAmount: 9,
			items: [{ serviceId: "service-id", price: 90 }],
		});

		const [, appointment] =
			vi.mocked(appointmentsRepository.saveWithItems).mock.calls[0] ?? [];
		expect(appointment?.discountAmount).toBe(9);
		expect(
			customerRewardsRepository.markAsUsedIfAvailable,
		).toHaveBeenCalledWith(
			TENANT_ID,
			expect.objectContaining({
				id: "reward-id",
				status: "USED",
				appointmentId: appointment?.id,
			}),
		);
	});

	it("lança erro quando o benefício já foi consumido por outra requisição", async () => {
		vi.mocked(customersRepository.findActiveById).mockResolvedValue(
			activeCustomer,
		);
		vi.mocked(usersRepository.findById).mockResolvedValue(loggedUser);
		vi.mocked(servicesRepository.findActiveById).mockResolvedValue(
			activeService,
		);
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

		vi.mocked(
			customerRewardsRepository.markAsUsedIfAvailable,
		).mockResolvedValue(false);

		await expect(
			sut.execute(TENANT_ID, {
				customerId: "customer-id",
				appointmentDate: "2026-10-17T14:30:00.000Z",
				loggedUserId: "user-id",
				customerRewardId: "reward-id",
				discountAmount: 9,
				items: [{ serviceId: "service-id", price: 90 }],
			}),
		).rejects.toThrow("O benefício não está disponível para uso");

		expect(grantCustomerRewardsService.grantVisitCount).not.toHaveBeenCalled();
	});

	it("lança erro quando o cliente não está ativo", async () => {
		vi.mocked(customersRepository.findActiveById).mockResolvedValue(null);

		await expect(
			sut.execute(TENANT_ID, {
				customerId: "customer-id",
				appointmentDate: "2026-10-17T14:30:00.000Z",
				loggedUserId: "user-id",
				items: [{ serviceId: "service-id", price: 80 }],
			}),
		).rejects.toThrow("Cliente não encontrado");
	});

	it("retorna os benefícios por visita e por indicação convertida no primeiro atendimento", async () => {
		const visitReward = { id: "visit-reward" } as GrantedRewardDTO;
		const referralReward = { id: "referral-reward" } as GrantedRewardDTO;
		vi.mocked(customersRepository.findActiveById).mockResolvedValue(
			activeCustomer,
		);
		vi.mocked(usersRepository.findById).mockResolvedValue(loggedUser);
		vi.mocked(servicesRepository.findActiveById).mockResolvedValue(
			activeService,
		);
		vi.mocked(grantCustomerRewardsService.grantVisitCount).mockResolvedValue([
			visitReward,
		]);
		vi.mocked(
			grantCustomerRewardsService.grantForConvertedReferrals,
		).mockResolvedValue([referralReward]);

		const result = await sut.execute(TENANT_ID, {
			customerId: "customer-id",
			appointmentDate: "2026-10-17T14:30:00.000Z",
			loggedUserId: "user-id",
			items: [{ serviceId: "service-id", price: 80 }],
		});

		expect(result.grantedRewards).toEqual([visitReward, referralReward]);
	});

	it("lê o benefício somente dentro da transação", async () => {
		vi.mocked(customersRepository.findActiveById).mockResolvedValue(
			activeCustomer,
		);
		vi.mocked(usersRepository.findById).mockResolvedValue(loggedUser);
		vi.mocked(servicesRepository.findActiveById).mockResolvedValue(
			activeService,
		);
		vi.mocked(transactionProvider.runInTransaction).mockRejectedValue(
			new Error("transação não iniciada"),
		);

		await expect(
			sut.execute(TENANT_ID, {
				customerId: "customer-id",
				appointmentDate: "2026-10-17T14:30:00.000Z",
				loggedUserId: "user-id",
				customerRewardId: "reward-id",
				items: [{ serviceId: "service-id", price: 90 }],
			}),
		).rejects.toThrow("transação não iniciada");

		expect(customerRewardsRepository.findDetailById).not.toHaveBeenCalled();
		expect(appointmentsRepository.saveWithItems).not.toHaveBeenCalled();
	});

	it("grava tudo dentro da transação", async () => {
		const activeDuringWrites: boolean[] = [];
		vi.mocked(customersRepository.findActiveById).mockResolvedValue(
			activeCustomer,
		);
		vi.mocked(usersRepository.findById).mockResolvedValue(loggedUser);
		vi.mocked(servicesRepository.findActiveById).mockResolvedValue(
			activeService,
		);
		vi.mocked(appointmentsRepository.saveWithItems).mockImplementation(
			async () => {
				activeDuringWrites.push(transactionProvider.isActive());
			},
		);
		vi.mocked(grantCustomerRewardsService.grantVisitCount).mockImplementation(
			async () => {
				activeDuringWrites.push(transactionProvider.isActive());
				return [];
			},
		);
		vi.mocked(
			referralsRepository.convertPendingByReferredId,
		).mockImplementation(async () => {
			activeDuringWrites.push(transactionProvider.isActive());
			return [];
		});
		vi.mocked(
			grantCustomerRewardsService.grantForConvertedReferrals,
		).mockImplementation(async () => {
			activeDuringWrites.push(transactionProvider.isActive());
			return [];
		});

		await sut.execute(TENANT_ID, {
			customerId: "customer-id",
			appointmentDate: "2026-10-17T14:30:00.000Z",
			loggedUserId: "user-id",
			items: [{ serviceId: "service-id", price: 80 }],
		});

		expect(activeDuringWrites).toEqual(Array(4).fill(true));
	});
});
