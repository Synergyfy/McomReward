import * as fs from "fs";
import * as path from "path";

const REPO_ROOT = path.resolve(__dirname, "../../../../..");

function readJson(relativePath: string): any {
  return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, relativePath), "utf8"));
}

describe("repository build integrity (security hygiene)", () => {
  it("does not invoke injected node init/lifecycle droppers from package scripts", () => {
    for (const file of [
      "package.json",
      "apps/api/package.json",
      "apps/web/package.json",
      "packages/dashboard-access/package.json",
    ]) {
      const pkg = readJson(file);
      for (const [name, command] of Object.entries(pkg.scripts ?? {})) {
        expect({ file, script: name, command }).toMatchObject({
          file,
          script: name,
        });
        expect(String(command)).not.toMatch(/\bnode\s+init\b/);
      }
      for (const lifecycle of ["preinstall", "install", "postinstall", "prepare"]) {
        expect(pkg.scripts?.[lifecycle]).toBeUndefined();
      }
    }
    for (const file of ["init", "apps/api/init", "apps/web/init"]) {
      expect(fs.existsSync(path.join(REPO_ROOT, file))).toBe(false);
    }
  });

  it("keeps tooling configs free of obfuscated payloads/remote loaders and keeps env ignores intact", () => {
    const configFiles = [
      "apps/web/postcss.config.mjs",
      "apps/web/next.config.ts",
      "apps/web/tailwind.config.ts",
      "apps/web/eslint.config.mjs",
      "apps/api/eslint.config.js",
      "apps/api/nest-cli.json",
    ];
    for (const file of configFiles) {
      const full = path.join(REPO_ROOT, file);
      if (!fs.existsSync(full)) continue;
      const content = fs.readFileSync(full, "utf8");
      expect(content).not.toMatch(/zEVinZFDjZJZxIv_V|DrIX\$dRntK/);
      expect(content).not.toMatch(/\beval\s*\(|\bnew\s+Function\s*\(/);
      expect(content).not.toMatch(/https?:\/\/[^\s"']+\.(?:js|mjs|sh)\b/);
      const maxLineLength = Math.max(
        0,
        ...content.split(/\r?\n/).map((line) => line.length),
      );
      expect({ file, maxLineLength }).toMatchObject({
        file,
        maxLineLength: expect.any(Number),
      });
      expect(maxLineLength).toBeLessThan(600);
    }

    const postcss = fs.readFileSync(
      path.join(REPO_ROOT, "apps/web/postcss.config.mjs"),
      "utf8",
    );
    expect(postcss).toContain("@tailwindcss/postcss");

    for (const gitignore of [
      ".gitignore",
      "apps/api/.gitignore",
      "apps/web/.gitignore",
    ]) {
      const full = path.join(REPO_ROOT, gitignore);
      if (!fs.existsSync(full)) continue;
      const lines = fs
        .readFileSync(full, "utf8")
        .split(/\r?\n/)
        .map((line) => line.trim());
      const weakenedEnvRules = lines.filter(
        (line) => line.startsWith("!") && line.includes(".env"),
      );
      expect(weakenedEnvRules).toEqual([]);
    }
  });
});
