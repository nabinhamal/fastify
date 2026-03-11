import fastifyMultipart from "@fastify/multipart";
import fastifyCompress from "@fastify/compress";
import fastifyCaching from "@fastify/caching";
import fastifyUnderPressure from "@fastify/under-pressure";
import fastifySensible from "@fastify/sensible";
import { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { pipeline } from "node:stream/promises";

const utilsPlugin: FastifyPluginAsync = async (fastify, options) => {
  // HTTP Utilities (error handlers, etc.)
  await fastify.register(fastifySensible);

  console.log("Utils Plugin: Registering Multipart...");
  // File Uploads
  await fastify.register(fastifyMultipart, {
    limits: {
      fieldNameSize: 100, // Max field name size in bytes
      fieldSize: 1000000, // Max field value size in bytes (1MB)
      fields: 10, // Max number of non-file fields
      fileSize: 10000000, // For multipart forms, the max file size in bytes (10MB)
      files: 1, // Max number of file fields
    },
  });

  console.log("Utils Plugin: Registering Compression...");
  // Compression
  await fastify.register(fastifyCompress, { global: true });

  console.log("Utils Plugin: Registering Caching...");
  // Caching
  await fastify.register(fastifyCaching);

  console.log("Utils Plugin: Registering Under Pressure monitoring...");
  // Monitoring / Under Pressure
  await fastify.register(fastifyUnderPressure, {
    maxEventLoopDelay: 1000,
    maxHeapUsedBytes: 1000000000,
    maxRssBytes: 1000000000,
    maxEventLoopUtilization: 0.98,
    exposeStatusRoute: true,
  });

  console.log("Utils Plugin: Registration complete.");
};

export default fp(utilsPlugin);
