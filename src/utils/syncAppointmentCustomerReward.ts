import { ValidationError } from "@/errors/ValidationError";
import type {
	CustomerRewardListItem,
	ICustomerRewardsRepository,
} from "@/repositories/ICustomerRewardsRepository";
import type { CustomerRewardUsageService } from "@/services/CustomerRewardUsageService";

export async function syncAppointmentCustomerReward(params: {
	tenantId: string;
	appointmentId: string;
	previousReward: CustomerRewardListItem | null;
	nextReward: CustomerRewardListItem | null;
	customerRewardsRepository: ICustomerRewardsRepository;
	rewardUsageService: CustomerRewardUsageService;
	now: Date;
}): Promise<void> {
	const previousId = params.previousReward?.reward.id ?? null;
	const nextId = params.nextReward?.reward.id ?? null;

	if (previousId && previousId !== nextId && params.previousReward) {
		params.rewardUsageService.releaseFromAppointment(
			params.previousReward.reward,
			params.now,
		);
		await params.customerRewardsRepository.update(
			params.tenantId,
			params.previousReward.reward,
		);
	}

	if (nextId && nextId !== previousId && params.nextReward) {
		params.rewardUsageService.markAsUsed(
			params.nextReward.reward,
			params.appointmentId,
			params.now,
		);
		const consumed =
			await params.customerRewardsRepository.markAsUsedIfAvailable(
				params.tenantId,
				params.nextReward.reward,
			);

		if (!consumed) {
			throw new ValidationError("O benefício não está disponível para uso");
		}
	}
}
