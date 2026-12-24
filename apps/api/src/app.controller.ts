import { All, Controller, Res } from "@nestjs/common";
import * as fs from "fs";
import { resolveIndexHtml } from "./common/frontend";

/** Serves the frontend entry page, as the pre-Nest server did for
 *  both / and /index.html (any method). */
@Controller()
export class AppController {
  @All()
  root(@Res() res: any) { this.serveIndex(res); }

  @All("index.html")
  index(@Res() res: any) { this.serveIndex(res); }

  private serveIndex(res: any) {
    const f = resolveIndexHtml();
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(f ? fs.readFileSync(f) : "UI missing");
  }
}
