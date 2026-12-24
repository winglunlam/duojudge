import { Injectable } from "@nestjs/common";
import { TEMPLATES, sampleRows } from "../../domain/core";
import { MODELS } from "../../providers/models.catalog";

@Injectable()
export class MetaService {
  meta() {
    return { templates: TEMPLATES, models: MODELS, sample: sampleRows(120) };
  }
}
