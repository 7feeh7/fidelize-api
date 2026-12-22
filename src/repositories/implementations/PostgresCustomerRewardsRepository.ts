import type { Knex } from "knex";
import {
	CustomerReward,
	type CustomerRewardStatus,
} from "@/entities/CustomerReward";
import type {
	CustomerRewardListItem,
	ICustomerRewardsRepository,
} from "../ICustomerRewardsRepository";
import { PostgresRepository } from "./PostgresRepository";

const NULL_REFERRAL_SENTINEL = "00000000-0000-0000-0000-000000000000";

function mapRowToListItem(
	row: Record<string, unknown>,
): CustomerRewardListItem {
	return {
		reward: mapRowToCustomerReward(row),
		ruleName: row.rule_name as string,
		triggerType: row.trigger_type as string,
		visitCount: (row.visit_count as number | null) ?? null,
		rewardType: row.reward_type as string,
		rewardValue: row.reward_value == null ? null : Number(row.reward_value),
		freeServiceId: (row.free_service_id as string | null) ?? null,
		freeServiceName: (row.free_service_name as string | null) ?? null,
		validDays: (row.valid_days as number | null) ?? null,
	};
}

function mapRowToCustomerReward(row: Record<string, unknown>): CustomerReward {
	return new CustomerReward(
		{
			customerId: row.customer_id as string,
			loyaltyRuleId: row.loyalty_rule_id as string,
			referralId: (row.referral_id as string | null) ?? null,
			appointmentId: (row.appointment_id as string | null) ?? null,
			grantYear: (row.grant_year as number | null) ?? null,
			status: row.status as CustomerRewardStatus,
			grantedAt: new Date(row.granted_at as string),
			expiresAt: row.expires_at ? new Date(row.expires_at as string) : null,
			usedAt: row.used_at ? new Date(row.used_at as string) : null,
		},
		row.id as string,
	);
}

export class PostgresCustomerRewardsRepository
	extends PostgresRepository
	implements ICustomerRewardsRepository
{
	async save(tenantId: string, reward: CustomerReward): Promise<void> {
		await this.connection("customer_rewards").insert({
			tenant_id: tenantId,
			id: reward.id,
			customer_id: reward.customerId,
			loyalty_rule_id: reward.loyaltyRuleId,
			referral_id: reward.referralId,
			appointment_id: reward.appointmentId,
			grant_year: reward.grantYear,
			status: reward.status,
			granted_at: reward.grantedAt,
			expires_at: reward.expiresAt,
			used_at: reward.usedAt,
		});
	}

	async existsByGrantKey(
		tenantId: string,
		customerId: string,
		loyaltyRuleId: string,
		referralId: string | null,
	): Promise<boolean> {
		const row = await this.connection("customer_rewards")
			.where({
				tenant_id: tenantId,
				customer_id: customerId,
				loyalty_rule_id: loyaltyRuleId,
			})
			.whereRaw("COALESCE(referral_id, ?::uuid) = COALESCE(?, ?::uuid)", [
				NULL_REFERRAL_SENTINEL,
				referralId,
				NULL_REFERRAL_SENTINEL,
			])
			.first();

		return Boolean(row);
	}

	async existsBirthdayGrantForYear(
		tenantId: string,
		customerId: string,
		loyaltyRuleId: string,
		grantYear: number,
	): Promise<boolean> {
		const row = await this.connection("customer_rewards")
			.where({
				tenant_id: tenantId,
				customer_id: customerId,
				loyalty_rule_id: loyaltyRuleId,
				grant_year: grantYear,
			})
			.first();

		return Boolean(row);
	}

	async findById(tenantId: string, id: string): Promise<CustomerReward | null> {
		const row = await this.connection("customer_rewards")
			.where({ tenant_id: tenantId, id })
			.first();

		if (!row) {
			return null;
		}

		return mapRowToCustomerReward(row);
	}

	private buildDetailFromQuery(tenantId: string) {
		return this.connection("customer_rewards as cr")
			.join("loyalty_rules as lr", "lr.id", "cr.loyalty_rule_id")
			.leftJoin("services", "services.id", "lr.free_service_id")
			.where("cr.tenant_id", tenantId);
	}

	private buildDetailQuery(tenantId: string) {
		return this.buildDetailFromQuery(tenantId).select(
			"cr.*",
			"lr.name as rule_name",
			"lr.trigger_type",
			"lr.visit_count",
			"lr.reward_type",
			"lr.reward_value",
			"lr.valid_days",
			"lr.free_service_id",
			this.connection.raw("services.name as free_service_name"),
		);
	}

	async findDetailById(
		tenantId: string,
		id: string,
	): Promise<CustomerRewardListItem | null> {
		const row = await this.buildDetailQuery(tenantId)
			.where("cr.id", id)
			.first();

		if (!row) {
			return null;
		}

		return mapRowToListItem(row);
	}

	async findUsedDetailByAppointmentId(
		tenantId: string,
		appointmentId: string,
	): Promise<CustomerRewardListItem | null> {
		const row = await this.buildDetailQuery(tenantId)
			.where("cr.appointment_id", appointmentId)
			.where("cr.status", "USED")
			.first();

		if (!row) {
			return null;
		}

		return mapRowToListItem(row);
	}

	async expireAvailablePastDue(
		tenantId: string,
		referenceDate: Date,
	): Promise<number> {
		return this.connection("customer_rewards")
			.where({ tenant_id: tenantId, status: "AVAILABLE" })
			.whereNotNull("expires_at")
			.where("expires_at", "<", referenceDate)
			.update({
				status: "EXPIRED",
				updated_at: this.connection.fn.now(),
			});
	}

	async findSoonestExpiringAvailable(
		tenantId: string,
		customerId: string,
	): Promise<CustomerRewardListItem | null> {
		const row = await this.buildDetailQuery(tenantId)
			.where("cr.customer_id", customerId)
			.where("cr.status", "AVAILABLE")
			.orderByRaw("cr.expires_at ASC NULLS LAST")
			.orderBy("cr.granted_at", "asc")
			.first();

		if (!row) {
			return null;
		}

		return mapRowToListItem(row);
	}

	async listByCustomerId(
		tenantId: string,
		{
			customerId,
			status,
			page,
			perPage,
		}: {
			customerId: string;
			status?: CustomerRewardStatus;
			page?: number;
			perPage?: number;
		},
	) {
		const applyCustomerFilters = (query: Knex.QueryBuilder) => {
			query.where("cr.customer_id", customerId);

			if (status) {
				query.where("cr.status", status);
			}

			return query;
		};

		const countRow = await applyCustomerFilters(
			this.buildDetailFromQuery(tenantId),
		)
			.count<{ count: string }>("cr.id as count")
			.first();
		const total = Number(countRow?.count ?? 0);

		let rowsQuery = applyCustomerFilters(
			this.buildDetailQuery(tenantId),
		).orderBy("cr.granted_at", "desc");

		if (page != null && perPage != null) {
			rowsQuery = rowsQuery.limit(perPage).offset((page - 1) * perPage);
		}

		const rows = await rowsQuery;

		return {
			total,
			items: rows.map((row: Record<string, unknown>) => mapRowToListItem(row)),
		};
	}

	async listAvailableExpiringWithinDays(
		tenantId: string,
		customerId: string,
		referenceDate: Date,
		withinDays: number,
	): Promise<CustomerRewardListItem[]> {
		const expiresUntil = new Date(referenceDate);
		expiresUntil.setUTCDate(expiresUntil.getUTCDate() + withinDays);

		const rows = await this.buildDetailQuery(tenantId)
			.where("cr.customer_id", customerId)
			.where("cr.status", "AVAILABLE")
			.whereNotNull("cr.expires_at")
			.where("cr.expires_at", ">=", referenceDate)
			.where("cr.expires_at", "<=", expiresUntil)
			.orderBy("cr.expires_at", "asc");

		return rows.map((row) => mapRowToListItem(row));
	}

	async update(tenantId: string, reward: CustomerReward): Promise<void> {
		await this.connection("customer_rewards")
			.where({ tenant_id: tenantId, id: reward.id })
			.update({
				status: reward.status,
				appointment_id: reward.appointmentId,
				used_at: reward.usedAt,
				expires_at: reward.expiresAt,
				updated_at: this.connection.fn.now(),
			});
	}

	async markAsUsedIfAvailable(
		tenantId: string,
		reward: CustomerReward,
	): Promise<boolean> {
		const affectedRows = await this.connection("customer_rewards")
			.where({ tenant_id: tenantId, id: reward.id, status: "AVAILABLE" })
			.update({
				status: "USED",
				appointment_id: reward.appointmentId,
				used_at: reward.usedAt,
				updated_at: this.connection.fn.now(),
			});

		return affectedRows === 1;
	}
}
