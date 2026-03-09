import fastifyHelmet from "@fastify/helmet";
import fastifyCors from "@fastify/cors";
import fastifyRateLimit from "@fastify/rate-limit";
import fastifyBcrypt from "fastify-bcrypt";
import fastifyCookie from "@fastify/cookie";
import fastifySecureSession from "@fastify/secure-session";
import fastifyCsrf from "@fastify/csrf-protection";
import { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import config from "../config/config.js";

const securityPlugin: FastifyPluginAsync = async (fastify, options) => {
  // Helmet for security headers
  await fastify.register(fastifyHelmet, { global: true });

  // CORS
  await fastify.register(fastifyCors, {
    origin: true,
    credentials: true,
  });

  // Rate Limiting
  await fastify.register(fastifyRateLimit, {
    max: 100,
    timeWindow: "1 minute",
  });

  // Bcrypt for password hashing
  // The error TS2769 and TS2834 suggest we might need to handle the plugin registration more carefully.
  // Using an unknown cast but ensuring the options are correctly typed.
  await fastify.register(fastifyBcrypt as any, {
    saltWorkFactor: 12,
  });

  // Cookies
  await fastify.register(fastifyCookie);

  // Secure Session
  await fastify.register(fastifySecureSession, {
    secret: config.sessionSecret,
    salt: "mq9hDxBVDbspDR6n", // Should be 16 bytes
    cookie: {
      path: "/",
      httpOnly: true,
      secure: config.nodeEnv === "production",
    },
  });

  // CSRF Protection
  await fastify.register(fastifyCsrf, {
    sessionPlugin: "@fastify/secure-session",
  });
};

export default fp(securityPlugin);
