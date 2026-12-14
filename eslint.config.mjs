import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated output is not source.
    "apps/api/dist/**",
    "packages/shared/dist/**",
    "apps/api/src/generated/**",
    // Local binary evidence from test runs.
    "tests/reports/**",
  ]),
]);

export default eslintConfig;
