import { defineConfig } from "@trigger.dev/sdk/v3";

export default defineConfig({
  project: "griffguidetest-Cw87",
  dirs: ["./src/trigger"],
  maxDuration: 300, // 5 minutes — enough for scraping + 3 Claude calls
});
