import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import LevelUpModal from './LevelUpModal';
import { buildLevel1Character } from '../../utils/characterGenerator';

const mockCharacter = {
  id: 'c1',
  name: 'Mordenkainen',
  className: 'Wizard',
  level: 4,
  classes: [{ className: 'Wizard', level: 4 }],
  abilities: { con: 14, int: 18 },
  levelUpChecklist: {},
};

// Class step -> Review step -> confirm
function confirmLevelUp() {
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getByRole('button', { name: 'Level Up' }));
}

describe('LevelUpModal', () => {
  it('renders class selection in levelup mode', () => {
    render(
      <LevelUpModal
        isOpen={true}
        onClose={vi.fn()}
        character={mockCharacter}
        initialMode="levelup"
        onConfirmLevelUp={vi.fn()}
        onUpdateCharacter={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { name: /Level Up!/i })).toBeInTheDocument();
    expect(screen.getByText(/Choose Class for Level 5/i)).toBeInTheDocument();
    expect(screen.getByText('Wizard')).toBeInTheDocument();
  });

  it('confirms level up and closes modal without auto-opening guide', () => {
    const handleConfirmLevelUp = vi.fn();
    const handleClose = vi.fn();

    render(
      <LevelUpModal
        isOpen={true}
        onClose={handleClose}
        character={mockCharacter}
        initialMode="levelup"
        onConfirmLevelUp={handleConfirmLevelUp}
        onUpdateCharacter={vi.fn()}
      />
    );

    confirmLevelUp();

    expect(handleConfirmLevelUp).toHaveBeenCalledWith(
      expect.objectContaining({
        level: 5,
        classes: [{ className: 'Wizard', level: 5 }],
      })
    );
    expect(handleClose).toHaveBeenCalled();
  });

  it('renders Level-Up Checklist in guide mode and allows checking off tasks', () => {
    const handleUpdate = vi.fn();

    render(
      <LevelUpModal
        isOpen={true}
        onClose={vi.fn()}
        character={mockCharacter}
        initialMode="guide"
        onConfirmLevelUp={vi.fn()}
        onUpdateCharacter={handleUpdate}
      />
    );

    expect(screen.getByRole('heading', { name: /Level-Up Checklist/i })).toBeInTheDocument();
    expect(screen.getByText(/Pending choices for your character sheet from your recent level-up:/i)).toBeInTheDocument();
    expect(screen.getByText(/Wizard Lvl 4/i)).toBeInTheDocument();
    const hpCheckbox = screen.getByLabelText(/Hit Points & Hit Dice/i);
    expect(hpCheckbox).not.toBeChecked();

    fireEvent.click(hpCheckbox);
    expect(handleUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        levelUpChecklist: expect.objectContaining({
          'hp-Wizard-4': true,
        }),
      })
    );
  });

  it('allows Dismiss All to mark all current tasks as done and close modal', () => {
    const handleUpdate = vi.fn();
    const handleClose = vi.fn();

    render(
      <LevelUpModal
        isOpen={true}
        onClose={handleClose}
        character={mockCharacter}
        initialMode="guide"
        onConfirmLevelUp={vi.fn()}
        onUpdateCharacter={handleUpdate}
      />
    );

    const dismissBtn = screen.getByRole('button', { name: 'Dismiss All' });
    fireEvent.click(dismissBtn);

    expect(handleUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        levelUpChecklist: expect.objectContaining({
          'hp-Wizard-4': true,
          'asi-Wizard-4': true,
          'spells-wizard-4': true,
        }),
      })
    );
    expect(handleClose).toHaveBeenCalled();
  });

  it('renders passive notices without checkbox and with passive styling', () => {
    const lvl5Char = {
      ...mockCharacter,
      level: 5,
      classes: [{ className: 'Wizard', level: 5 }],
    };

    render(
      <LevelUpModal
        isOpen={true}
        onClose={vi.fn()}
        character={lvl5Char}
        initialMode="guide"
        onConfirmLevelUp={vi.fn()}
        onUpdateCharacter={vi.fn()}
      />
    );

    // Cantrip damage scaling should exist as text, but have no checkbox
    expect(screen.getByText('Cantrip Damage Scaling')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Cantrip Damage Scaling' })).not.toBeInTheDocument();
    expect(screen.getByText('Passive Rule')).toBeInTheDocument();

    // Action items should have checkboxes
    expect(screen.getByRole('checkbox', { name: 'Hit Points & Hit Dice' })).toBeInTheDocument();
    expect(screen.getByText('Vitals')).toBeInTheDocument();
  });

  it('allows multiclass characters to switch class guides in guide mode', () => {
    const multiChar = {
      ...mockCharacter,
      level: 5,
      classes: [
        { className: 'Wizard', level: 4 },
        { className: 'Fighter', level: 1 },
      ],
    };

    render(
      <LevelUpModal
        isOpen={true}
        onClose={vi.fn()}
        character={multiChar}
        initialMode="guide"
        onConfirmLevelUp={vi.fn()}
        onUpdateCharacter={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { name: /Level-Up Checklist/i })).toBeInTheDocument();
    expect(screen.getByText(/Wizard Lvl 4/i)).toBeInTheDocument();

    const fighterTab = screen.getByRole('button', { name: /Fighter/i });
    fireEvent.click(fighterTab);

    expect(screen.getByText(/Fighter Lvl 1/i)).toBeInTheDocument();
  });

  it('levels up a builder-generated Level 1 character to Level 2', () => {
    const builderChar = buildLevel1Character({
      name: 'Bruenor',
      ruleset: '2024',
      selectedClass: { name: 'Fighter', hitDie: 10, hitDieString: 'd10' },
      selectedSpecies: { name: 'Dwarf' },
      selectedBackground: { name: 'Soldier', eligibleAbilities: ['str', 'con'] },
      baseScores: { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 },
    });

    const handleConfirm = vi.fn();
    render(
      <LevelUpModal
        isOpen={true}
        onClose={vi.fn()}
        character={builderChar}
        initialMode="levelup"
        onConfirmLevelUp={handleConfirm}
        onUpdateCharacter={vi.fn()}
      />
    );

    expect(screen.getByText(/Choose Class for Level 2/i)).toBeInTheDocument();
    confirmLevelUp();

    expect(handleConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        level: 2,
        className: 'Fighter',
        classes: [{ className: 'Fighter', level: 2 }],
      })
    );
  });

  it('prompts for subclass selection when leveling to subclass level', async () => {
    const lvl2Fighter = {
      id: 'c2',
      name: 'Fighter Guy',
      className: 'Fighter',
      level: 2,
      ruleset: '2024',
      classes: [{ className: 'Fighter', level: 2 }],
      abilities: { con: 14 },
    };

    const handleConfirm = vi.fn();
    render(
      <LevelUpModal
        isOpen={true}
        onClose={vi.fn()}
        character={lvl2Fighter}
        initialMode="levelup"
        onConfirmLevelUp={handleConfirm}
        onUpdateCharacter={vi.fn()}
      />
    );

    // Wait for async class/subclass dataset to load options into select
    await screen.findAllByRole('option', { name: /Battle Master/i }, { timeout: 3000 });

    const subclassSelect = screen.getByLabelText(/Select Martial Archetype/i);
    expect(subclassSelect).toBeInTheDocument();

    fireEvent.change(subclassSelect, { target: { value: 'Battle Master' } });
    confirmLevelUp();

    expect(handleConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        level: 3,
        className: 'Fighter',
        classes: [{ className: 'Fighter', level: 3, subclass: 'Battle Master' }],
      })
    );
  });

  it('preserves distinct per-class subclasses when leveling a multiclass character', async () => {
    const multiChar = {
      id: 'c3',
      name: 'Eldritch Scholar',
      className: 'Wizard',
      level: 5,
      ruleset: '2024',
      classes: [
        { className: 'Wizard', level: 3, subclass: 'Diviner' },
        { className: 'Fighter', level: 2 },
      ],
      abilities: { con: 12 },
    };

    const handleConfirm = vi.fn();
    render(
      <LevelUpModal
        isOpen={true}
        onClose={vi.fn()}
        character={multiChar}
        initialMode="levelup"
        onConfirmLevelUp={handleConfirm}
        onUpdateCharacter={vi.fn()}
      />
    );

    // Pick Fighter radio button to level Fighter 2 -> 3
    const fighterRadio = screen.getByRole('radio', { name: /Fighter/i });
    fireEvent.click(fighterRadio);

    // Wait for async class/subclass options for Fighter to appear
    await screen.findAllByRole('option', { name: /Eldritch Knight/i });

    const subclassSelect = screen.getByLabelText(/Select Martial Archetype/i);
    expect(subclassSelect).toBeInTheDocument();
    fireEvent.change(subclassSelect, { target: { value: 'Eldritch Knight' } });

    confirmLevelUp();

    expect(handleConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        level: 6,
        classes: [
          { className: 'Wizard', level: 3, subclass: 'Diviner' },
          { className: 'Fighter', level: 3, subclass: 'Eldritch Knight' },
        ],
      })
    );
  });

  it('supports custom subclass text input in subclass prompt', async () => {
    const lvl2Barbarian = {
      id: 'c4',
      name: 'Rage Monster',
      className: 'Barbarian',
      level: 2,
      ruleset: '2024',
      classes: [{ className: 'Barbarian', level: 2 }],
      abilities: { con: 16 },
    };

    const handleConfirm = vi.fn();
    render(
      <LevelUpModal
        isOpen={true}
        onClose={vi.fn()}
        character={lvl2Barbarian}
        initialMode="levelup"
        onConfirmLevelUp={handleConfirm}
        onUpdateCharacter={vi.fn()}
      />
    );

    const subclassSelect = await screen.findByLabelText(/Select Primal Path/i);
    expect(subclassSelect).toBeInTheDocument();
    fireEvent.change(subclassSelect, { target: { value: '__custom__' } });

    const customInput = screen.getByLabelText(/Custom Subclass Name/i);
    fireEvent.change(customInput, { target: { value: 'Path of the Stormherald Homebrew' } });

    confirmLevelUp();

    expect(handleConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        level: 3,
        classes: [{ className: 'Barbarian', level: 3, subclass: 'Path of the Stormherald Homebrew' }],
      })
    );
  });

  it('automatically adds a formatted note with subclass features when picking a subclass', async () => {
    const lvl1Wizard = {
      id: 'c4',
      name: 'Evocation Apprentice',
      className: 'Wizard',
      level: 1,
      ruleset: '2014',
      classes: [{ className: 'Wizard', level: 1 }],
      sheet: {
        notes: [{ id: 'n1', title: 'Spellbook Recipe', content: 'Ink and parchment' }],
      },
    };

    const handleConfirm = vi.fn();
    const handleShowToast = vi.fn();
    render(
      <LevelUpModal
        isOpen={true}
        onClose={vi.fn()}
        character={lvl1Wizard}
        initialMode="levelup"
        onConfirmLevelUp={handleConfirm}
        onUpdateCharacter={vi.fn()}
        onShowToast={handleShowToast}
      />
    );

    // Wait for async options to load
    await screen.findAllByRole('option', { name: /School of Evocation/i });

    const subclassSelect = screen.getByLabelText(/Select Arcane Tradition/i);
    fireEvent.change(subclassSelect, { target: { value: 'School of Evocation' } });

    confirmLevelUp();

    expect(handleConfirm).toHaveBeenCalledTimes(1);
    const confirmedChar = handleConfirm.mock.calls[0][0];

    expect(confirmedChar.classes[0].subclass).toBe('School of Evocation');
    expect(confirmedChar.sheet.notes).toHaveLength(2);
    expect(confirmedChar.levelUpChecklist['subclass-Wizard-2']).toBe(true);
    expect(handleShowToast).toHaveBeenCalledWith('Added School of Evocation features to Notes', 'success');

    const subclassNote = confirmedChar.sheet.notes[0];
    expect(subclassNote.title).toBe('School of Evocation');
    expect(subclassNote.content).toContain('Source:');
    expect(subclassNote.content).toContain('Evocation Savant');
    expect(subclassNote.content).toContain('Sculpt Spells');
  });

  it('keeps Choose Subclass checklist entry active and does not toast if user ignores subclass dropdown', async () => {
    const lvl1Wizard = {
      id: 'c-wiz-1',
      name: 'Raistlin',
      className: 'Wizard',
      level: 1,
      ruleset: '2014',
      classes: [{ className: 'Wizard', level: 1 }],
      sheet: {
        notes: [{ id: 'n1', title: 'Spellbook Recipe', content: 'Ink and parchment' }],
      },
    };

    const handleConfirm = vi.fn();
    const handleShowToast = vi.fn();
    const { rerender } = render(
      <LevelUpModal
        isOpen={true}
        onClose={vi.fn()}
        character={lvl1Wizard}
        initialMode="levelup"
        onConfirmLevelUp={handleConfirm}
        onUpdateCharacter={vi.fn()}
        onShowToast={handleShowToast}
      />
    );

    await screen.findAllByRole('option', { name: /School of Evocation/i });

    // User does not change subclass dropdown and clicks Level Up
    confirmLevelUp();

    expect(handleConfirm).toHaveBeenCalledTimes(1);
    const confirmedChar = handleConfirm.mock.calls[0][0];

    expect(confirmedChar.classes[0].subclass).toBeFalsy();
    expect(confirmedChar.sheet.notes).toHaveLength(1);
    expect(confirmedChar.levelUpChecklist?.['subclass-Wizard-2']).toBeFalsy();
    expect(handleShowToast).not.toHaveBeenCalled();

    // In Guide mode, Choose Subclass is active and NOT crossed out
    rerender(
      <LevelUpModal
        isOpen={true}
        onClose={vi.fn()}
        character={{
          ...confirmedChar,
          classes: [{ className: 'Wizard', level: 2 }],
        }}
        initialMode="guide"
        onConfirmLevelUp={vi.fn()}
        onUpdateCharacter={vi.fn()}
      />
    );

    const subclassCheckbox = screen.getByRole('checkbox', { name: /Choose Subclass/i });
    expect(subclassCheckbox).not.toBeChecked();
    const subclassLabel = screen.getByText(/Choose Subclass/i);
    expect(subclassLabel).not.toHaveClass('line-through');
  });

  it('renders Choose Subclass crossed out in Guide mode when user picked subclass via prompt', async () => {
    const leveledChar = {
      id: 'c-wiz-2',
      name: 'Raistlin',
      className: 'Wizard',
      level: 2,
      ruleset: '2014',
      classes: [{ className: 'Wizard', level: 2, subclass: 'School of Evocation' }],
      levelUpChecklist: {
        'subclass-Wizard-2': true,
      },
      sheet: {
        notes: [],
      },
    };

    render(
      <LevelUpModal
        isOpen={true}
        onClose={vi.fn()}
        character={leveledChar}
        initialMode="guide"
        onConfirmLevelUp={vi.fn()}
        onUpdateCharacter={vi.fn()}
      />
    );

    const subclassCheckbox = screen.getByRole('checkbox', { name: /Choose Subclass/i });
    expect(subclassCheckbox).toBeChecked();
    const subclassLabel = screen.getByText(/Choose Subclass/i);
    expect(subclassLabel).toHaveClass('line-through');
  });

  describe('review step', () => {
    const makeBuilderFighter = () =>
      buildLevel1Character({
        name: 'Bruenor',
        ruleset: '2024',
        selectedClass: {
          name: 'Fighter',
          hitDie: 10,
          hitDieString: 'd10',
          level1Features: [{ name: 'Second Wind', description: 'Regain HP.' }],
        },
        selectedSpecies: { name: 'Dwarf' },
        selectedBackground: { name: 'Soldier', eligibleAbilities: ['str', 'con'] },
        baseScores: { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 },
      });

    it('shows HP, new features and choices, then applies them', async () => {
      const character = makeBuilderFighter();
      const hpBefore = character.sheet.vitals.hpMax;
      const handleConfirm = vi.fn();
      render(
        <LevelUpModal
          isOpen={true}
          onClose={vi.fn()}
          character={character}
          initialMode="levelup"
          onConfirmLevelUp={handleConfirm}
          onUpdateCharacter={vi.fn()}
        />
      );
      // class data loads async; the subclass options are not shown at level 2, so wait on the record via review
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      expect(await screen.findByText('Tactical Mind', {}, { timeout: 3000 })).toBeInTheDocument();
      expect(screen.getByText('Action Surge')).toBeInTheDocument();
      // d10 average 6 + CON 2 = 8
      expect(screen.getByRole('button', { name: 'Edit Hit Die Roll' })).toHaveTextContent('6');
      expect(screen.getByTestId('hp-next-level')).toHaveTextContent(String(hpBefore + 8));

      fireEvent.click(screen.getByRole('button', { name: 'Level Up' }));
      const confirmed = handleConfirm.mock.calls[0][0];
      expect(confirmed.sheet.vitals.hpMax).toBe(hpBefore + 8);
      expect(confirmed.sheet.trackedResources).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'Action Surge', tracked: true, max: 1, resetOn: 'SR' }),
          expect.objectContaining({ name: 'Tactical Mind', tracked: false }),
        ])
      );
      expect(confirmed.levelUpUndo).toEqual(expect.objectContaining({ label: 'Fighter 2' }));
      expect(screen.queryByText('These stay in the Level-Up Checklist.')).not.toBeInTheDocument();
    });

    it('rolls the hit die, takes Max, or a typed roll', () => {
      const character = makeBuilderFighter();
      const hpBefore = character.sheet.vitals.hpMax;
      const handleConfirm = vi.fn();
      const random = vi.spyOn(Math, 'random').mockReturnValue(0.95);
      render(
        <LevelUpModal
          isOpen={true}
          onClose={vi.fn()}
          character={character}
          initialMode="levelup"
          onConfirmLevelUp={handleConfirm}
          onUpdateCharacter={vi.fn()}
        />
      );
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      expect(screen.getByText('d10 Roll')).toBeInTheDocument();
      expect(screen.getByText('HP Increase')).toBeInTheDocument();
      expect(screen.getByTestId('hp-con-mod')).toHaveTextContent('+2');

      fireEvent.click(screen.getByRole('button', { name: 'Roll' }));
      random.mockRestore();
      expect(screen.getByRole('button', { name: 'Edit Hit Die Roll' })).toHaveTextContent('10');
      expect(screen.getByTestId('hp-next-level')).toHaveTextContent(String(hpBefore + 12));
      expect(screen.getByTestId('hp-increase')).toHaveTextContent('+12');

      fireEvent.click(screen.getByRole('button', { name: 'Avg' }));
      expect(screen.getByRole('button', { name: 'Edit Hit Die Roll' })).toHaveTextContent('6');
      fireEvent.click(screen.getByRole('button', { name: 'Max' }));
      expect(screen.getByRole('button', { name: 'Edit Hit Die Roll' })).toHaveTextContent('10');

      fireEvent.click(screen.getByRole('button', { name: 'Edit Hit Die Roll' }));
      const input = screen.getByLabelText('Hit Die Roll');
      fireEvent.change(input, { target: { value: '3' } });
      fireEvent.blur(input);
      fireEvent.change(screen.getByLabelText('Misc Bonus'), { target: { value: '1' } });
      expect(screen.getByTestId('hp-next-level')).toHaveTextContent(String(hpBefore + 6));

      fireEvent.click(screen.getByRole('button', { name: 'Level Up' }));
      expect(handleConfirm.mock.calls[0][0].sheet.vitals.hpMax).toBe(hpBefore + 6);
    });

    it('picks an Ability Score Improvement in the review instead of the checklist', () => {
      const fighter3 = {
        id: 'f3',
        name: 'Laezel',
        ruleset: '2024',
        className: 'Fighter',
        level: 3,
        classes: [{ className: 'Fighter', level: 3 }],
        levelUpChecklist: {},
        sheet: {
          abilities: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 8 },
          feats: [],
          vitals: { hpMax: 28, hpCurrent: 28 },
          trackedResources: [],
        },
      };
      const handleConfirm = vi.fn();
      render(
        <LevelUpModal
          isOpen={true}
          onClose={vi.fn()}
          character={fighter3}
          initialMode="levelup"
          onConfirmLevelUp={handleConfirm}
          onUpdateCharacter={vi.fn()}
        />
      );
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      fireEvent.click(screen.getByRole('button', { name: 'Select ASI or Feat' }));
      fireEvent.mouseDown(screen.getByRole('option', { name: /Ability Score Improvement/ }));
      fireEvent.change(screen.getByLabelText('First Ability Increase'), { target: { value: 'str' } });
      fireEvent.change(screen.getByLabelText('Second Ability Increase'), { target: { value: 'str' } });
      expect(screen.getByText('STR 16 → 18')).toBeInTheDocument();
      expect(screen.queryByText('Ability Score Improvement / Feat')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Level Up' }));
      const confirmed = handleConfirm.mock.calls[0][0];
      expect(confirmed.sheet.feats).toEqual([
        expect.objectContaining({ name: 'Ability Score Improvement', statModifiers: { str: 2 } }),
      ]);
      expect(confirmed.levelUpChecklist['asi-Fighter-4']).toBe(true);
    });

    it('goes back to the class step', () => {
      render(
        <LevelUpModal
          isOpen={true}
          onClose={vi.fn()}
          character={mockCharacter}
          initialMode="levelup"
          onConfirmLevelUp={vi.fn()}
          onUpdateCharacter={vi.fn()}
        />
      );
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
      expect(screen.getByText(/Choose Class for Level 5/i)).toBeInTheDocument();
    });
  });

  describe('undo level up', () => {
    it('restores the previous level after two clicks', () => {
      const before = { ...mockCharacter, sheet: { vitals: { hpMax: 20, hpCurrent: 20 }, trackedResources: [] } };
      const leveled = {
        ...before,
        level: 5,
        classes: [{ className: 'Wizard', level: 5 }],
        sheet: { vitals: { hpMax: 25, hpCurrent: 25 }, trackedResources: [] },
        levelUpUndo: {
          label: 'Wizard 5',
          className: 'Wizard',
          level: 4,
          classes: [{ className: 'Wizard', level: 4 }],
          levelUpChecklist: {},
          sheet: { vitals: { hpMax: 20, hpCurrent: 20 }, trackedResources: [] },
        },
      };
      const handleUpdate = vi.fn();
      const handleClose = vi.fn();
      render(
        <LevelUpModal
          isOpen={true}
          onClose={handleClose}
          character={leveled}
          initialMode="levelup"
          onConfirmLevelUp={vi.fn()}
          onUpdateCharacter={handleUpdate}
        />
      );
      const undo = screen.getByRole('button', { name: 'Undo Level Up (Wizard 5)' });
      fireEvent.click(undo);
      expect(handleUpdate).not.toHaveBeenCalled();
      expect(undo).toHaveTextContent('Undo Level Up');
      expect(undo).toHaveAttribute('aria-label', 'Click again to undo level up (Wizard 5)');
      fireEvent.click(undo);
      const restored = handleUpdate.mock.calls[0][0];
      expect(restored.level).toBe(4);
      expect(restored.sheet.vitals.hpMax).toBe(20);
      expect(restored.levelUpUndo).toBeUndefined();
      expect(handleClose).toHaveBeenCalled();
    });

    it('hides Undo when there is nothing to undo', () => {
      render(
        <LevelUpModal
          isOpen={true}
          onClose={vi.fn()}
          character={mockCharacter}
          initialMode="levelup"
          onConfirmLevelUp={vi.fn()}
          onUpdateCharacter={vi.fn()}
        />
      );
      expect(screen.queryByRole('button', { name: /Undo Level Up/ })).not.toBeInTheDocument();
    });
  });

  describe('skill choices', () => {
    it('picks Scholar expertise in the review and skips the feature entry', async () => {
      const wizard = {
        id: 'w1',
        name: 'Gale',
        ruleset: '2024',
        className: 'Wizard',
        level: 1,
        classes: [{ className: 'Wizard', level: 1 }],
        levelUpChecklist: {},
        sheet: {
          abilities: { int: 16, con: 12 },
          skills: { arcana: 'proficient', history: 'proficient', stealth: 'proficient' },
          vitals: { hpMax: 7, hpCurrent: 7 },
          trackedResources: [],
          feats: [],
        },
      };
      const handleConfirm = vi.fn();
      render(
        <LevelUpModal
          isOpen={true}
          onClose={vi.fn()}
          character={wizard}
          initialMode="levelup"
          onConfirmLevelUp={handleConfirm}
          onUpdateCharacter={vi.fn()}
        />
      );
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      expect(await screen.findByText(/Choose 1 Skill for Expertise/, {}, { timeout: 3000 })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Stealth' })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Arcana' }));
      expect(screen.getByText(/\(1\/1\)/)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Level Up' }));
      const confirmed = handleConfirm.mock.calls[0][0];
      expect(confirmed.sheet.skills.arcana).toBe('expertise');
      expect(confirmed.sheet.trackedResources.some((r) => r.name === 'Scholar')).toBe(false);
    });
  });

  describe('subclass picker', () => {
    const renderFighter = (cls) =>
      render(
        <LevelUpModal
          isOpen={true}
          onClose={vi.fn()}
          character={{ id: 'f', name: 'F', ruleset: '2024', className: 'Fighter', level: cls.level, classes: [cls] }}
          initialMode="levelup"
          onConfirmLevelUp={vi.fn()}
          onUpdateCharacter={vi.fn()}
        />
      );

    it('is hidden once the class has a subclass', () => {
      renderFighter({ className: 'Fighter', level: 3, subclass: 'Champion' });
      expect(screen.queryByLabelText(/Select Martial Archetype/i)).not.toBeInTheDocument();
    });

    it('is offered past the subclass level when none was chosen', () => {
      renderFighter({ className: 'Fighter', level: 4 });
      expect(screen.getByLabelText(/Select Martial Archetype/i)).toBeInTheDocument();
    });

    it('is hidden before the subclass level', () => {
      renderFighter({ className: 'Fighter', level: 1 });
      expect(screen.queryByLabelText(/Select Martial Archetype/i)).not.toBeInTheDocument();
    });
  });

  describe('either/or features', () => {
    const makeMulticlasser = (abilities) => ({
      id: 'mc1',
      name: 'Karlach',
      ruleset: '2024',
      className: 'Wizard',
      level: 2,
      classes: [{ className: 'Wizard', level: 2 }],
      levelUpChecklist: {},
      sheet: {
        identity: {},
        abilities,
        skills: { arcana: 'proficient' },
        vitals: { hpMax: 12, hpCurrent: 12 },
        trackedResources: [],
        feats: [],
        proficiencies: { armor: [], weapons: ['Simple Weapons'], tools: [], languages: [] },
      },
    });
    const renderMulticlass = (character, onConfirm = vi.fn()) => {
      render(
        <LevelUpModal
          isOpen={true}
          onClose={vi.fn()}
          character={character}
          initialMode="levelup"
          onConfirmLevelUp={onConfirm}
          onUpdateCharacter={vi.fn()}
        />
      );
      fireEvent.click(screen.getByRole('radio', { name: /New Class/i }));
      fireEvent.change(screen.getByLabelText('Select new multiclass'), { target: { value: 'Ranger' } });
    };

    it('shows what a new class needs and which scores fall short, without blocking', () => {
      renderMulticlass(makeMulticlasser({ str: 8, dex: 14, con: 12, int: 16, wis: 10, cha: 10 }));
      const note = screen.getByTestId('multiclass-requirements');
      expect(note).toHaveTextContent('Ranger Needs DEX 13 and WIS 13');
      expect(note).toHaveTextContent('Not Met: Ranger (WIS 10)');
      expect(screen.getByRole('button', { name: 'Next' })).not.toBeDisabled();
    });

    it('says the requirements are met when they are', () => {
      renderMulticlass(makeMulticlasser({ str: 8, dex: 14, con: 12, int: 16, wis: 13, cha: 10 }));
      const note = screen.getByTestId('multiclass-requirements');
      expect(note).toHaveTextContent('Ranger Needs DEX 13 and WIS 13');
      expect(note).not.toHaveTextContent('Not Met');
    });

    it('lists the proficiencies a new class gives and adds them with the picked skill', async () => {
      const handleConfirm = vi.fn();
      renderMulticlass(makeMulticlasser({ str: 8, dex: 14, con: 12, int: 16, wis: 13, cha: 10 }), handleConfirm);
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      const gained = await screen.findByTestId('multiclass-proficiencies', {}, { timeout: 3000 });
      expect(gained).toHaveTextContent('Light Armor, Medium Armor, Shield, Martial Weapons');
      fireEvent.click(screen.getByRole('button', { name: 'Stealth' }));
      fireEvent.click(screen.getByRole('button', { name: 'Level Up' }));
      const next = handleConfirm.mock.calls[0][0];
      expect(next.sheet.proficiencies.weapons).toEqual(['Simple Weapons', 'Martial Weapons']);
      expect(next.sheet.proficiencies.armor).toEqual(['Light Armor', 'Medium Armor', 'Shield']);
      expect(next.sheet.skills.stealth).toBe('proficient');
    });

    it('picks one Blessed Strikes option in the review', async () => {
      const cleric = {
        id: 'cl1',
        name: 'Shadowheart',
        ruleset: '2024',
        className: 'Cleric',
        level: 6,
        classes: [{ className: 'Cleric', level: 6, subclass: 'Life Domain' }],
        levelUpChecklist: {},
        sheet: {
          identity: { subclass: 'Life Domain' },
          abilities: { wis: 16, con: 12 },
          skills: {},
          vitals: { hpMax: 40, hpCurrent: 40 },
          trackedResources: [],
          feats: [],
        },
      };
      const handleConfirm = vi.fn();
      render(
        <LevelUpModal
          isOpen={true}
          onClose={vi.fn()}
          character={cleric}
          initialMode="levelup"
          onConfirmLevelUp={handleConfirm}
          onUpdateCharacter={vi.fn()}
        />
      );
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      const picker = await screen.findByTestId('option-picker-Blessed Strikes', {}, { timeout: 3000 });
      fireEvent.click(within(picker).getByRole('button', { name: 'Divine Strike' }));

      fireEvent.click(screen.getByRole('button', { name: 'Level Up' }));
      const names = handleConfirm.mock.calls[0][0].sheet.trackedResources.map((r) => r.name);
      expect(names).toContain('Blessed Strikes: Divine Strike');
      expect(names).not.toContain('Potent Spellcasting');
      expect(names).not.toContain('Divine Strike');
    });
  });
});
