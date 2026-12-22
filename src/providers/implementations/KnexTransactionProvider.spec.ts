import type { Knex } from "knex";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Appointment } from "@/entities/Appointment";
import { AppointmentItem } from "@/entities/AppointmentItem";
import { PostgresAppointmentsRepository } from "@/repositories/implementations/PostgresAppointmentsRepository";
import { PostgresCustomersRepository } from "@/repositories/implementations/PostgresCustomersRepository";
import { createCaptureKnex } from "@/test/createCaptureKnex";
import { KnexTransactionProvider } from "./KnexTransactionProvider";

const TENANT_ID = "tenant-1";

describe("KnexTransactionProvider", () => {
	let db: Knex;
	let statements: string[];
	let customersRepository: PostgresCustomersRepository;
	let sut: KnexTransactionProvider;

	function executedCommands(): string[] {
		return statements.map((sql) => sql.split(/[\s;]/)[0].toUpperCase());
	}

	beforeEach(() => {
		const capture = createCaptureKnex();
		db = capture.db;
		statements = capture.statements;
		customersRepository = new PostgresCustomersRepository(db);
		sut = new KnexTransactionProvider(db);
	});

	afterEach(async () => {
		await db.destroy();
	});

	it("confirma a transação e devolve o resultado do trabalho", async () => {
		const result = await sut.runInTransaction(async () => {
			await customersRepository.deactivate(TENANT_ID, "customer-id");
			return "resultado";
		});

		expect(result).toBe("resultado");
		expect(executedCommands()).toEqual(["BEGIN", "UPDATE", "COMMIT"]);
	});

	it("desfaz a transação e propaga o erro original", async () => {
		const error = new Error("falha no trabalho");

		await expect(
			sut.runInTransaction(async () => {
				await customersRepository.deactivate(TENANT_ID, "customer-id");
				throw error;
			}),
		).rejects.toBe(error);

		expect(executedCommands()).toEqual(["BEGIN", "UPDATE", "ROLLBACK"]);
	});

	it("reutiliza a transação em andamento em chamada aninhada de outra instância", async () => {
		const otherProvider = new KnexTransactionProvider(db);

		await sut.runInTransaction(async () => {
			await otherProvider.runInTransaction(() =>
				customersRepository.deactivate(TENANT_ID, "customer-id"),
			);
			await customersRepository.deactivate(TENANT_ID, "other-id");
		});

		expect(executedCommands()).toEqual(["BEGIN", "UPDATE", "UPDATE", "COMMIT"]);
	});

	it("desfaz a transação externa quando a chamada aninhada falha", async () => {
		const error = new Error("falha na chamada aninhada");

		await expect(
			sut.runInTransaction(async () => {
				await customersRepository.deactivate(TENANT_ID, "customer-id");
				await sut.runInTransaction(async () => {
					throw error;
				});
			}),
		).rejects.toBe(error);

		expect(executedCommands()).toEqual(["BEGIN", "UPDATE", "ROLLBACK"]);
	});

	it("executa na transação ativa as queries de repositório criado com outra conexão", async () => {
		const outside = createCaptureKnex();
		const outsideRepository = new PostgresCustomersRepository(outside.db);

		await sut.runInTransaction(() =>
			outsideRepository.deactivate(TENANT_ID, "customer-id"),
		);

		expect(executedCommands()).toEqual(["BEGIN", "UPDATE", "COMMIT"]);
		expect(outside.statements).toEqual([]);
		await outside.db.destroy();
	});

	it("não abre transação própria ao gravar atendimento com itens dentro de outra", async () => {
		const appointment = new Appointment({
			customerId: "customer-id",
			userId: "user-id",
			appointmentDate: new Date("2026-01-15T12:00:00.000Z"),
			subtotal: 50,
			discountAmount: 0,
			total: 50,
			notes: null,
		});
		const items = [
			new AppointmentItem({
				serviceId: "service-id",
				price: 50,
				returnDueDate: null,
			}),
		];

		await sut.runInTransaction(() =>
			new PostgresAppointmentsRepository(db).saveWithItems(
				TENANT_ID,
				appointment,
				items,
			),
		);

		expect(executedCommands()).toEqual(["BEGIN", "INSERT", "INSERT", "COMMIT"]);
	});

	it("volta a usar a conexão do construtor depois da transação", async () => {
		await sut.runInTransaction(async () => undefined);
		await customersRepository.deactivate(TENANT_ID, "customer-id");

		expect(executedCommands()).toEqual(["BEGIN", "COMMIT", "UPDATE"]);
	});

	it("isola transações concorrentes", async () => {
		const other = createCaptureKnex();
		const otherProvider = new KnexTransactionProvider(other.db);

		await Promise.all([
			sut.runInTransaction(() =>
				customersRepository.deactivate(TENANT_ID, "customer-id"),
			),
			otherProvider.runInTransaction(() =>
				customersRepository.findActiveById(TENANT_ID, "customer-id"),
			),
		]);

		expect(executedCommands()).toEqual(["BEGIN", "UPDATE", "COMMIT"]);
		expect(other.statements).toHaveLength(3);
		expect(other.statements[1]).toMatch(/^select/i);
		await other.db.destroy();
	});
});
