import { describe, expect, it } from "vitest";
import en from "./locales/en";
import tr from "./locales/tr";

type Tree = Record<string, unknown>;

function collectKeys(tree: Tree, prefix = ""): string[] {
  return Object.entries(tree).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") return [path];
    if (value && typeof value === "object") return collectKeys(value as Tree, path);
    return [];
  });
}

function readPath(tree: Tree, path: string): unknown {
  return path.split(".").reduce<unknown>((node, part) => {
    return (node as Tree)[part];
  }, tree);
}

describe("translations", () => {
  it("exposes exactly the same keys in every locale", () => {
    expect(collectKeys(tr as unknown as Tree).sort()).toEqual(
      collectKeys(en as unknown as Tree).sort(),
    );
  });

  it("has a non-empty string for every key in every locale", () => {
    const locales = { en, tr } as Record<string, Tree>;
    for (const [locale, tree] of Object.entries(locales)) {
      for (const key of collectKeys(tree)) {
        const value = readPath(tree, key);
        expect(typeof value, `${locale}.${key}`).toBe("string");
        expect((value as string).trim().length, `${locale}.${key}`).toBeGreaterThan(0);
      }
    }
  });
});
