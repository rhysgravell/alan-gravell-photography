import { afterEach, describe, expect, it, vi } from "vitest";

// The sitemap reads the real series; stand in for their photographs, which
// only exist once `npm run images` has run.
vi.mock("@/lib/images", () => ({
  getImage: (file: string) => ({
    src: `/img/${file}`,
    width: 3000,
    height: 2000,
    widths: [800],
    preview: { src: `/img/${file}-og.jpg`, width: 1200, height: 800 },
  }),
}));

// Both read NEXT_PUBLIC_SITE_URL through lib/metadata.ts when they load, so
// each case loads fresh copies with the address it needs.
async function load(url?: string) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", url ?? "");
  const [{ default: sitemap }, { default: robots }] = await Promise.all([
    import("./sitemap"),
    import("./robots"),
  ]);
  return { sitemap, robots };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("sitemap", () => {
  it("is empty until there is an address", async () => {
    expect((await load()).sitemap()).toEqual([]);
  });

  it("lists every page, series and plate with its trailing slash", async () => {
    const urls = (await load("https://example.com")).sitemap().map((e) => e.url);
    expect(urls).toContain("https://example.com/");
    expect(urls).toContain("https://example.com/work/");
    expect(urls).toContain("https://example.com/about/");
    expect(urls).toContain("https://example.com/contact/");
    expect(urls).toContain("https://example.com/work/low-water/");
    expect(urls).toContain("https://example.com/work/low-water/1/");
    expect(urls.every((u) => u.endsWith("/"))).toBe(true);
    expect(new Set(urls).size).toBe(urls.length);
  });
});

describe("robots", () => {
  it("allows everything, and names the sitemap only once there is an address", async () => {
    expect((await load()).robots()).toEqual({
      rules: { userAgent: "*", allow: "/" },
      sitemap: undefined,
    });
    expect((await load("https://example.com")).robots().sitemap).toBe(
      "https://example.com/sitemap.xml",
    );
  });
});
