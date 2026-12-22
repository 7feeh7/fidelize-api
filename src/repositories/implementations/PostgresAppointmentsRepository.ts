import { Appointment } from "@/entities/Appointment";
import type { AppointmentItem } from "@/entities/AppointmentItem";
import type {
	AppointmentDetail,
	IAppointmentsRepository,
	ListAppointmentsParams,
	ListAppointmentsResult,
} from "../IAppointmentsRepository";
import { PostgresRepository } from "./PostgresRepository";

function mapRowToAppointment(row: Record<string, unknown>): Appointment {
	return new Appointment(
		{
			customerId: row.customer_id as string,
			userId: (row.user_id as string | null) ?? null,
			appointmentDate: new Date(row.appointment_date as string),
			subtotal: Number(row.subtotal),
			discountAmount: Number(row.discount_amount),
			total: Number(row.total),
			notes: (row.notes as string | null) ?? null,
		},
		row.id as string,
	);
}

export class PostgresAppointmentsRepository
	extends PostgresRepository
	implements IAppointmentsRepository
{
	async saveWithItems(
		tenantId: string,
		appointment: Appointment,
		items: AppointmentItem[],
	): Promise<void> {
		await this.runInTransaction(async () => {
			await this.connection("appointments").insert({
				tenant_id: tenantId,
				id: appointment.id,
				customer_id: appointment.customerId,
				user_id: appointment.userId,
				appointment_date: appointment.appointmentDate,
				subtotal: appointment.subtotal,
				discount_amount: appointment.discountAmount,
				total: appointment.total,
				notes: appointment.notes,
			});

			if (items.length > 0) {
				await this.connection("appointment_items").insert(
					items.map((item) => ({
						id: item.id,
						tenant_id: tenantId,
						appointment_id: appointment.id,
						service_id: item.serviceId,
						price: item.price,
						return_due_date: item.returnDueDate,
					})),
				);
			}
		});
	}

	async updateWithItems(
		tenantId: string,
		appointment: Appointment,
		items: AppointmentItem[],
	): Promise<void> {
		await this.runInTransaction(async () => {
			await this.connection("appointments")
				.where({ tenant_id: tenantId, id: appointment.id })
				.update({
					customer_id: appointment.customerId,
					user_id: appointment.userId,
					appointment_date: appointment.appointmentDate,
					subtotal: appointment.subtotal,
					discount_amount: appointment.discountAmount,
					total: appointment.total,
					notes: appointment.notes,
					updated_at: this.connection.fn.now(),
				});

			const existingRows = await this.connection("appointment_items")
				.where({ tenant_id: tenantId, appointment_id: appointment.id })
				.select("id", "service_id");
			const existingIdByServiceId = new Map(
				existingRows.map((row) => [row.service_id as string, row.id as string]),
			);
			const keptIds: string[] = [];

			for (const item of items) {
				const existingId = existingIdByServiceId.get(item.serviceId);

				if (existingId) {
					keptIds.push(existingId);
					await this.connection("appointment_items")
						.where({ tenant_id: tenantId, id: existingId })
						.update({
							price: item.price,
							return_due_date: item.returnDueDate,
						});
					continue;
				}

				await this.connection("appointment_items").insert({
					tenant_id: tenantId,
					id: item.id,
					appointment_id: appointment.id,
					service_id: item.serviceId,
					price: item.price,
					return_due_date: item.returnDueDate,
				});
			}

			const deleteQuery = this.connection("appointment_items").where({
				tenant_id: tenantId,
				appointment_id: appointment.id,
			});

			if (keptIds.length > 0) {
				deleteQuery.whereNotIn("id", keptIds);
			}

			await deleteQuery.delete();
		});
	}

	async findById(tenantId: string, id: string): Promise<Appointment | null> {
		const row = await this.connection("appointments")
			.where({ tenant_id: tenantId, id })
			.first();

		if (!row) {
			return null;
		}

		return mapRowToAppointment(row);
	}

	async findDetailById(
		tenantId: string,
		id: string,
	): Promise<AppointmentDetail | null> {
		const row = await this.connection("appointments as a")
			.leftJoin("customers as c", "c.id", "a.customer_id")
			.leftJoin("users as u", "u.id", "a.user_id")
			.where("a.tenant_id", tenantId)
			.where("a.id", id)
			.select("a.*", "c.name as customer_name", "u.name as user_name")
			.first();

		if (!row) {
			return null;
		}

		const itemRows = await this.connection("appointment_items as ai")
			.join("services as s", "s.id", "ai.service_id")
			.where("ai.tenant_id", tenantId)
			.where("ai.appointment_id", id)
			.select(
				"ai.id",
				"ai.service_id",
				"s.name as service_name",
				"ai.price",
				"ai.return_due_date",
			)
			.orderBy("s.name", "asc");

		return {
			id: row.id as string,
			customerId: row.customer_id as string,
			customerName: row.customer_name as string,
			userId: (row.user_id as string | null) ?? null,
			userName: (row.user_name as string | null) ?? null,
			appointmentDate: new Date(row.appointment_date as string),
			subtotal: Number(row.subtotal),
			discountAmount: Number(row.discount_amount),
			total: Number(row.total),
			notes: (row.notes as string | null) ?? null,
			items: itemRows.map((item) => ({
				id: item.id as string,
				serviceId: item.service_id as string,
				serviceName: item.service_name as string,
				price: Number(item.price),
				returnDueDate: (item.return_due_date as string | null) ?? null,
			})),
		};
	}

	async list(
		tenantId: string,
		{ page, perPage, customerId, startDate, endDate }: ListAppointmentsParams,
	): Promise<ListAppointmentsResult> {
		const buildQuery = () => {
			const query = this.connection("appointments as a")
				.join("customers as c", "c.id", "a.customer_id")
				.leftJoin("users as u", "u.id", "a.user_id")
				.where("a.tenant_id", tenantId);

			if (customerId) {
				query.where("a.customer_id", customerId);
			}

			if (startDate) {
				query.where("a.appointment_date", ">=", startDate);
			}

			if (endDate) {
				query.where("a.appointment_date", "<=", endDate);
			}

			return query;
		};

		const countRow = await buildQuery()
			.count<{ count: string }>("a.id as count")
			.first();
		const total = Number(countRow?.count ?? 0);

		const rows = await buildQuery()
			.select(
				"a.id",
				"a.customer_id",
				"c.name as customer_name",
				"a.user_id",
				"u.name as user_name",
				"a.appointment_date",
				"a.subtotal",
				"a.discount_amount",
				"a.total",
			)
			.orderBy("a.appointment_date", "desc")
			.limit(perPage)
			.offset((page - 1) * perPage);

		return {
			total,
			items: rows.map((row) => ({
				id: row.id as string,
				customerId: row.customer_id as string,
				customerName: row.customer_name as string,
				userId: (row.user_id as string | null) ?? null,
				userName: (row.user_name as string | null) ?? null,
				appointmentDate: new Date(row.appointment_date as string),
				subtotal: Number(row.subtotal),
				discountAmount: Number(row.discount_amount),
				total: Number(row.total),
			})),
		};
	}

	async countByCustomerId(
		tenantId: string,
		customerId: string,
	): Promise<number> {
		const row = await this.connection("appointments")
			.where({ tenant_id: tenantId, customer_id: customerId })
			.count<{ count: string }>("id as count")
			.first();

		return Number(row?.count ?? 0);
	}

	async getStatsByCustomerId(tenantId: string, customerId: string) {
		const row = await this.connection("appointments")
			.where({ tenant_id: tenantId, customer_id: customerId })
			.select(
				this.connection.raw("count(*)::int as total_visits"),
				this.connection.raw("coalesce(sum(total), 0) as total_spent"),
				this.connection.raw("max(appointment_date::date) as last_visit_date"),
			)
			.first();

		const lastVisitRaw = row?.last_visit_date as string | Date | null;

		return {
			totalVisits: Number(row?.total_visits ?? 0),
			totalSpent: Number(row?.total_spent ?? 0),
			lastVisitDate: lastVisitRaw
				? new Date(lastVisitRaw).toISOString().slice(0, 10)
				: null,
		};
	}
}
