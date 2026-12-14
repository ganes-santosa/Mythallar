/**
 * Class features that are a one-time skill choice (Expertise, Scholar, ...).
 * The Level Up modal shows a picker for these and writes the result to the sheet's skills.
 *
 * - kind: 'expertise' (pick from skills you are proficient in) or 'proficiency' (a new skill)
 * - count: how many skills
 * - from: allowed skill keys, or null for any
 * - keepEntry: the feature does more than the skill choice, so it is still listed as a feature
 */
import { baseFeatureName } from './featureResources';
import { SKILLS_DEFINITION } from './dndCalculations';

const EXPERTISE_2 = { kind: 'expertise', count: 2, from: null, keepEntry: false };
const same = (rule) => ({ 2024: rule, 2014: rule });

const RULES = {
  rogue: { expertise: same(EXPERTISE_2) },
  bard: { expertise: same(EXPERTISE_2) },
  ranger: {
    expertise: { 2024: EXPERTISE_2 },
    // also grants two languages
    'deft explorer': { 2024: { kind: 'expertise', count: 1, from: null, keepEntry: true } },
  },
  wizard: {
    scholar: {
      2024: {
        kind: 'expertise',
        count: 1,
        from: ['arcana', 'history', 'investigation', 'medicine', 'nature', 'religion'],
        keepEntry: false,
      },
    },
  },
  barbarian: {
    // also lets you use STR for some checks while raging
    'primal knowledge': {
      2024: {
        kind: 'proficiency',
        count: 1,
        from: ['animalHandling', 'athletics', 'intimidation', 'nature', 'perception', 'survival'],
        keepEntry: true,
      },
    },
  },
};

export function getSkillChoiceRule(featureName, { className, ruleset = '2024' } = {}) {
  const classRules = RULES[String(className || '').trim().toLowerCase()];
  const rule = classRules?.[baseFeatureName(featureName).toLowerCase()]?.[ruleset === '2014' ? 2014 : 2024];
  return rule ? { ...rule } : null;
}

/** Skills the player can pick for a rule, given the sheet's current skill states. */
export function getEligibleSkills(rule, skills = {}) {
  const pool = rule?.from || SKILLS_DEFINITION.map((s) => s.key);
  return pool.filter((key) => {
    const state = skills[key] || 'none';
    return rule.kind === 'expertise' ? state === 'proficient' : state === 'none';
  });
}

/** Returns new skill states with the picks applied: [{ kind, skills: [keys] }]. */
export function applySkillPicks(skills = {}, picks = []) {
  const next = { ...skills };
  for (const pick of picks) {
    for (const key of pick.skills || []) {
      next[key] = pick.kind === 'expertise' ? 'expertise' : next[key] === 'expertise' ? 'expertise' : 'proficient';
    }
  }
  return next;
}
