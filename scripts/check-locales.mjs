import fs from "node:fs";
import path from "node:path";

const dir = path.resolve("src/i18n/locales");
const en = JSON.parse(fs.readFileSync(path.join(dir, "en.json"), "utf8"));
const zh = JSON.parse(fs.readFileSync(path.join(dir, "zh-CN.json"), "utf8"));

const enKeys = Object.keys(en).sort();
const zhKeys = Object.keys(zh).sort();

const missingInZh = enKeys.filter((k) => !(k in zh));
const extraInZh = zhKeys.filter((k) => !(k in en));

if (missingInZh.length || extraInZh.length) {
  console.error("Locale mismatch:", { missingInZh, extraInZh });
  process.exit(1);
}
console.log("Priori-App translation keys match.");
