import { defineConfig } from "vitest/config";

// Logic tests run in Node; screen tests (*.test.tsx) declare `// @vitest-environment jsdom` at the top.
export default defineConfig({ test: { include: ["src/**/*.test.ts", "src/**/*.test.tsx"] } });
