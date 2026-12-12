import type { Plate, Series } from "@/lib/series";

// The hang. Plates are laid out in a repeating rhythm of blocks: a single
// print hung off-centre, a pair on the series' tint, the series note as a
// quote, and one plate full-bleed. Singles cycle through these widths and
// alignments. The note is used once; a pair with one plate left is a single.
const PATTERN = [
  "single", "pair", "quote", "full", "single", "pair", "single", "single",
] as const;

const SINGLE = [
  { width: 980, align: "self-start" },
  { width: 620, align: "self-end" },
  { width: 820, align: "self-center" },
];

export type Block =
  | { kind: "single"; plate: Plate; width: number; align: string }
  | { kind: "pair"; plates: [Plate, Plate] }
  | { kind: "full"; plate: Plate }
  | { kind: "quote"; text: string };

export function hang({ plates, note }: Pick<Series, "plates" | "note">): Block[] {
  const blocks: Block[] = [];
  let i = 0;
  let singles = 0;
  let quoted = false;
  for (let k = 0; i < plates.length; k++) {
    let kind = PATTERN[k % PATTERN.length];
    if (kind === "pair" && i + 1 >= plates.length) kind = "single";
    if (kind === "quote") {
      if (note && !quoted) blocks.push({ kind, text: note });
      quoted = true;
    } else if (kind === "single") {
      blocks.push({ kind, plate: plates[i++], ...SINGLE[singles++ % SINGLE.length] });
    } else if (kind === "pair") {
      blocks.push({ kind, plates: [plates[i], plates[i + 1]] });
      i += 2;
    } else {
      blocks.push({ kind, plate: plates[i++] });
    }
  }
  return blocks;
}
