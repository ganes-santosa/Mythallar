/**
 * Which print of a species serves which ruleset, when several books print one under the same name.
 * `variants` are the prints in upstream order; `sourceInfo.isModern` says which are 2024 rules.
 *
 * - 2024: the 2024 Player's Handbook, else the newest 2024 book, else Monsters of the Multiverse,
 *   else the classic print.
 * - 2014: the classic print (Player's Handbook 2014, Volo's, Eberron, Elemental Evil, else the first
 *   older print), else whatever exists.
 * - `extraModern`: a 2024 book's own version of a species the 2024 Player's Handbook already has.
 */
export function pickSpeciesVariants(variants = [], sourceInfo) {
  const modern = variants.filter((v) => sourceInfo.isModern(v.source, v));
  const legacy = variants.filter((v) => !modern.includes(v));
  const bySource = (list, source) => list.find((v) => v.source === source);

  const xphbVariant = bySource(variants, 'XPHB');
  const otherModern = modern.filter((v) => v !== xphbVariant);
  const mpmmVariant = bySource(legacy, 'MPMM');
  const classicVariant =
    bySource(legacy, 'PHB') || bySource(legacy, 'VGM') || bySource(legacy, 'ERLW') || bySource(legacy, 'EEPC') || legacy[0];

  return {
    xphbVariant,
    // Later in the upstream list = the newer book
    modernVariant: xphbVariant ? undefined : otherModern.at(-1),
    mpmmVariant,
    classicVariant,
    extraModern: xphbVariant ? otherModern : [],
  };
}
