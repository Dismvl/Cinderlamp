import { execFileSync } from "node:child_process";

export default function globalTeardown(): void {
  execFileSync("python3", ["scripts/check-still-hashes.py"], { stdio: "inherit" });
}
