import { Body, Controller, Delete, Get, HttpCode, Param, Post } from "@nestjs/common";
import { HistoryService } from "./history.service";

@Controller("api/history")
export class HistoryController {
  constructor(private readonly history: HistoryService) {}

  @Get()
  list() { return this.history.list(); }

  @Delete()
  clear() { return this.history.clear(); }

  // Declared before :id routes; only POST exists here, so GET/DELETE
  // /api/history/update still fall through to :id as before.
  @Post("update")
  @HttpCode(200)
  update(@Body() body: any) { return this.history.update(body); }

  @Get(":id")
  get(@Param("id") id: string) { return this.history.get(id); }

  @Delete(":id")
  remove(@Param("id") id: string) { return this.history.remove(id); }
}
