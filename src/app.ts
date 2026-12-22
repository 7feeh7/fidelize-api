import cors from "cors";
import express from "express";
import { env } from "./config/env";
import { errorHandler, httpLogger } from "./middlewares";
import { ensureRequestBody } from "./middlewares/ensureRequestBody";
import { router } from "./routes";

const app = express();

app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json());
app.use(ensureRequestBody);
app.use(httpLogger);
app.use(router);
app.use(errorHandler);

export { app };
