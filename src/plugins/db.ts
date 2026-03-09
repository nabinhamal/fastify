import { prisma } from "../../lib/prisma.js";
import fastifyRedis from "@fastify/redis";
import { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import config from "../config/config.js";

declare module "fastify" {
  interface FastifyInstance {
    prisma: typeof prisma;
  }
}

const dbPlugin: FastifyPluginAsync = async (fastify, options) => {
  try {
    console.log("DB Plugin: Connecting to Prisma...");
    await prisma.$connect();
    fastify.decorate("prisma", prisma);
    console.log("DB Plugin: Prisma connection successful.");
  } catch (err: unknown) {
    console.error(
      "DB Plugin: Prisma connection FAILED. Continuing without Prisma...",
    );
    const message = err instanceof Error ? err.message : "Unknown error";
    fastify.log.error(`Prisma Initial Connection Error: ${message}`);
    // Decoration is still needed for routes, but it will be handled by checks there.
    // We cast to null but only if the type supports it.
    // In our case 'typeof prisma' is the PrismaClient class instance.
    fastify.decorate("prisma", null as unknown as typeof prisma);
  }

  // Redis
  if (config.redisUrl) {
    try {
      console.log("DB Plugin: Registering Redis...");
      await fastify.register(fastifyRedis, {
        url: config.redisUrl,
        closeClient: true,
        connectTimeout: 5000,
      });

      fastify.redis.on("error", (err: Error) => {
        console.error("Redis Client Error:", err);
      });
      console.log("DB Plugin: Redis connection successful.");
    } catch (err: unknown) {
      console.error("DB Plugin: Redis connection FAILED.");
      const message = err instanceof Error ? err.message : "Unknown error";
      fastify.log.error(`Redis Initial Connection Error: ${message}`);
    }
  }

  fastify.addHook("onClose", async (instance) => {
    if (instance.prisma) {
      await instance.prisma.$disconnect();
    }
  });

  console.log("DB Plugin: Registration complete.");
};

export default fp(dbPlugin);
