import { Module } from "@nestjs/common";
import { ProvidersModule } from "../../providers/providers.module";
import { HistoryModule } from "../history/history.module";
import { JudgingController } from "./judging.controller";
import { JudgingService } from "./judging.service";

@Module({
  imports: [ProvidersModule, HistoryModule],
  controllers: [JudgingController],
  providers: [JudgingService],
})
export class JudgingModule {}
