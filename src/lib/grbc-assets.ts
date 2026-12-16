// Versioned URLs for the shared /grbc/ assets (grbc/assets/, copied as-is into dist/).
// The ?v= stamp changes with the file, so a browser never pairs a new page with a cached old stylesheet.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const stamp = (file: string) =>
  createHash("sha256").update(readFileSync(resolve(process.cwd(), file))).digest("hex").slice(0, 8);

export const paperCss = `/grbc/assets/paper.css?v=${stamp("grbc/assets/paper.css")}`;
