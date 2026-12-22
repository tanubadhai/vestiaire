import { fileURLToPath, URL } from "node:url";
import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { expect, it } from "vitest";

// Two fresh processes exercise the managed on-disk connection, including
// shutdown. The normal connect(true) path discards its directory on close.
it("retains garment IDs and ordered outfit transforms across a MongoDB restart", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "vestiaire-restart-"));
  const env = { ...process.env, VESTIAIRE_DATA_DIR: join(cwd, "data") };
  delete env.VESTIAIRE_RETAIL_URI;
  const snapshot = async (first) => {
    const { stdout } = await promisify(execFile)(
      process.execPath,
      [
        fileURLToPath(new URL("./fixtures/snapshot.js", import.meta.url)),
        String(first),
      ],
      { cwd, env },
    );
    return JSON.parse(stdout);
  };
  try {
    const before = await snapshot(true);
    expect(before.feedback).toBe("More linen");
    expect(before.garments).toHaveLength(9);
    expect(before.looks).toHaveLength(3);
    for (const look of before.looks) {
      expect(look.items.length).toBeGreaterThan(0);
      for (const layer of look.items) {
        expect(before.garments).toContain(layer.garment);
        for (const key of ["x", "y", "size", "angle"]) {
          expect(Number.isFinite(layer[key])).toBe(true);
        }
      }
    }
    expect(await snapshot(false)).toEqual(before);
  } finally {
    await rm(cwd, { recursive: true, force: true, maxRetries: 3 });
  }
}, 90000);
