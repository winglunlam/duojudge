import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import { EstimateService } from "./estimate.service";

@Controller("api/estimate")
export class EstimateController {
  constructor(private readonly estimateService: EstimateService) {}

  @Post()
  @HttpCode(200)
  estimate(@Body() body: any) { return this.estimateService.estimate(body); }
}
