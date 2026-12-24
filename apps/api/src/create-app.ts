import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import * as http from "http";
import { AppModule } from "./app.module";
import { ApiExceptionFilter } from "./common/api-exception.filter";

/**
 * Builds the Nest app without listening. Body parsing is handled by
 * JsonBodyMiddleware (25MB limit, exact pre-Nest error semantics), so
 * Nest's default body-parser is disabled. The global filter keeps
 * every error body in the {error: string} shape.
 */
export async function createApp(): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: false,
    bodyParser: false,
  });
  app.useGlobalFilters(new ApiExceptionFilter());
  return app;
}

export interface TestServer {
  app: NestExpressApplication;
  server: http.Server;
  port: number;
  baseUrl: string;
  close: () => Promise<void>;
}

/**
 * createServer-compatible helper for tests (the old createServer()
 * was synchronous; Nest bootstrap is async, hence startTestServer).
 * Listens on 127.0.0.1, port 0 (ephemeral) unless given.
 *
 *   const { startTestServer } = require("../apps/api/dist/index.js");
 *   const { port, close } = await startTestServer();
 *   // ... fetch(`http://127.0.0.1:${port}/api/meta`) ...
 *   await close();
 */
export async function startTestServer(port = 0): Promise<TestServer> {
  const app = await createApp();
  await app.listen(port, "127.0.0.1");
  const server = app.getHttpServer() as http.Server;
  const address = server.address() as { port: number };
  return {
    app,
    server,
    port: address.port,
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: async () => { await app.close(); },
  };
}
