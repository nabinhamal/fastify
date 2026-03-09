import { FastifyPluginAsync } from "fastify";
import { prisma as prismaInstance } from "../../lib/prisma.js";
import type { PrismaClient } from "../../generated/prisma/index.js";

/**
 * Type declarations for Fastify Instance decorators
 */
declare module "fastify" {
  interface FastifyInstance {
    bcrypt: {
      hash: (password: string) => Promise<string>;
      compare: (password: string, hash: string) => Promise<boolean>;
    };
    // httpErrors: HttpErrors is already provided by @fastify/sensible types
  }
}

/**
 * Route Interfaces
 */
interface CreateUserBody {
  name: string;
  email: string;
  password: string;
}

interface LoginBody {
  email: string;
  password: string;
}

interface UpdateUserBody {
  name?: string;
  email?: string;
}

interface UserParams {
  id: string;
}

interface TokenRefreshBody {
  refreshToken: string;
}

const REDIS_TTL = 3600; // 1 hour

const userRouter: FastifyPluginAsync = async (fastify, options) => {
  const prisma: PrismaClient = fastify.prisma || prismaInstance;

  /**
   * Helper to handle Redis caching
   */
  const getCachedUser = async (id: string) => {
    if (!fastify.redis) return null;
    try {
      const data = await fastify.redis.get(`user:${id}`);
      return data ? JSON.parse(data) : null;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown error";
      fastify.log.error(`Redis Get Error: ${message}`);
      return null;
    }
  };

  const setCachedUser = async (id: string, data: unknown) => {
    if (!fastify.redis) return;
    try {
      await fastify.redis.set(
        `user:${id}`,
        JSON.stringify(data),
        "EX",
        REDIS_TTL,
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown error";
      fastify.log.error(`Redis Set Error: ${message}`);
    }
  };

  const invalidateCache = async (id: string) => {
    if (!fastify.redis) return;
    try {
      if (id !== "all") await fastify.redis.del(`user:${id}`);
      await fastify.redis.del("users:all");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown error";
      fastify.log.error(`Redis Del Error: ${message}`);
    }
  };

  // REGISTER
  fastify.post<{ Body: CreateUserBody }>(
    "/api/users",
    {
      schema: {
        body: {
          properties: {
            name: { type: "string" },
            email: { type: "string" },
            password: { type: "string" },
          },
          required: ["name", "email", "password"],
        },
      },
    },
    async (request, reply) => {
      const { name, email, password } = request.body;

      try {
        if (!prisma) {
          return reply.code(503).send({ error: "Database offline" });
        }
        const existingUser = await prisma.user.findUnique({ where: { email } });
        if (existingUser) {
          throw fastify.httpErrors.conflict(
            "User with this email already exists",
          );
        }

        const hashedPassword = await fastify.bcrypt.hash(password);
        const user = await prisma.user.create({
          data: { name, email, password: hashedPassword },
        });

        await invalidateCache("all");
        reply.code(201);
        return { id: user.id };
      } catch (err: unknown) {
        if ((err as { statusCode?: number }).statusCode) throw err;
        throw fastify.httpErrors.internalServerError("Registration failed");
      }
    },
  );

  // LOGIN
  fastify.post<{ Body: LoginBody }>("/api/login", async (request, reply) => {
    const { email, password } = request.body;

    if (!prisma) {
      throw fastify.httpErrors.serviceUnavailable("Database offline");
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw fastify.httpErrors.unauthorized("Invalid email or password");
    }

    const match = await fastify.bcrypt.compare(password, user.password);
    if (!match) {
      throw fastify.httpErrors.unauthorized("Invalid email or password");
    }

    const { accessToken, refreshToken } = await fastify.generateTokens(user);
    return { accessToken, refreshToken };
  });

  // REFRESH TOKEN
  fastify.post<{ Body: TokenRefreshBody }>(
    "/api/refresh",
    async (request, reply) => {
      const { refreshToken } = request.body;
      if (!refreshToken)
        throw fastify.httpErrors.badRequest("Refresh token required");

      const decoded = await fastify.verifyRefreshToken(refreshToken);
      if (!decoded || !decoded.id)
        throw fastify.httpErrors.unauthorized(
          "Invalid or expired refresh token",
        );

      if (!prisma)
        throw fastify.httpErrors.serviceUnavailable("Database offline");

      const user = await prisma.user.findUnique({ where: { id: decoded.id } });
      if (!user) throw fastify.httpErrors.unauthorized("User no longer exists");

      const tokens = await fastify.generateTokens(user);
      return tokens;
    },
  );

  // READ ALL (Protected)
  fastify.get(
    "/api/users",
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      if (fastify.redis) {
        const cached = await fastify.redis.get("users:all");
        if (cached) return JSON.parse(cached);
      }

      try {
        if (!prisma)
          throw fastify.httpErrors.serviceUnavailable("Database offline");
        const users = await prisma.user.findMany({
          select: { id: true, name: true, email: true, createdAt: true },
        });

        if (fastify.redis) {
          await fastify.redis.set(
            "users:all",
            JSON.stringify(users),
            "EX",
            300,
          );
        }
        return users;
      } catch (err) {
        throw fastify.httpErrors.internalServerError("Failed to fetch users");
      }
    },
  );

  // READ ONE (Protected)
  fastify.get<{ Params: UserParams }>(
    "/api/users/:id",
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      const { id } = request.params;

      const cached = await getCachedUser(id);
      if (cached) return cached;

      try {
        if (!prisma)
          throw fastify.httpErrors.serviceUnavailable("Database offline");
        const user = await prisma.user.findUnique({
          where: { id },
          select: { id: true, name: true, email: true, createdAt: true },
        });

        if (!user) throw fastify.httpErrors.notFound("User not found");

        await setCachedUser(id, user);
        return user;
      } catch (err: unknown) {
        if ((err as { statusCode?: number }).statusCode) throw err;
        throw fastify.httpErrors.internalServerError("Database error");
      }
    },
  );

  // UPDATE (Protected)
  fastify.put<{ Params: UserParams; Body: UpdateUserBody }>(
    "/api/users/:id",
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      const { id } = request.params;
      const { name, email } = request.body;

      // Only allow updating own profile or admin logic
      const userId = (request.user as { id: string }).id;
      if (userId !== id) {
        throw fastify.httpErrors.forbidden(
          "You can only update your own profile",
        );
      }

      try {
        if (!prisma)
          throw fastify.httpErrors.serviceUnavailable("Database offline");
        await prisma.user.update({
          where: { id },
          data: { name, email },
        });

        await invalidateCache(id);
        return { success: true };
      } catch (err) {
        throw fastify.httpErrors.notFound("User not found or update failed");
      }
    },
  );

  // DELETE (Protected)
  fastify.delete<{ Params: UserParams }>(
    "/api/users/:id",
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      const { id } = request.params;

      const userId = (request.user as { id: string }).id;
      if (userId !== id) {
        throw fastify.httpErrors.forbidden(
          "You can only delete your own account",
        );
      }

      try {
        if (!prisma)
          throw fastify.httpErrors.serviceUnavailable("Database offline");
        await prisma.user.delete({ where: { id } });
        await invalidateCache(id);
        reply.code(204);
        return;
      } catch (err) {
        throw fastify.httpErrors.notFound("User not found or already deleted");
      }
    },
  );
};

export default userRouter;
