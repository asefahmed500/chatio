import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import express from "express";
import path from "node:path";
import { AppModule } from "./app.module.js";
import { loadEnv } from "./config/env.js";

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  const app = await NestFactory.create(AppModule, {
    bodyParser: false,
    cors: { origin: env.CORS_ORIGIN, credentials: true },
  });

  // Keep the raw bytes for Stripe signature verification while still parsing
  // JSON for every controller (including the raw /mcp route, see McpBootstrap).
  app.use(
    express.json({
      verify: (req, _res, buffer) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buffer;
      },
    })
  );
  app.use(express.urlencoded({ extended: true }));
  app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

  app.setGlobalPrefix("api");
  await app.listen(env.PORT);
  console.log(`ChatIO API listening on http://localhost:${env.PORT}/api`);
}

void bootstrap();
