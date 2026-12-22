import { connection } from "@/database/connection";
import { KnexTransactionProvider } from "@/providers/implementations/KnexTransactionProvider";
import { PostgresMessageTemplatesRepository } from "@/repositories/implementations/PostgresMessageTemplatesRepository";
import { PostgresTenantsRepository } from "@/repositories/implementations/PostgresTenantsRepository";
import { CreateTenantController } from "./CreateTenantController";
import { CreateTenantUseCase } from "./CreateTenantUseCase";

const createTenantUseCase = new CreateTenantUseCase(
	new PostgresTenantsRepository(connection),
	new PostgresMessageTemplatesRepository(connection),
	new KnexTransactionProvider(connection),
);
const createTenantController = new CreateTenantController(createTenantUseCase);

export { createTenantController, createTenantUseCase };
