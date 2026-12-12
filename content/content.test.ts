import { describe, expect, it, vi } from "vitest";
import type { ImageSet } from "@/lib/format";
import { getAllSeries, getSeries } from "@/lib/series";
import { site } from "./site";

// Checks the real content, so a typo fails here rather than mid-build. The
// photographs themselves are checked by the build, which resizes them first;
// here any path stands in for one.
vi.mock("@/lib/images", () => ({
  getImage: (file: string): ImageSet => ({
    src: `/img/${file}`,
    width: 3000,
    height: 2000,
    widths: [800, 1600, 2400],
    preview: { src: `/img/${file}-og.jpg`, width: 1200, height: 800 },
  }),
}));

describe("content", () => {
  it("has series that load and pass validation", () => {
    expect(getAllSeries().length).toBeGreaterThan(0);
  });

  it("points every Home slide at a plate that exists", () => {
    expect(site.home.slides.length).toBeGreaterThan(0);
    for (const { series, plate } of site.home.slides) {
      expect(getSeries(series)?.plates[plate - 1], `${series} plate ${plate}`).toBeDefined();
    }
  });

  it("does not show the same Home slide twice", () => {
    const keys = site.home.slides.map(({ series, plate }) => `${series}/${plate}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("offers at least one enquiry topic", () => {
    expect(site.contact.topics.length).toBeGreaterThan(0);
  });
});
