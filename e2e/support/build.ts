import { execSync } from "node:child_process";

/** The tests run what C&C will run: the production build, made afresh each time. */
export default function build() {
  try {
    execSync("npm run build", { stdio: "pipe" });
  } catch (e) {
    const { stdout, stderr } = e as { stdout?: Buffer; stderr?: Buffer };
    throw new Error(`The build failed, so no end-to-end test ran.\n${stdout ?? ""}${stderr ?? ""}`);
  }
}
