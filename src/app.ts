import Fastify, { FastifyInstance, FastifyServerOptions } from "fastify";
import securityPlugin from "./plugins/security.js";
import dbPlugin from "./plugins/db.js";
import websocketPlugin from "./plugins/websocket.js";
import authPlugin from "./plugins/auth.js";
import utilsPlugin from "./plugins/utils.js";
import userRouter from "./routes/user.routes.js";

const buildApp = (options: FastifyServerOptions = {}) => {
  console.log("Building Fastify app...");
  const app: FastifyInstance = Fastify(options);

  // Register Plugins
  console.log("Registering security plugin...");
  app.register(securityPlugin);

  console.log("Registering database plugin...");
  app.register(dbPlugin);

  console.log("Registering websocket plugin...");
  app.register(websocketPlugin);

  console.log("Registering auth plugin...");
  app.register(authPlugin);

  console.log("Registering utils plugin...");
  app.register(utilsPlugin);

  // Register Routes
  console.log("Registering user routes...");
  app.register(userRouter);

  // Health Check
  app.get("/health", async () => ({ status: "ok" }));

  return app;
};

export default buildApp;
