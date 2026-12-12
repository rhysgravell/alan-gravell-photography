import { afterEach, describe, expect, it, vi } from "vitest";
import type { ImageSet } from "./format";

const image: ImageSet = {
  src: "/img/a",
  width: 3000,
  height: 2000,
  widths: [800, 1600],
  preview: { src: "/img/a-og.jpg", width: 1200, height: 800 },
};

// siteUrl is read once, when the module loads, so each case loads a fresh
// copy with the address it needs.
async function load(url?: string) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", url ?? "");
  return import("./metadata");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("siteUrl", () => {
  it("drops trailing slashes", async () => {
    expect((await load("https://example.com//")).siteUrl).toBe("https://example.com");
  });

  it("is left out until an address is set", async () => {
    expect((await load()).siteUrl).toBeUndefined();
  });
});

describe("pageMetadata", () => {
  it("keeps the root's title on Home", async () => {
    const { pageMetadata } = await load();
    const meta = pageMetadata({ path: "/" });
    expect(meta).not.toHaveProperty("title");
    expect(meta.openGraph?.title).toBe("Alan Gravell");
    expect(meta.description).toMatch(/^Fine-art photographs/);
  });

  it("sets a page title, which the root template completes", async () => {
    const { pageMetadata } = await load();
    const meta = pageMetadata({ title: "Work", path: "/work/" });
    expect(meta.title).toBe("Work");
    expect(meta.openGraph?.title).toBe("Work — Alan Gravell");
  });

  it("sets a whole title as is", async () => {
    const { pageMetadata } = await load();
    const meta = pageMetadata({ absoluteTitle: "Shore · Low Water — Alan Gravell", path: "/work/low-water/1/" });
    expect(meta.title).toEqual({ absolute: "Shore · Low Water — Alan Gravell" });
    expect(meta.openGraph?.title).toBe("Shore · Low Water — Alan Gravell");
  });

  it("leaves out canonical links and preview images without an address", async () => {
    const { pageMetadata } = await load();
    const meta = pageMetadata({ path: "/work/", image, imageAlt: "Shore, 2019" });
    expect(meta.alternates).toBeUndefined();
    expect(meta.openGraph).toMatchObject({ url: undefined, images: undefined });
    expect(meta.twitter).toEqual({ card: "summary" });
  });

  it("adds canonical links and a large preview once there is an address", async () => {
    const { pageMetadata } = await load("https://example.com");
    const meta = pageMetadata({ path: "/work/", image, imageAlt: "Shore, 2019" });
    expect(meta.alternates).toEqual({ canonical: "/work/" });
    expect(meta.openGraph).toMatchObject({
      url: "/work/",
      images: [{ url: "/img/a-og.jpg", width: 1200, height: 800, alt: "Shore, 2019" }],
    });
    expect(meta.twitter).toEqual({ card: "summary_large_image" });
  });

  it("uses a small preview card for a page without a photograph", async () => {
    const { pageMetadata } = await load("https://example.com");
    const meta = pageMetadata({ path: "/contact/" });
    expect(meta.openGraph?.images).toBeUndefined();
    expect(meta.twitter).toEqual({ card: "summary" });
  });
});
