import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { static as expressStatic } from "express";
import { join } from "node:path";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim())
    : true;

  app.enableCors({
    origin: allowedOrigins,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.use("/uploads", expressStatic(join(process.cwd(), "uploads")));

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
