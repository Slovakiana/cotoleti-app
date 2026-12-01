// Testy servera v skutočnom prostredí Cloudflare (workerd), s tou istou konfiguráciou ako produkcia (wrangler.jsonc).
import {defineConfig} from "vitest/config";
import {cloudflareTest} from "@cloudflare/vitest-plugin";
export default defineConfig({
  plugins: [cloudflareTest({wrangler: {configPath: "../../wrangler.jsonc"}, miniflare: {bindings: {ADMIN_KEY: "test-admin"}}})],
  test: {include: ["*.test.mjs"], testTimeout: 30000}
});
