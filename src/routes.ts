import { Router } from "express";
import { ensureAuthenticated, ensureRole } from "./middlewares";
import { authenticateUserController } from "./useCases/AuthenticateUser";
import { cancelCustomerRewardController } from "./useCases/CancelCustomerReward";
import { cancelMessageController } from "./useCases/CancelMessage";
import { cancelReferralController } from "./useCases/CancelReferral";
import { createAppointmentController } from "./useCases/CreateAppointment";
import { createCustomerController } from "./useCases/CreateCustomer";
import { createCustomerMessageController } from "./useCases/CreateCustomerMessage";
import { createLoyaltyRuleController } from "./useCases/CreateLoyaltyRule";
import { createMessageTemplateController } from "./useCases/CreateMessageTemplate";
import { createReferralController } from "./useCases/CreateReferral";
import { createServiceController } from "./useCases/CreateService";
import { createTenantController } from "./useCases/CreateTenant";
import { createUserController } from "./useCases/CreateUser";
import { deactivateCustomerController } from "./useCases/DeactivateCustomer";
import { deactivateServiceController } from "./useCases/DeactivateService";
import { getAppointmentController } from "./useCases/GetAppointment";
import { getCustomerReturnSummaryController } from "./useCases/GetCustomerReturnSummary";
import { getCustomerSummaryController } from "./useCases/GetCustomerSummary";
import { getIndicatorsController } from "./useCases/GetIndicators";
import { getLoyaltyRuleController } from "./useCases/GetLoyaltyRule";
import { getMeController } from "./useCases/GetMe";
import { getMessagePendingCountController } from "./useCases/GetMessagePendingCount";
import { getMessageTemplateController } from "./useCases/GetMessageTemplate";
import { getMessageWhatsAppLinkController } from "./useCases/GetMessageWhatsAppLink";
import { grantManualCustomerRewardController } from "./useCases/GrantManualCustomerReward";
import { listAppointmentsController } from "./useCases/ListAppointments";
import { listCustomerRewardsController } from "./useCases/ListCustomerRewards";
import { listCustomersController } from "./useCases/ListCustomers";
import { listLoyaltyRulesController } from "./useCases/ListLoyaltyRules";
import { listMessagesController } from "./useCases/ListMessages";
import { listMessageTemplatesController } from "./useCases/ListMessageTemplates";
import { listMonthlyBirthdaysController } from "./useCases/ListMonthlyBirthdays";
import { listOverdueReturnsController } from "./useCases/ListOverdueReturns";
import { listReferralsController } from "./useCases/ListReferrals";
import { listServicesController } from "./useCases/ListServices";
import { listUsersController } from "./useCases/ListUsers";
import { markMessageSentController } from "./useCases/MarkMessageSent";
import { previewMessageTemplateController } from "./useCases/PreviewMessageTemplate";
import { setLoyaltyRuleActiveController } from "./useCases/SetLoyaltyRuleActive";
import { setMessageTemplateActiveController } from "./useCases/SetMessageTemplateActive";
import { updateAppointmentController } from "./useCases/UpdateAppointment";
import { updateCustomerController } from "./useCases/UpdateCustomer";
import { updateLoyaltyRuleController } from "./useCases/UpdateLoyaltyRule";
import { updateMessageContentController } from "./useCases/UpdateMessageContent";
import { updateMessageTemplateController } from "./useCases/UpdateMessageTemplate";
import { updateServiceController } from "./useCases/UpdateService";
import { updateUserController } from "./useCases/UpdateUser";

const router = Router();

router.post("/login", (request, response) => {
	return authenticateUserController.handle(request, response);
});

router.use(ensureAuthenticated);

router.get("/me", (request, response) => {
	return getMeController.handle(request, response);
});

router.get("/indicators", (request, response) => {
	return getIndicatorsController.handle(request, response);
});

router.get("/overdue-returns", (request, response) => {
	return listOverdueReturnsController.handle(request, response);
});

router.post("/tenants", ensureRole("PLATFORM_ADMIN"), (request, response) => {
	return createTenantController.handle(request, response);
});

router.post("/users", ensureRole("PLATFORM_ADMIN"), (request, response) => {
	return createUserController.handle(request, response);
});

router.get("/users", (request, response) => {
	return listUsersController.handle(request, response);
});

router.patch("/users/:id", (request, response) => {
	return updateUserController.handle(request, response);
});

router.get("/appointments", (request, response) => {
	return listAppointmentsController.handle(request, response);
});

router.post("/appointments", (request, response) => {
	return createAppointmentController.handle(request, response);
});

router.get("/appointments/:id", (request, response) => {
	return getAppointmentController.handle(request, response);
});

router.patch("/appointments/:id", (request, response) => {
	return updateAppointmentController.handle(request, response);
});

router.get("/customers", (request, response) => {
	return listCustomersController.handle(request, response);
});

router.get("/customers/birthdays", (request, response) => {
	return listMonthlyBirthdaysController.handle(request, response);
});

router.post("/customers", (request, response) => {
	return createCustomerController.handle(request, response);
});

router.get("/customers/:customerId/summary", (request, response) => {
	return getCustomerSummaryController.handle(request, response);
});

router.get("/customers/:customerId/rewards", (request, response) => {
	return listCustomerRewardsController.handle(request, response);
});

router.get("/customers/:customerId/return-summary", (request, response) => {
	return getCustomerReturnSummaryController.handle(request, response);
});

router.post("/customers/:customerId/rewards", (request, response) => {
	return grantManualCustomerRewardController.handle(request, response);
});

router.patch(
	"/customers/:customerId/rewards/:rewardId/cancel",
	(request, response) => {
		return cancelCustomerRewardController.handle(request, response);
	},
);

router.patch("/customers/:id", (request, response) => {
	return updateCustomerController.handle(request, response);
});

router.delete("/customers/:id", (request, response) => {
	return deactivateCustomerController.handle(request, response);
});

router.get("/services", (request, response) => {
	return listServicesController.handle(request, response);
});

router.post("/services", (request, response) => {
	return createServiceController.handle(request, response);
});

router.patch("/services/:id", (request, response) => {
	return updateServiceController.handle(request, response);
});

router.delete("/services/:id", (request, response) => {
	return deactivateServiceController.handle(request, response);
});

router.get("/referrals", (request, response) => {
	return listReferralsController.handle(request, response);
});

router.post("/referrals", (request, response) => {
	return createReferralController.handle(request, response);
});

router.patch("/referrals/:id/cancel", (request, response) => {
	return cancelReferralController.handle(request, response);
});

router.get("/loyalty-rules", (request, response) => {
	return listLoyaltyRulesController.handle(request, response);
});

router.get("/loyalty-rules/:id", (request, response) => {
	return getLoyaltyRuleController.handle(request, response);
});

router.post("/loyalty-rules", (request, response) => {
	return createLoyaltyRuleController.handle(request, response);
});

router.patch("/loyalty-rules/:id", (request, response) => {
	return updateLoyaltyRuleController.handle(request, response);
});

router.patch("/loyalty-rules/:id/active", (request, response) => {
	return setLoyaltyRuleActiveController.handle(request, response);
});

router.get("/message-templates", (request, response) => {
	return listMessageTemplatesController.handle(request, response);
});

router.get("/message-templates/:id", (request, response) => {
	return getMessageTemplateController.handle(request, response);
});

router.post("/message-templates", (request, response) => {
	return createMessageTemplateController.handle(request, response);
});

router.patch("/message-templates/:id", (request, response) => {
	return updateMessageTemplateController.handle(request, response);
});

router.patch("/message-templates/:id/active", (request, response) => {
	return setMessageTemplateActiveController.handle(request, response);
});

router.post("/message-templates/preview", (request, response) => {
	return previewMessageTemplateController.handle(request, response);
});

router.get("/messages/pending-count", (request, response) => {
	return getMessagePendingCountController.handle(request, response);
});

router.get("/messages", (request, response) => {
	return listMessagesController.handle(request, response);
});

router.post("/customers/:customerId/messages", (request, response) => {
	return createCustomerMessageController.handle(request, response);
});

router.patch("/messages/:id", (request, response) => {
	return updateMessageContentController.handle(request, response);
});

router.patch("/messages/:id/sent", (request, response) => {
	return markMessageSentController.handle(request, response);
});

router.patch("/messages/:id/cancel", (request, response) => {
	return cancelMessageController.handle(request, response);
});

router.get("/messages/:id/whatsapp-link", (request, response) => {
	return getMessageWhatsAppLinkController.handle(request, response);
});

export { router };
