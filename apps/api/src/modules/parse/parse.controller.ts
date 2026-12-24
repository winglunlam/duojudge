import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import { ParseService } from "./parse.service";

@Controller("api/parse")
export class ParseController {
  constructor(private readonly parseService: ParseService) {}

  @Post()
  @HttpCode(200)
  parse(@Body() body: any) { return this.parseService.parse(body); }
}
