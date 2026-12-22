import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_MESSAGE_TEMPLATES } from "@/config/defaultMessageTemplates";
import { Tenant } from "@/entities/Tenant";
import { ValidationError } from "@/errors/ValidationError";
import type { IMessageTemplatesRepository } from "@/repositories/IMessageTemplatesRepository";
import {
	type ITenantsRepository,
	SLUG_IN_USE_MESSAGE,
} from "@/repositories/ITenantsRepository";
import {
	createFakeTransactionProvider,
	type FakeTransactionProvider,
} from "@/test/createFakeTransactionProvider";
import { CreateTenantUseCase } from "./CreateTenantUseCase";

describe("CreateTenantUseCase", () => {
	let tenantsRepository: ITenantsRepository;
	let messageTemplatesRepository: IMessageTemplatesRepository;
	let transactionProvider: FakeTransactionProvider;
	let sut: CreateTenantUseCase;

	beforeEach(() => {
		tenantsRepository = {
			save: vi.fn(),
			findById: vi.fn(),
			findBySlug: vi.fn().mockResolvedValue(null),
			listWithAccess: vi.fn(),
		};
		messageTemplatesRepository = {
			save: vi.fn(),
			findById: vi.fn(),
			findActiveAutomaticByType: vi.fn(),
			listAll: vi.fn(),
			update: vi.fn(),
			setActive: vi.fn(),
			deactivateActiveByAutomaticType: vi.fn(),
		};
		transactionProvider = createFakeTransactionProvider();
		sut = new CreateTenantUseCase(
			tenantsRepository,
			messageTemplatesRepository,
			transactionProvider,
		);
	});

	it("cria o negócio em TRIAL e os modelos padrão na mesma transação", async () => {
		const result = await sut.execute({
			name: " Barbearia do Zé ",
			slug: "barbearia-do-ze",
		});

		expect(transactionProvider.runInTransaction).toHaveBeenCalledTimes(1);
		expect(tenantsRepository.save).toHaveBeenCalledTimes(1);

		const saved = vi.mocked(tenantsRepository.save).mock
			.calls[0]?.[0] as Tenant;
		expect(saved).toBeInstanceOf(Tenant);
		expect(saved.name).toBe("Barbearia do Zé");
		expect(saved.slug).toBe("barbearia-do-ze");
		expect(saved.status).toBe("TRIAL");
		expect(result).toEqual({ id: saved.id });

		expect(messageTemplatesRepository.save).toHaveBeenCalledTimes(
			DEFAULT_MESSAGE_TEMPLATES.length,
		);
		const savedTemplates = vi.mocked(messageTemplatesRepository.save).mock
			.calls;
		for (const call of savedTemplates) {
			expect(call[0]).toBe(saved.id);
			expect(call[1].active).toBe(true);
		}
		expect(savedTemplates.map((call) => call[1].type)).toEqual([
			"RETURN_REMINDER",
			"BIRTHDAY",
		]);
	});

	it("rejeita slug já usado", async () => {
		vi.mocked(tenantsRepository.findBySlug).mockResolvedValue(
			new Tenant({ name: "Outro", slug: "salao", status: "ACTIVE" }),
		);

		await expect(sut.execute({ name: "Salão", slug: "salao" })).rejects.toThrow(
			"O slug já está em uso",
		);

		expect(transactionProvider.runInTransaction).not.toHaveBeenCalled();
	});

	it("não cria modelos quando salvar o negócio falha", async () => {
		vi.mocked(tenantsRepository.save).mockRejectedValue(
			new ValidationError(SLUG_IN_USE_MESSAGE),
		);

		await expect(sut.execute({ name: "Salão", slug: "salao" })).rejects.toThrow(
			SLUG_IN_USE_MESSAGE,
		);

		expect(messageTemplatesRepository.save).not.toHaveBeenCalled();
	});

	it.each(["", "Com Espaco", "MAIUSCULA", "acento-é", "-inicio", "fim-"])(
		"rejeita slug inválido: %s",
		async (slug) => {
			await expect(sut.execute({ name: "Salão", slug })).rejects.toThrow(
				"Slug inválido",
			);
		},
	);

	it("rejeita nome vazio", async () => {
		await expect(sut.execute({ name: "  ", slug: "salao" })).rejects.toThrow(
			"Nome do negócio inválido",
		);
	});

	it("grava tudo dentro da transação", async () => {
		const activeDuringWrites: boolean[] = [];
		vi.mocked(tenantsRepository.save).mockImplementation(async () => {
			activeDuringWrites.push(transactionProvider.isActive());
		});
		vi.mocked(messageTemplatesRepository.save).mockImplementation(async () => {
			activeDuringWrites.push(transactionProvider.isActive());
		});

		await sut.execute({ name: "Salão", slug: "salao" });

		expect(activeDuringWrites).toEqual(
			Array(1 + DEFAULT_MESSAGE_TEMPLATES.length).fill(true),
		);
	});
});
