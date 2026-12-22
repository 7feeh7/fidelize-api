import { beforeEach, describe, expect, it, vi } from "vitest";
import { Customer } from "@/entities/Customer";
import { Referral } from "@/entities/Referral";
import type { ICustomersRepository } from "@/repositories/ICustomersRepository";
import type { IReferralsRepository } from "@/repositories/IReferralsRepository";
import type { GrantCustomerRewardsService } from "@/services/GrantCustomerRewardsService";
import {
	createFakeTransactionProvider,
	type FakeTransactionProvider,
} from "@/test/createFakeTransactionProvider";
import { CreateReferralUseCase } from "./CreateReferralUseCase";

const TENANT_ID = "tenant-1";
const GRANTED_REWARD = {
	id: "reward-id",
	ruleName: "Indicado",
	rewardSummary: "10% de desconto",
	preview: "Ao ser indicado, o cliente ganha 10% de desconto",
};

describe("CreateReferralUseCase", () => {
	let referralsRepository: IReferralsRepository;
	let customersRepository: ICustomersRepository;
	let grantCustomerRewardsService: GrantCustomerRewardsService;
	let transactionProvider: FakeTransactionProvider;
	let sut: CreateReferralUseCase;

	const referrer = new Customer(
		{
			name: "Maria",
			phone: "11999990001",
			dateOfBirth: null,
			leadSource: "OUTRO",
		},
		"referrer-id",
	);

	const referred = new Customer(
		{
			name: "João",
			phone: "11999990002",
			dateOfBirth: null,
			leadSource: "INDICACAO",
		},
		"referred-id",
	);

	beforeEach(() => {
		referralsRepository = {
			save: vi.fn(),
			findByReferredId: vi.fn(),
			findById: vi.fn(),
			update: vi.fn(),
			list: vi.fn(),
			countByReferrerId: vi.fn(),
			convertPendingByReferredId: vi.fn(),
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
		grantCustomerRewardsService = {
			grantForNewReferral: vi.fn().mockResolvedValue([GRANTED_REWARD]),
		} as unknown as GrantCustomerRewardsService;
		transactionProvider = createFakeTransactionProvider();
		sut = new CreateReferralUseCase(
			referralsRepository,
			customersRepository,
			grantCustomerRewardsService,
			transactionProvider,
		);
	});

	it("registra indicação pendente quando dados são válidos", async () => {
		vi.mocked(referralsRepository.findByReferredId).mockResolvedValue(null);
		vi.mocked(customersRepository.findActiveById).mockImplementation(
			async (_tenantId: string, id: string) => {
				if (id === "referrer-id") {
					return referrer;
				}
				if (id === "referred-id") {
					return referred;
				}
				return null;
			},
		);

		const result = await sut.execute(TENANT_ID, {
			referrerId: "referrer-id",
			referredId: "referred-id",
		});

		expect(referralsRepository.save).toHaveBeenCalledTimes(1);
		const savedReferral = vi.mocked(referralsRepository.save).mock
			.calls[0]?.[1];
		expect(savedReferral).toBeInstanceOf(Referral);
		expect(savedReferral?.status).toBe("PENDING");
		expect(savedReferral?.referrerId).toBe("referrer-id");
		expect(savedReferral?.referredId).toBe("referred-id");
		expect(transactionProvider.runInTransaction).toHaveBeenCalledTimes(1);
		expect(
			grantCustomerRewardsService.grantForNewReferral,
		).toHaveBeenCalledWith(TENANT_ID, savedReferral);
		expect(result.grantedRewards).toEqual([GRANTED_REWARD]);
	});

	it("rejeita autoindicação", async () => {
		await expect(
			sut.execute(TENANT_ID, {
				referrerId: "same-id",
				referredId: "same-id",
			}),
		).rejects.toThrow("Indicador e indicado devem ser clientes diferentes");

		expect(referralsRepository.save).not.toHaveBeenCalled();
	});

	it("rejeita quando o cliente já foi indicado", async () => {
		vi.mocked(referralsRepository.findByReferredId).mockResolvedValue(
			new Referral({
				referrerId: "other",
				referredId: "referred-id",
				status: "PENDING",
				convertedAt: null,
			}),
		);

		await expect(
			sut.execute(TENANT_ID, {
				referrerId: "referrer-id",
				referredId: "referred-id",
			}),
		).rejects.toThrow("Este cliente já foi indicado");

		expect(referralsRepository.save).not.toHaveBeenCalled();
	});

	it.each([
		["referrer-id", "Indicador não encontrado"],
		["referred-id", "Cliente indicado não encontrado"],
	])("rejeita quando %s não está ativo", async (missingId, message) => {
		vi.mocked(referralsRepository.findByReferredId).mockResolvedValue(null);
		vi.mocked(customersRepository.findActiveById).mockImplementation(
			async (_tenantId: string, id: string) =>
				[referrer, referred].find(
					(customer) => customer.id === id && id !== missingId,
				) ?? null,
		);

		await expect(
			sut.execute(TENANT_ID, {
				referrerId: "referrer-id",
				referredId: "referred-id",
			}),
		).rejects.toThrow(message);

		expect(referralsRepository.save).not.toHaveBeenCalled();
	});

	it("grava tudo dentro da transação", async () => {
		const activeDuringWrites: boolean[] = [];
		vi.mocked(referralsRepository.findByReferredId).mockResolvedValue(null);
		vi.mocked(customersRepository.findActiveById).mockResolvedValue(referrer);
		vi.mocked(referralsRepository.save).mockImplementation(async () => {
			activeDuringWrites.push(transactionProvider.isActive());
		});
		vi.mocked(
			grantCustomerRewardsService.grantForNewReferral,
		).mockImplementation(async () => {
			activeDuringWrites.push(transactionProvider.isActive());
			return [];
		});

		await sut.execute(TENANT_ID, {
			referrerId: "referrer-id",
			referredId: "referred-id",
		});

		expect(activeDuringWrites).toEqual(Array(2).fill(true));
	});
});
