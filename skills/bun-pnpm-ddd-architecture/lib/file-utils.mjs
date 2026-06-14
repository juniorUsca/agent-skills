import { mkdir, writeFile, access, readdir, stat } from "node:fs/promises";
import { join } from "node:path";

export const pathExists = async (path) => {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
};

export const ensureDir = async (path) => {
  await mkdir(path, { recursive: true });
};

export const writeTextFile = async (path, content) => {
  await ensureDir(join(path, ".."));
  await writeFile(path, content, "utf8");
};

export const listFilesRecursive = async (root) => {
  if (!(await pathExists(root))) return [];

  const entries = await readdir(root);
  const files = await Promise.all(
    entries.map(async (entry) => {
      const fullPath = join(root, entry);
      const info = await stat(fullPath);
      return info.isDirectory() ? listFilesRecursive(fullPath) : [fullPath];
    }),
  );

  return files.flat();
};
