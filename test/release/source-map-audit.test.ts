import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

interface LockPackage {
  readonly version?: string;
  readonly dev?: boolean;
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly devDependencies?: Readonly<Record<string, string>>;
}

describe("source-map-js release audit", () => {
  it("resolves the dev-only postcss chain outside GHSA-68fv-2mgg-jv7q", async () => {
    const lock = JSON.parse(await readFile(new URL("../../package-lock.json", import.meta.url), "utf8")) as {
      packages: Record<string, LockPackage>;
    };
    const root = lock.packages[""];
    const postcss = lock.packages["node_modules/postcss"];
    const dependencyPath = "node_modules/source-map-js";
    const postcssSourceMap = lock.packages[`node_modules/postcss/${dependencyPath}`] ?? lock.packages[dependencyPath];
    const sourceMaps = Object.entries(lock.packages).filter(([path]) =>
      path === dependencyPath || path.endsWith(`/${dependencyPath}`),
    );

    expect(root?.dependencies?.["source-map-js"]).toBeUndefined();
    expect(root?.devDependencies?.["source-map-js"]).toBeUndefined();
    expect(postcss?.dev).toBe(true);
    expect(postcss?.dependencies?.["source-map-js"]).toMatch(/^\^\d+\.\d+\.\d+$/);
    expect(postcssSourceMap).toBeDefined();

    for (const [path, entry] of sourceMaps) {
      const version = entry.version ?? "";
      expect(entry.dev, path).toBe(true);
      expect(version, path).toMatch(/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/);
      // The advisory's first patched release is 1.2.2. Compare stable versions numerically.
      expect(version.localeCompare("1.2.2", "en", { numeric: true }), path).toBeGreaterThanOrEqual(0);
    }
  });
});
