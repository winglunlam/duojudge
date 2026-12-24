import { Module } from "@nestjs/common";
import { ProvidersModule } from "../../providers/providers.module";
import { EstimateController } from "./estimate.controller";
import { EstimateService } from "./estimate.service";

@Module({
  imports: [ProvidersModule],
  controllers: [EstimateController],
  providers: [EstimateService],
})
export class EstimateModule {}
