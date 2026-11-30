import { defineConfig } from "vitest/config";

// Logic tests run in Node; screen tests (*.test.tsx) declare `// @vitest-environment jsdom` at the top.
// Screen tests click through every Guided step, which can pass 5s on a busy machine.
export default defineConfig({ test: { include: ["src/**/*.test.ts", "src/**/*.test.tsx"], testTimeout: 20000 } });
