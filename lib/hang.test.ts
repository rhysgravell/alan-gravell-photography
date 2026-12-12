import { describe, expect, it } from "vitest";
import { hang, type Block } from "./hang";
import type { Plate } from "./series";

function plates(n: number): Plate[] {
  return Array.from({ length: n }, (_, i) => ({
    no: i + 1,
    title: `Plate ${i + 1}`,
    year: "2020",
    width: 3000,
    height: 2000,
    medium: "Archival pigment print",
    edition: "7 + 2 AP",
  }));
}

/** The plate numbers each block hangs, in order. */
function hung(blocks: Block[]): number[] {
  return blocks.flatMap((b) =>
    b.kind === "pair" ? b.plates.map((p) => p.no) : b.kind === "quote" ? [] : [b.plate.no],
  );
}

describe("hang", () => {
  it("follows the rhythm of single, pair, quote and full-bleed", () => {
    const blocks = hang({ plates: plates(10), note: "A note." });
    expect(blocks.map((b) => b.kind)).toEqual([
      "single", "pair", "quote", "full", "single", "pair", "single", "single", "single",
    ]);
  });

  it("hangs every plate once, in order", () => {
    for (const n of [1, 2, 3, 7, 8, 9, 16, 25]) {
      const expected = Array.from({ length: n }, (_, i) => i + 1);
      expect(hung(hang({ plates: plates(n), note: "A note." }))).toEqual(expected);
      expect(hung(hang({ plates: plates(n) }))).toEqual(expected);
    }
  });

  it("cycles singles through their widths and alignments", () => {
    const singles = hang({ plates: plates(10) }).filter((b) => b.kind === "single");
    expect(singles.map((b) => [b.width, b.align])).toEqual([
      [980, "self-start"],
      [620, "self-end"],
      [820, "self-center"],
      [980, "self-start"],
      [620, "self-end"],
    ]);
  });

  it("quotes the note once, however many times the rhythm repeats", () => {
    const quotes = hang({ plates: plates(30), note: "A note." }).filter((b) => b.kind === "quote");
    expect(quotes).toEqual([{ kind: "quote", text: "A note." }]);
  });

  it("leaves the quote out of a series without a note", () => {
    expect(hang({ plates: plates(10) }).some((b) => b.kind === "quote")).toBe(false);
  });

  it("hangs a pair with one plate left as a single", () => {
    expect(hang({ plates: plates(2) }).map((b) => b.kind)).toEqual(["single", "single"]);
  });

  it("hangs nothing for no plates", () => {
    expect(hang({ plates: [], note: "A note." })).toEqual([]);
  });
});
