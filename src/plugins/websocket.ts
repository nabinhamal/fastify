import fastifyWebsocket from "@fastify/websocket";
import { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";

const websocketPlugin: FastifyPluginAsync = async (fastify, options) => {
  await fastify.register(fastifyWebsocket);
};

export default fp(websocketPlugin);
