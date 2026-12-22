import { env } from "@/config/env";
import { JwtTokenProvider } from "@/providers/implementations/JwtTokenProvider";
import { createEnsureAuthenticated } from "./ensureAuthenticated";
import { ensureRole } from "./ensureRole";

const jwtTokenProvider = new JwtTokenProvider(
	env.JWT_SECRET,
	env.JWT_EXPIRES_IN,
	env.JWT_REFRESH_EXPIRES_IN,
);

const ensureAuthenticated = createEnsureAuthenticated(jwtTokenProvider);

export { ensureAuthenticated, ensureRole };
