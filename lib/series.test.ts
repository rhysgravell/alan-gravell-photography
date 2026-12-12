import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ImageSet } from "./format";

// lib/series.ts reads content/series/ (and lib/images.ts reads .images.json)
// from the working directory, so each test builds a small site in a
// temporary folder and loads a fresh copy of the module pointed at it.

let root: string;

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "series-test-"));
  fs.mkdirSync(path.join(root, "content/series"), { recursive: true });
  vi.spyOn(process, "cwd").mockReturnValue(root);
  vi.resetModules();
});

afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(root, { recursive: true, force: true });
});

const plate = { title: "Shore", year: "2019", width: 3000, height: 2000 };

function series(overrides: Record<string, unknown> = {}) {
  return {
    order: 1,
    title: "Low Water",
    years: "2016–2021",
    tint: "sky",
    statement: "The estuary at low tide.",
    plates: [plate],
    ...overrides,
  };
}

function write(file: string, data: unknown) {
  fs.writeFileSync(path.join(root, "content/series", file), JSON.stringify(data));
}

async function load() {
  return import("./series");
}

describe("getAllSeries", () => {
  it("fills in plate numbers, defaults and the cover", async () => {
    write("low-water.json", series({ plates: [plate, { ...plate, title: "Mud", size: "40 × 50 cm" }] }));
    const [s] = (await load()).getAllSeries();

    expect(s.slug).toBe("low-water");
    expect(s.plates.map((p) => p.no)).toEqual([1, 2]);
    expect(s.plates[0]).toMatchObject({
      medium: "Archival pigment print",
      edition: "7 + 2 AP",
      image: undefined,
      width: 3000,
      height: 2000,
    });
    expect(s.plates[1].size).toBe("40 × 50 cm");
    expect(s.cover).toBe(s.plates[0]);
  });

  it("keeps a plate's own medium and edition", async () => {
    write("a.json", series({ plates: [{ ...plate, medium: "Gelatin silver print", edition: "5" }] }));
    const [s] = (await load()).getAllSeries();
    expect(s.plates[0]).toMatchObject({ medium: "Gelatin silver print", edition: "5" });
  });

  it("uses the plate the file names as the cover", async () => {
    write("a.json", series({ cover: 2, plates: [plate, { ...plate, title: "Mud" }] }));
    const [s] = (await load()).getAllSeries();
    expect(s.cover.title).toBe("Mud");
  });

  it("sorts by order and numbers by position, so gaps never skip a numeral", async () => {
    write("c.json", series({ order: 30, title: "C" }));
    write("a.json", series({ order: 10, title: "A" }));
    write("b.json", series({ order: 25, title: "B" }));
    write("d.json", series({ order: 40, title: "D" }));
    const all = (await load()).getAllSeries();
    expect(all.map((s) => [s.slug, s.roman])).toEqual([
      ["a", "I"], ["b", "II"], ["c", "III"], ["d", "IV"],
    ]);
  });

  it("ignores files that are not JSON", async () => {
    write("a.json", series());
    fs.writeFileSync(path.join(root, "content/series/notes.txt"), "draft");
    expect((await load()).getAllSeries()).toHaveLength(1);
  });

  it("takes a photograph's size from the image manifest", async () => {
    const image: ImageSet = {
      src: "/img/low-water/01",
      width: 4000,
      height: 5000,
      widths: [800, 1600, 2400],
      preview: { src: "/img/low-water/01-og.jpg", width: 1200, height: 1500 },
    };
    fs.writeFileSync(path.join(root, ".images.json"), JSON.stringify({ "low-water/01.jpg": image }));
    write("low-water.json", series({ plates: [{ title: "Shore", year: "2019", image: "low-water/01.jpg" }] }));
    const [s] = (await load()).getAllSeries();
    expect(s.plates[0]).toMatchObject({ image, width: 4000, height: 5000 });
  });

  it("names a photograph that has not been resized yet", async () => {
    fs.mkdirSync(path.join(root, "photos/low-water"), { recursive: true });
    fs.writeFileSync(path.join(root, "photos/low-water/01.jpg"), "");
    write("low-water.json", series({ plates: [{ title: "Shore", year: "2019", image: "low-water/01.jpg" }] }));
    expect((await load()).getAllSeries).toThrow(
      "content/series/low-water.json plate 1: photos/low-water/01.jpg has not been resized yet; run npm run images",
    );
  });

  it("names a photograph that does not exist", async () => {
    write("low-water.json", series({ plates: [{ title: "Shore", year: "2019", image: "low-water/09.jpg" }] }));
    expect((await load()).getAllSeries).toThrow(
      'content/series/low-water.json plate 1: "image" photos/low-water/09.jpg does not exist',
    );
  });

  it("rejects two series with the same order", async () => {
    write("a.json", series({ order: 1 }));
    write("b.json", series({ order: 1 }));
    expect((await load()).getAllSeries).toThrow('content/series/b.json: "order" 1 is also used by a.json');
  });

  it.each([
    ["Low Water.json", "file name must be a lowercase URL slug", series()],
    ["a.json", '"order" must be a number', series({ order: "1" })],
    ["a.json", '"title" must be a non-empty string', series({ title: "" })],
    ["a.json", '"years" must be a non-empty string', series({ years: undefined })],
    ["a.json", '"statement" must be a non-empty string', series({ statement: 3 })],
    ["a.json", '"note" must be a non-empty string, or left out', series({ note: "" })],
    ["a.json", '"tint" must be one of sky, sage, sand, mist', series({ tint: "red" })],
    ["a.json", '"plates" must list at least one plate', series({ plates: [] })],
    ["a.json", '"plates" must list at least one plate', series({ plates: undefined })],
    ["a.json", 'plate 1 needs a "title"', series({ plates: [{ ...plate, title: "" }] })],
    ["a.json", 'plate 2 needs a "year"', series({ plates: [plate, { ...plate, year: "" }] })],
    ["a.json", 'plate 1 "image" must be a path under photos/', series({ plates: [{ ...plate, image: 1 }] })],
    ["a.json", 'plate 1 needs an "image", or a positive "width" and "height" in pixels', series({ plates: [{ title: "Shore", year: "2019", width: 3000 }] })],
    ["a.json", 'plate 1 needs an "image", or a positive "width" and "height" in pixels', series({ plates: [{ ...plate, height: 0 }] })],
    ["a.json", '"cover" must be a plate number from 1 to 1', series({ cover: 2 })],
    ["a.json", '"cover" must be a plate number from 1 to 1', series({ cover: 0 })],
    ["a.json", '"cover" must be a plate number from 1 to 1', series({ cover: 1.5 })],
  ])("rejects %s: %s", async (file, problem, data) => {
    write(file, data);
    expect((await load()).getAllSeries).toThrow(`content/series/${file}: ${problem}`);
  });
});

describe("getSeries and getNextSeries", () => {
  beforeEach(() => {
    write("a.json", series({ order: 1, title: "A" }));
    write("b.json", series({ order: 2, title: "B" }));
    write("c.json", series({ order: 3, title: "C" }));
  });

  it("finds a series by slug", async () => {
    const { getSeries } = await load();
    expect(getSeries("b")?.title).toBe("B");
    expect(getSeries("missing")).toBeUndefined();
  });

  it("steps to the next series, wrapping from the last to the first", async () => {
    const { getNextSeries } = await load();
    expect(getNextSeries("a").slug).toBe("b");
    expect(getNextSeries("b").slug).toBe("c");
    expect(getNextSeries("c").slug).toBe("a");
  });
});
