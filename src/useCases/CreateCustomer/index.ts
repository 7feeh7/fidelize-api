import { connection } from "@/database/connection";
import { KnexTransactionProvider } from "@/providers/implementations/KnexTransactionProvider";
import { PostgresCustomersRepository } from "@/repositories/implementations/PostgresCustomersRepository";
import { createGrantCustomerRewardsService } from "@/services/createGrantCustomerRewardsService";
import { createReferralUseCase } from "../CreateReferral";
import { CreateCustomerController } from "./CreateCustomerController";
import { CreateCustomerUseCase } from "./CreateCustomerUseCase";

const postgresCustomersRepository = new PostgresCustomersRepository(connection);

const createCustomerUseCase = new CreateCustomerUseCase(
	postgresCustomersRepository,
	createReferralUseCase,
	createGrantCustomerRewardsService(connection),
	new KnexTransactionProvider(connection),
);
const createCustomerController = new CreateCustomerController(
	createCustomerUseCase,
);

export { createCustomerController, createCustomerUseCase };
