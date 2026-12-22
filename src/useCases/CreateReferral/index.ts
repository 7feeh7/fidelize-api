import { connection } from "@/database/connection";
import { KnexTransactionProvider } from "@/providers/implementations/KnexTransactionProvider";
import { PostgresCustomersRepository } from "@/repositories/implementations/PostgresCustomersRepository";
import { PostgresReferralsRepository } from "@/repositories/implementations/PostgresReferralsRepository";
import { createGrantCustomerRewardsService } from "@/services/createGrantCustomerRewardsService";
import { CreateReferralController } from "./CreateReferralController";
import { CreateReferralUseCase } from "./CreateReferralUseCase";

const createReferralUseCase = new CreateReferralUseCase(
	new PostgresReferralsRepository(connection),
	new PostgresCustomersRepository(connection),
	createGrantCustomerRewardsService(connection),
	new KnexTransactionProvider(connection),
);
const createReferralController = new CreateReferralController(
	createReferralUseCase,
);

export { createReferralController, createReferralUseCase };
