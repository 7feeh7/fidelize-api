import cors from "cors";
import express from "express";
import { env } from "./config/env";
import { httpLogger } from "./middlewares/httpLogger";
import { router } from "./routes";

const app = express();

app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json());
app.use(httpLogger);
app.use(router);

export { app };
