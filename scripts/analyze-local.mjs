import { analyseSite } from "../lib/analyze.js";

const target = process.argv[2] || "http://127.0.0.1:4173/";
const result = await analyseSite(target, { ALLOW_LOCAL_ANALYSIS: "1" });

if (!result.ok) {
  console.error(result.error);
  process.exit(1);
}

console.log(
  JSON.stringify(
    {
      url: result.finalUrl,
      scores: result.scores,
      signals: result.signals,
      failed: result.checks.filter((check) => check.status !== "pass")
    },
    null,
    2
  )
);
