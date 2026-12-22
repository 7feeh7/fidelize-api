import { connection } from "@/database/connection";
import { PostgresCustomerRewardsRepository } from "@/repositories/implementations/PostgresCustomerRewardsRepository";
import { ExpireCustomerRewardsUseCase } from "./ExpireCustomerRewardsUseCase";

const postgresCustomerRewardsRepository = new PostgresCustomerRewardsRepository(
	connection,
);

const expireCustomerRewardsUseCase = new ExpireCustomerRewardsUseCase(
	postgresCustomerRewardsRepository,
);

export { expireCustomerRewardsUseCase };
