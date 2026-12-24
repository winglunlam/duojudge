import { Body, Controller, HttpCode, Post, Res } from "@nestjs/common";
import { ExportService } from "./export.service";

@Controller("api/export")
export class ExportController {
  constructor(private readonly exportService: ExportService) {}

  @Post()
  @HttpCode(200)
  export(@Body() body: any, @Res() res: any) {
    const file = this.exportService.export(body);
    res.writeHead(200, {
      "Content-Type": file.contentType,
      "Content-Disposition": `attachment; filename=${file.filename}`,
    });
    res.end(file.body);
  }
}
