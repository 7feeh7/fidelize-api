import type { Knex } from "knex";
import { describe, expect, it, vi } from "vitest";
import { Tenant } from "@/entities/Tenant";
import { ValidationError } from "@/errors/ValidationError";
import { PostgresTenantsRepository } from "./PostgresTenantsRepository";

function createRepositoryFailingWith(error: Error) {
	const connection = vi.fn(() => ({
		insert: vi.fn().mockRejectedValue(error),
	}));

	return new PostgresTenantsRepository(connection as unknown as Knex);
}

describe("PostgresTenantsRepository", () => {
	const tenant = new Tenant({ name: "Salão", slug: "salao", status: "TRIAL" });

	it("traduz a violação de unicidade quando dois cadastros disputam o slug", async () => {
		const sut = createRepositoryFailingWith(
			Object.assign(new Error("duplicate key"), { code: "23505" }),
		);

		await expect(sut.save(tenant)).rejects.toEqual(
			new ValidationError("O slug já está em uso"),
		);
	});

	it("propaga os demais erros do banco sem traduzir", async () => {
		const error = Object.assign(new Error("conexão perdida"), {
			code: "08006",
		});

		await expect(createRepositoryFailingWith(error).save(tenant)).rejects.toBe(
			error,
		);
	});
});
