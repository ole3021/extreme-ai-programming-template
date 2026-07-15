import { expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { ROOT_CHECK_SCRIPTS } from "../internal/check.ts";

test("the root governance test command excludes an ignored nested scenario copy", async () => {
  const repositoryRoot = resolve(import.meta.dir, "../../..");
  const manifest = JSON.parse(await readFile(resolve(repositoryRoot, "package.json"), "utf8")) as {
    scripts?: { test?: string };
  };
  expect(manifest.scripts?.test).toBe("bun test ./.exdh/doctor/self-test");
  expect(ROOT_CHECK_SCRIPTS).toContain("test");

  const fixture = await mkdtemp(resolve(tmpdir(), "root-test-scope-"));
  try {
    await mkdir(resolve(fixture, ".exdh/doctor/self-test"), { recursive: true });
    await mkdir(resolve(fixture, "demo/todo/.exdh/doctor/self-test"), { recursive: true });
    await writeFile(resolve(fixture, ".gitignore"), "demo/\n");
    await writeFile(
      resolve(fixture, ".exdh/doctor/self-test/root.test.ts"),
      'import { test } from "bun:test";\nconsole.log("ROOT_SCOPE_MARKER");\ntest("root", () => {});\n',
    );
    await writeFile(
      resolve(fixture, "demo/todo/.exdh/doctor/self-test/nested.test.ts"),
      'import { test } from "bun:test";\nconsole.log("NESTED_SCOPE_MARKER");\ntest("nested", () => {});\n',
    );

    const child = Bun.spawn([Bun.which("bun") ?? "bun", "test", "./.exdh/doctor/self-test"], {
      cwd: fixture,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    });
    const [exitCode, stdout, stderr] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    const output = `${stdout}\n${stderr}`;

    expect(exitCode, output).toBe(0);
    expect(output).toContain("ROOT_SCOPE_MARKER");
    expect(output).not.toContain("NESTED_SCOPE_MARKER");
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});
