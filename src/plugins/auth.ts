import fastifyJwt from "@fastify/jwt";
import { FastifyPluginAsync, FastifyRequest, FastifyReply } from "fastify";
import fp from "fastify-plugin";
import config from "../config/config.js";

interface JWTPayload {
  id: string;
  email?: string;
  type?: "refresh";
}

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (
      request: FastifyRequest,
      reply: FastifyReply,
    ) => Promise<void>;
    generateTokens: (user: {
      id: string;
      email: string;
    }) => Promise<{ accessToken: string; refreshToken: string }>;
    verifyRefreshToken: (token: string) => Promise<JWTPayload | null>;
  }
}

const authPlugin: FastifyPluginAsync = async (fastify, options) => {
  await fastify.register(fastifyJwt, {
    secret: config.jwtSecret,
    cookie: {
      cookieName: "token",
      signed: false,
    },
    sign: {
      expiresIn: "15m", // Access Token expiry
    },
  });

  // Decorator to generate tokens and store refresh token in Redis
  fastify.decorate(
    "generateTokens",
    async (user: { id: string; email: string }) => {
      const accessToken = fastify.jwt.sign({ id: user.id, email: user.email });
      const refreshToken = fastify.jwt.sign(
        { id: user.id, type: "refresh" },
        { expiresIn: "7d" },
      );

      // Save refresh token to Redis (user:id -> token)
      if (fastify.redis) {
        await fastify.redis.set(
          `refresh_token:${user.id}`,
          refreshToken,
          "EX",
          7 * 24 * 3600,
        );
      }

      return { accessToken, refreshToken };
    },
  );

  fastify.decorate(
    "authenticate",
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        await request.jwtVerify();
      } catch (err: unknown) {
        const error = err as { code?: string; message: string };
        // Logic for auto-refresh if token is expired
        if (error.code === "FST_JWT_AUTHORIZATION_TOKEN_EXPIRED") {
          return reply
            .code(401)
            .send({ error: "Token expired", refreshRequired: true });
        }
        reply.send(err);
      }
    },
  );

  // Helper to verify a refresh token against Redis
  fastify.decorate(
    "verifyRefreshToken",
    async (token: string): Promise<JWTPayload | null> => {
      try {
        const decoded = fastify.jwt.verify(token) as JWTPayload;
        if (decoded.type !== "refresh") return null;

        if (fastify.redis) {
          const storedToken = await fastify.redis.get(
            `refresh_token:${decoded.id}`,
          );
          if (storedToken !== token) return null;
        }
        return decoded;
      } catch (err) {
        return null;
      }
    },
  );
};

export default fp(authPlugin);
