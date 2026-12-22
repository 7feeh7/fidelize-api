import { env } from "@/config/env";
import { JwtTokenProvider } from "@/providers/implementations/JwtTokenProvider";
import { loggerProvider } from "@/providers/loggerProvider";
import { createEnsureAuthenticated } from "./ensureAuthenticated";
import { ensureRole } from "./ensureRole";
import { createErrorHandler } from "./errorHandler";
import { createHttpLogger } from "./httpLogger";

const jwtTokenProvider = new JwtTokenProvider(
	env.JWT_SECRET,
	env.JWT_EXPIRES_IN,
	env.JWT_REFRESH_EXPIRES_IN,
);

const ensureAuthenticated = createEnsureAuthenticated(jwtTokenProvider);
const errorHandler = createErrorHandler(loggerProvider);
const httpLogger = createHttpLogger(loggerProvider);

export { ensureAuthenticated, ensureRole, errorHandler, httpLogger };
