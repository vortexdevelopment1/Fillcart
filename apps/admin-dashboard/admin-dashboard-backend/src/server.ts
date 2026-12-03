import dotenv from "dotenv";
dotenv.config();

import { createAdminApp } from "./app.js";
import { loadAdminEnv } from "./config/env.js";
import { getLogger } from "./utils/logger.js";

const config = loadAdminEnv();
const port = config.PORT;
const host = "0.0.0.0";
const logger = getLogger();
const app = createAdminApp(config);

const server = app.listen(port, host, () => {
  logger.info(`Fillcarts Super Admin Backend listening on http://${host}:${port}`);
});

process.on("SIGTERM", () => {
  server.close(() => {
    process.exit(0);
  });
});
