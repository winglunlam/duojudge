import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import { JudgingService } from "./judging.service";

@Controller("api/judge")
export class JudgingController {
  constructor(private readonly judging: JudgingService) {}

  @Post()
  @HttpCode(200)
  judge(@Body() body: any) { return this.judging.judge(body); }
}
