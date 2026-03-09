import "dotenv/config";

interface Config {
  port: number;
  mongodbUrl: string;
  redisUrl?: string;
  jwtSecret: string;
  sessionSecret: string;
  nodeEnv: string;
}

const config: Config = {
  port: parseInt(process.env.PORT || "3000", 10),
  mongodbUrl: process.env.MONGODB_URL!,
  redisUrl: process.env.REDIS_URL,
  jwtSecret:
    process.env.JWT_SECRET || "supersecret-donotusethesame-in-production",
  sessionSecret:
    process.env.SESSION_SECRET || "a-long-random-string-must-be-32-chars-long",
  nodeEnv: process.env.NODE_ENV || "development",
};

if (!config.mongodbUrl) {
  throw new Error("MONGODB_URL is not defined in .env file");
}

export default config;
