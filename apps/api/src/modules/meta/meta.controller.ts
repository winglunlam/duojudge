import { All, Controller } from "@nestjs/common";
import { MetaService } from "./meta.service";

@Controller("api/meta")
export class MetaController {
  constructor(private readonly metaService: MetaService) {}

  // @All, not @Get: the pre-Nest server answered /api/meta for any method.
  @All()
  meta() { return this.metaService.meta(); }
}
