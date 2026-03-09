import dns from "node:dns";
dns.setDefaultResultOrder("ipv4first");

import buildApp from "./src/app.js";
import config from "./src/config/config.js";

/**
 * Run the server!
 */
const start = async () => {
  try {
    const fastify = buildApp({
      logger: true,
      pluginTimeout: 60000,
    });

    const port = config.port;
    await fastify.listen({ port: port, host: "0.0.0.0" });

    fastify.log.info(`Server running at http://localhost:${port}`);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

start();
