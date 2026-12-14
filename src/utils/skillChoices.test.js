import { describe, it, expect } from 'vitest';
import { getSkillChoiceRule, getEligibleSkills, applySkillPicks } from './skillChoices';

describe('getSkillChoiceRule', () => {
  it('knows the expertise features per class and edition', () => {
    expect(getSkillChoiceRule('Scholar', { className: 'Wizard', ruleset: '2024' })).toEqual(
      expect.objectContaining({ kind: 'expertise', count: 1, from: ['arcana', 'history', 'investigation', 'medicine', 'nature', 'religion'], keepEntry: false })
    );
    expect(getSkillChoiceRule('Expertise', { className: 'Rogue', ruleset: '2014' })).toEqual(
      expect.objectContaining({ kind: 'expertise', count: 2, keepEntry: false })
    );
    expect(getSkillChoiceRule('Expertise', { className: 'Bard', ruleset: '2024' }).count).toBe(2);
    expect(getSkillChoiceRule('Deft Explorer', { className: 'Ranger', ruleset: '2024' })).toEqual(
      expect.objectContaining({ kind: 'expertise', count: 1, keepEntry: true })
    );
    expect(getSkillChoiceRule('Primal Knowledge', { className: 'Barbarian', ruleset: '2024' })).toEqual(
      expect.objectContaining({ kind: 'proficiency', count: 1, keepEntry: true })
    );
    expect(getSkillChoiceRule('Scholar', { className: 'Wizard', ruleset: '2014' })).toBeNull();
    expect(getSkillChoiceRule('Action Surge', { className: 'Fighter', ruleset: '2024' })).toBeNull();
  });
});

describe('getEligibleSkills', () => {
  const skills = { arcana: 'proficient', history: 'expertise', stealth: 'proficient', athletics: 'none' };

  it('offers proficient skills without expertise, limited to the list', () => {
    expect(getEligibleSkills({ kind: 'expertise', from: null }, skills)).toEqual(['arcana', 'stealth']);
    expect(getEligibleSkills({ kind: 'expertise', from: ['arcana', 'history', 'nature'] }, skills)).toEqual(['arcana']);
  });

  it('offers skills without proficiency for a proficiency choice', () => {
    expect(getEligibleSkills({ kind: 'proficiency', from: ['athletics', 'stealth', 'survival'] }, skills)).toEqual([
      'athletics',
      'survival',
    ]);
  });
});

describe('applySkillPicks', () => {
  it('sets expertise or proficiency on the picked skills', () => {
    expect(applySkillPicks({ arcana: 'proficient', stealth: 'proficient' }, [
      { kind: 'expertise', skills: ['arcana'] },
      { kind: 'proficiency', skills: ['survival'] },
    ])).toEqual({ arcana: 'expertise', stealth: 'proficient', survival: 'proficient' });
  });
});
