import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AppController } from "./app.controller";
import { ExactPathGuard } from "./common/exact-path.guard";
import { JsonBodyMiddleware } from "./common/json-body.middleware";
import { StaticFrontendMiddleware } from "./common/static-frontend.middleware";
import { EstimateModule } from "./modules/estimate/estimate.module";
import { ExportModule } from "./modules/export/export.module";
import { HistoryModule } from "./modules/history/history.module";
import { JudgingModule } from "./modules/judging/judging.module";
import { MetaModule } from "./modules/meta/meta.module";
import { ParseModule } from "./modules/parse/parse.module";

@Module({
  imports: [
    MetaModule,
    ParseModule,
    EstimateModule,
    JudgingModule,
    HistoryModule,
    ExportModule,
  ],
  controllers: [AppController],
  providers: [{ provide: APP_GUARD, useClass: ExactPathGuard }],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(JsonBodyMiddleware, StaticFrontendMiddleware)
      .forRoutes("*");
  }
}
