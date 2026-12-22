import { beforeEach, describe, expect, it, vi } from "vitest";
import { Customer } from "@/entities/Customer";
import type { ICustomersRepository } from "@/repositories/ICustomersRepository";
import type { GrantCustomerRewardsService } from "@/services/GrantCustomerRewardsService";
import {
	createFakeTransactionProvider,
	type FakeTransactionProvider,
} from "@/test/createFakeTransactionProvider";
import type { CreateReferralUseCase } from "../CreateReferral/CreateReferralUseCase";
import { CreateCustomerUseCase } from "./CreateCustomerUseCase";

const TENANT_ID = "tenant-1";

describe("CreateCustomerUseCase", () => {
	let customersRepository: ICustomersRepository;
	let createReferralUseCase: CreateReferralUseCase;
	let transactionProvider: FakeTransactionProvider;
	let grantCustomerRewardsService: GrantCustomerRewardsService;
	let sut: CreateCustomerUseCase;

	beforeEach(() => {
		customersRepository = {
			findByPhone: vi.fn(),
			findActiveById: vi.fn(),
			findActiveProfileById: vi.fn(),
			save: vi.fn(),
			list: vi.fn(),
			update: vi.fn(),
			deactivate: vi.fn(),
		};
		createReferralUseCase = {
			execute: vi.fn().mockResolvedValue({ grantedRewards: [] }),
		} as unknown as CreateReferralUseCase;
		grantCustomerRewardsService = {
			grantFirstVisit: vi.fn().mockResolvedValue([
				{
					id: "reward-id",
					ruleName: "Boas-vindas",
					rewardSummary: "10% de desconto",
					preview: "Na primeira visita, o cliente ganha 10% de desconto",
				},
			]),
		} as unknown as GrantCustomerRewardsService;
		transactionProvider = createFakeTransactionProvider();
		sut = new CreateCustomerUseCase(
			customersRepository,
			createReferralUseCase,
			grantCustomerRewardsService,
			transactionProvider,
		);
	});

	it("persiste novo cliente quando o telefone está disponível", async () => {
		const request = {
			name: "João Souza",
			phone: "11999998888",
			dateOfBirth: "1990-05-15",
			leadSource: "INSTAGRAM" as const,
		};

		vi.mocked(customersRepository.findByPhone).mockResolvedValue(null);

		const result = await sut.execute(TENANT_ID, request);

		expect(customersRepository.findByPhone).toHaveBeenCalledWith(
			TENANT_ID,
			"11999998888",
		);
		expect(transactionProvider.runInTransaction).toHaveBeenCalledTimes(1);
		expect(customersRepository.save).toHaveBeenCalledTimes(1);
		const savedCustomer = vi.mocked(customersRepository.save).mock
			.calls[0]?.[1];
		expect(savedCustomer).toBeInstanceOf(Customer);
		expect(savedCustomer?.name).toBe("João Souza");
		expect(savedCustomer?.phone).toBe("11999998888");
		expect(savedCustomer?.dateOfBirth).toBe("1990-05-15");
		expect(savedCustomer?.leadSource).toBe("INSTAGRAM");
		expect(result.grantedRewards).toHaveLength(1);
		expect(createReferralUseCase.execute).not.toHaveBeenCalled();
	});

	it("cria indicação quando a origem é indicação", async () => {
		vi.mocked(customersRepository.findByPhone).mockResolvedValue(null);

		await sut.execute(TENANT_ID, {
			name: "Ana Lima",
			phone: "21988887777",
			leadSource: "INDICACAO",
			referrerId: "referrer-id",
		});

		expect(createReferralUseCase.execute).toHaveBeenCalledWith(TENANT_ID, {
			referrerId: "referrer-id",
			referredId: expect.any(String),
		});
	});

	it("não concede FIRST_VISIT quando o cliente já existia no salão", async () => {
		vi.mocked(customersRepository.findByPhone).mockResolvedValue(null);

		const result = await sut.execute(TENANT_ID, {
			name: "João Souza",
			phone: "11999998888",
			leadSource: "PANFLETO",
			isExistingCustomer: true,
		});

		expect(grantCustomerRewardsService.grantFirstVisit).not.toHaveBeenCalled();
		expect(result.grantedRewards).toEqual([]);
	});

	it("persiste cliente sem data de nascimento quando não informada", async () => {
		vi.mocked(customersRepository.findByPhone).mockResolvedValue(null);

		await sut.execute(TENANT_ID, {
			name: "Ana Lima",
			phone: "21988887777",
			leadSource: "INDICACAO",
			referrerId: "referrer-id",
		});

		expect(customersRepository.save).toHaveBeenCalledTimes(1);
		const savedCustomer = vi.mocked(customersRepository.save).mock
			.calls[0]?.[1];
		expect(savedCustomer).toBeInstanceOf(Customer);
		expect(savedCustomer?.dateOfBirth).toBeNull();
	});

	it("exige indicador quando a origem é indicação", async () => {
		await expect(
			sut.execute(TENANT_ID, {
				name: "Ana Lima",
				phone: "21988887777",
				leadSource: "INDICACAO",
			}),
		).rejects.toThrow("Informe quem indicou o cliente");

		expect(transactionProvider.runInTransaction).not.toHaveBeenCalled();
	});

	it("lança erro quando o telefone já está cadastrado", async () => {
		const existingCustomer = new Customer(
			{
				name: "Cliente existente",
				phone: "11999998888",
				dateOfBirth: null,
				leadSource: "OUTRO",
			},
			"existing-id",
		);

		vi.mocked(customersRepository.findByPhone).mockResolvedValue(
			existingCustomer,
		);

		await expect(
			sut.execute(TENANT_ID, {
				name: "João Souza",
				phone: "11999998888",
				leadSource: "PANFLETO",
			}),
		).rejects.toThrow("O cliente já existe");

		expect(transactionProvider.runInTransaction).not.toHaveBeenCalled();
	});

	it("lança erro quando a origem do lead é inválida", async () => {
		await expect(
			sut.execute(TENANT_ID, {
				name: "João Souza",
				phone: "11999998888",
				leadSource: "FACEBOOK" as "INSTAGRAM",
			}),
		).rejects.toThrow("Origem do lead inválida");

		expect(customersRepository.findByPhone).not.toHaveBeenCalled();
		expect(transactionProvider.runInTransaction).not.toHaveBeenCalled();
	});

	it("grava tudo dentro da transação", async () => {
		const activeDuringWrites: boolean[] = [];
		vi.mocked(customersRepository.findByPhone).mockResolvedValue(null);
		vi.mocked(customersRepository.save).mockImplementation(async () => {
			activeDuringWrites.push(transactionProvider.isActive());
		});
		vi.mocked(createReferralUseCase.execute).mockImplementation(async () => {
			activeDuringWrites.push(transactionProvider.isActive());
			return { grantedRewards: [] };
		});
		vi.mocked(grantCustomerRewardsService.grantFirstVisit).mockImplementation(
			async () => {
				activeDuringWrites.push(transactionProvider.isActive());
				return [];
			},
		);

		await sut.execute(TENANT_ID, {
			name: "Ana Lima",
			phone: "21988887777",
			leadSource: "INDICACAO",
			referrerId: "referrer-id",
		});

		expect(activeDuringWrites).toEqual(Array(3).fill(true));
	});
});
