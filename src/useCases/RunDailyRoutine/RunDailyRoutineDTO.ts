import type { IExpireCustomerRewardsResponseDTO } from "../ExpireCustomerRewards/ExpireCustomerRewardsDTO";
import type { IGenerateBirthdaysResponseDTO } from "../GenerateBirthdays/GenerateBirthdaysDTO";
import type { IGenerateReturnRemindersResponseDTO } from "../GenerateReturnReminders/GenerateReturnRemindersDTO";

export interface TenantDailyRoutineResultDTO {
	tenantId: string;
	expireCustomerRewards: IExpireCustomerRewardsResponseDTO;
	returnReminders: IGenerateReturnRemindersResponseDTO;
	birthdays: IGenerateBirthdaysResponseDTO;
}

export interface IRunDailyRoutineResponseDTO {
	tenants: TenantDailyRoutineResultDTO[];
	failedTenantIds: string[];
}
