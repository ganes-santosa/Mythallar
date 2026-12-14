import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import SpellbookView from './SpellbookView';

const mockCatalog = {
  fireball: {
    id: 'fireball',
    name: 'Fireball',
    level: 3,
    school: 'Evocation',
    time: '1 action',
    range: '150 feet',
    entries: ['A bright streak flashes.'],
  },
  'acid-splash': {
    id: 'acid-splash',
    name: 'Acid Splash',
    level: 0,
    school: 'Conjuration',
    time: '1 action',
    range: '60 feet',
  },
};

const mockCharacter = {
  id: 'char_1',
  name: 'Mordenkainen',
  className: 'Wizard',
  level: 5,
  spells: [
    { id: 'fireball', prepared: true },
    { id: 'acid-splash', prepared: false },
  ],
};

const limitPill = (kind) => screen.getByTestId(`${kind}-count`).closest('[data-testid="count-pill"]');

describe('SpellbookView', () => {
  it('ignores saved spell ids missing from the catalog (e.g. removed upstream)', () => {
    const orphaned = { ...mockCharacter, spells: [...mockCharacter.spells, { id: 'gone-spell', prepared: true }] };
    render(
      <SpellbookView
        character={orphaned}
        catalog={mockCatalog}
        onTogglePrepare={vi.fn()}
        onCastSpell={vi.fn()}
        onRemoveSpell={vi.fn()}
        onAddSpell={vi.fn()}
        onSelectSpell={vi.fn()}
      />
    );
    expect(screen.getByText('Fireball')).toBeInTheDocument();
    expect(screen.queryByText(/gone-spell/i)).not.toBeInTheDocument();
  });

  it('renders spells grouped into level sections', () => {
    render(
      <SpellbookView
        character={mockCharacter}
        catalog={mockCatalog}
        onTogglePrepare={vi.fn()}
        onCastSpell={vi.fn()}
        onRemoveSpell={vi.fn()}
        onAddSpell={vi.fn()}
        onSelectSpell={vi.fn()}
      />
    );

    expect(screen.getAllByText(/Cantrips/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/3rd Level/i).length).toBeGreaterThan(0);
    expect(screen.getByText('Fireball')).toBeInTheDocument();
    expect(screen.getByText('Acid Splash')).toBeInTheDocument();

    // Toggling one level group only collapses that level, keeping other levels open
    const lvl3Btn = screen.getByRole('button', { name: /3rd Level Spells/i });
    expect(lvl3Btn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('spellbook-level-content-3')).toHaveClass('grid-rows-[1fr]');

    fireEvent.click(lvl3Btn);
    expect(lvl3Btn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByTestId('spellbook-level-content-3')).toHaveClass('grid-rows-[0fr]');
    expect(screen.getByTestId('spellbook-level-content-0')).toHaveClass('grid-rows-[1fr]');

    // Toggling it again re-opens it while Cantrips stays open
    fireEvent.click(lvl3Btn);
    expect(lvl3Btn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('spellbook-level-content-3')).toHaveClass('grid-rows-[1fr]');
  });

  it('triggers onTogglePrepare when star/prepare button is clicked', () => {
    const handleToggle = vi.fn();
    render(
      <SpellbookView
        character={mockCharacter}
        catalog={mockCatalog}
        onTogglePrepare={handleToggle}
        onCastSpell={vi.fn()}
        onRemoveSpell={vi.fn()}
        onAddSpell={vi.fn()}
        onSelectSpell={vi.fn()}
      />
    );

    const prepBtn = screen.getByLabelText(/Toggle Prepared for Fireball/i);
    fireEvent.click(prepBtn);
    expect(handleToggle).toHaveBeenCalledWith('fireball');
  });

  it('toggles between the list and a 2-column compact view from the header', () => {
    render(<SpellbookView character={mockCharacter} catalog={mockCatalog} onTogglePrepare={vi.fn()} />);

    expect(screen.getByTestId('spellbook-level-content-3')).toBeInTheDocument();
    expect(screen.queryByTestId('spellbook-compact-grid-3')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Switch to compact spellbook view'));

    expect(screen.getByTestId('spellbook-compact-grid-3')).toHaveClass('grid-cols-2');
    expect(screen.getByTestId('spellbook-compact-grid-0')).toHaveClass('grid-cols-2');
    expect(screen.getByLabelText('Switch to list spellbook view')).toBeInTheDocument();
    expect(screen.getByText(/3rd Level Spells/i)).toBeInTheDocument();
  });

  it('prepares a spell by clicking its compact card', () => {
    const handleToggle = vi.fn();
    render(<SpellbookView character={mockCharacter} catalog={mockCatalog} onTogglePrepare={handleToggle} />);

    fireEvent.click(screen.getByLabelText('Switch to compact spellbook view'));
    fireEvent.click(screen.getByTestId('spellbook-compact-card-fireball'));

    expect(handleToggle).toHaveBeenCalledWith('fireball');
  });

  it('keeps level collapse state when switching views', () => {
    render(<SpellbookView character={mockCharacter} catalog={mockCatalog} onTogglePrepare={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /3rd Level Spells/i }));
    fireEvent.click(screen.getByLabelText('Switch to compact spellbook view'));

    expect(screen.getByRole('button', { name: /3rd Level Spells/i })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByTestId('spellbook-level-content-3')).toHaveClass('grid-rows-[0fr]');
  });

  it('triggers onCastSpell when quick-cast button clicked', () => {
    const handleCast = vi.fn();
    render(
      <SpellbookView
        character={mockCharacter}
        catalog={mockCatalog}
        onTogglePrepare={vi.fn()}
        onCastSpell={handleCast}
        onRemoveSpell={vi.fn()}
        onAddSpell={vi.fn()}
        onSelectSpell={vi.fn()}
      />
    );

    const castBtn = screen.getByLabelText(/Quick-Cast Fireball/i);
    fireEvent.click(castBtn);
    expect(handleCast).toHaveBeenCalledWith(mockCatalog.fireball);
  });

  it('triggers onRemoveSpell when remove button clicked', () => {
    const handleRemove = vi.fn();
    render(
      <SpellbookView
        character={mockCharacter}
        catalog={mockCatalog}
        onTogglePrepare={vi.fn()}
        onCastSpell={vi.fn()}
        onRemoveSpell={handleRemove}
        onAddSpell={vi.fn()}
        onSelectSpell={vi.fn()}
      />
    );

    // Expand Fireball card first since Remove lives in expanded state
    fireEvent.click(screen.getByText('Fireball'));
    const removeBtn = screen.getByLabelText(/Remove Fireball from spellbook/i);
    fireEvent.click(removeBtn);
    expect(handleRemove).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Click again to remove Fireball/i)).toHaveClass('text-red-500', 'bg-red-950/70');
    fireEvent.click(screen.getByLabelText(/Click again to remove Fireball/i));
    expect(handleRemove).toHaveBeenCalledWith('fireball');
  });

  it('handles drag drop of a new spell into dropzone', () => {
    const handleAdd = vi.fn();
    const { container } = render(
      <SpellbookView
        character={mockCharacter}
        catalog={mockCatalog}
        onTogglePrepare={vi.fn()}
        onCastSpell={vi.fn()}
        onRemoveSpell={vi.fn()}
        onAddSpell={handleAdd}
        onSelectSpell={vi.fn()}
      />
    );

    const dropZone = container.querySelector('[data-testid="spellbook-dropzone"]');
    fireEvent.dragOver(dropZone, { dataTransfer: {} });
    fireEvent.drop(dropZone, {
      dataTransfer: { getData: () => 'shield' },
    });

    expect(handleAdd).toHaveBeenCalledWith('shield');
  });
  it('allows editing and resetting max prepared spells in Spellbook', () => {
    const handleUpdate = vi.fn();
    render(<SpellbookView character={{ ...mockCharacter, customMaxPrepared: 15 }} catalog={mockCatalog} onUpdateCharacter={handleUpdate} />);
    fireEvent.click(screen.getByRole('button', { name: 'Change Max Prepared' }));
    const input = screen.getByLabelText('Max Prepared');
    fireEvent.change(input, { target: { value: '12' } });
    expect(handleUpdate).toHaveBeenCalledWith(expect.objectContaining({ customMaxPrepared: 12 }));

    // A custom max can be reset to the class-table value
    fireEvent.click(screen.getByRole('button', { name: 'Reset Max Prepared to Auto' }));
    expect(handleUpdate.mock.calls.at(-1)[0]).not.toHaveProperty('customMaxPrepared');
  });

  it('shows Prepared / Known as a tracker pill where only the max number is clickable', () => {
    render(<SpellbookView character={{ ...mockCharacter, customMaxPrepared: 15 }} catalog={mockCatalog} onUpdateCharacter={vi.fn()} />);
    const pill = limitPill('prepared');
    expect(pill).toHaveClass('bg-dnd-card', 'shadow-sm', 'rounded-lg');
    // Clicking the pill no longer reads as "edit prepared spells": it has no toggle or hover
    expect(pill).not.toHaveClass('btn-hover');
    expect(screen.queryByRole('button', { name: 'Manage Max Prepared' })).not.toBeInTheDocument();
    expect(within(pill).getByText('Prepared:')).toHaveClass('text-slate-300');
    expect(screen.getByTestId('prepared-count')).toHaveClass('font-bold', 'text-dnd-gold');
    expect(within(pill).getByRole('button', { name: 'Change Max Prepared' })).toHaveTextContent('15');
    // The ? breakdown hint sits inside its own pill
    expect(pill).toContainElement(screen.getByRole('button', { name: 'Prepared spells limit breakdown' }));
  });

  it('does not count cantrips or copying spells toward the prepared spell limit', () => {
    const charWithPreparedCantripAndCopying = {
      ...mockCharacter,
      customMaxPrepared: 8,
      spells: [
        { id: 'acid-splash', prepared: true }, // cantrip (level 0): prepared, but excluded from limit
        { id: 'fireball', prepared: true, copying: true }, // copying: excluded from limit
      ],
    };

    render(
      <SpellbookView
        character={charWithPreparedCantripAndCopying}
        catalog={mockCatalog}
      />
    );

    expect(limitPill('prepared')).toHaveTextContent('Prepared: 0 / 8');
  });

  it('displays Copying badge, copying requirements hint popover, and Finish Copying two-click confirm for Wizard copying spells', () => {
    const handleFinishCopying = vi.fn();
    const wizardCopyingChar = {
      ...mockCharacter,
      className: 'Wizard',
      spells: [{ id: 'fireball', prepared: false, copying: true }],
    };

    render(
      <SpellbookView
        character={wizardCopyingChar}
        catalog={mockCatalog}
        onFinishCopying={handleFinishCopying}
      />
    );

    // Spell name is greyed out while copying
    const spellNameEl = screen.getByText('Fireball');
    expect(spellNameEl).toHaveClass('text-slate-500');

    // Closed summary text ('150 feet') is obfuscated into magical glyphs while preserving structure
    expect(screen.queryByText('150 feet')).not.toBeInTheDocument();

    // Copying tag shown with Cast-button style, Prepare and Cast buttons hidden
    const copyingTag = screen.getByText('Copying');
    expect(copyingTag).toHaveClass('bg-dnd-panel', 'text-slate-300');
    expect(screen.queryByLabelText(/Toggle Prepared for Fireball/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Quick-Cast Fireball/i)).not.toBeInTheDocument();

    // Hint hidden until clicked
    expect(screen.queryByText(/Copying Requirements/i)).not.toBeInTheDocument();
    const hintBtn = screen.getByLabelText(/Copying requirements for Fireball/i);
    fireEvent.click(hintBtn);

    // 3rd-level spell: 6 hours, 150 gp; clicking hint does not expand accordion
    expect(screen.getByText(/Copying Requirements/i)).toBeInTheDocument();
    expect(screen.getByText(/6 hours/i)).toBeInTheDocument();
    expect(screen.getByText(/150 gp/i)).toBeInTheDocument();
    expect(screen.queryByText('Casting Time')).not.toBeInTheDocument();

    // Dismiss on outside click
    fireEvent.mouseDown(document.body);
    expect(screen.queryByText(/Copying Requirements/i)).not.toBeInTheDocument();

    // Expanding the card shows ??? for Casting Time, Range, Components, Duration, keeps subheaders & Source legible, and obfuscates description
    fireEvent.click(spellNameEl);
    expect(screen.getByText('Casting Time')).toBeInTheDocument();
    expect(screen.getByText('Range')).toBeInTheDocument();
    expect(screen.getByText('Components')).toBeInTheDocument();
    expect(screen.getByText('Duration')).toBeInTheDocument();
    expect(screen.getByText('Source')).toBeInTheDocument();
    expect(screen.getByText('PHB')).toBeInTheDocument();
    expect(screen.getAllByText('???').length).toBeGreaterThanOrEqual(4);
    expect(screen.queryByText('A bright streak flashes.')).not.toBeInTheDocument();
    const obfuscatedParagraph = screen.getByTestId('spellbook-entries-fireball');
    expect(obfuscatedParagraph.textContent).toHaveLength('A bright streak flashes.'.length);
    expect(obfuscatedParagraph.textContent.endsWith('.')).toBe(true);
    expect(obfuscatedParagraph.textContent.split(' ')).toHaveLength(4);

    // Finish Copying uses Cast-button style when unarmed, two-click confirm when clicked (keeps same visible text)
    const finishBtn = screen.getByLabelText(/Finish copying Fireball/i);
    expect(finishBtn).toHaveClass('bg-dnd-panel', 'text-slate-300');
    expect(finishBtn).toHaveTextContent('Finish Copying');
    fireEvent.click(finishBtn);
    expect(handleFinishCopying).not.toHaveBeenCalled();
    const armedBtn = screen.getByLabelText(/Click again to finish copying Fireball/i);
    expect(armedBtn).toHaveClass('ring-green-400/70');
    expect(armedBtn).toHaveTextContent('Finish Copying');
    fireEvent.click(armedBtn);
    expect(handleFinishCopying).toHaveBeenCalledWith('fireball');
  });

  it('greys out spells and removes Cast button when character has not reached required slot level', () => {
    // Level 1 Wizard only has 1st-level slots, so Fireball (level 3) is underlevel
    const lowLevelWizard = {
      id: 'char_low',
      name: 'Novice Mage',
      className: 'Wizard',
      level: 1,
      spells: [{ id: 'fireball', prepared: false, copying: false }],
    };

    const { rerender } = render(
      <SpellbookView
        character={lowLevelWizard}
        catalog={mockCatalog}
      />
    );

    // Fireball is greyed out and has no Cast or Prepare button
    expect(screen.getByText('Fireball')).toHaveClass('text-slate-500');
    expect(screen.queryByLabelText(/Quick-Cast Fireball/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Toggle Prepared for Fireball/i)).not.toBeInTheDocument();

    // When wizard reaches Level 5 (gets 3rd-level slots), Cast and Prepare buttons appear
    const highLevelWizard = {
      ...lowLevelWizard,
      level: 5,
    };

    rerender(
      <SpellbookView
        character={highLevelWizard}
        catalog={mockCatalog}
      />
    );

    expect(screen.getByText('Fireball')).toHaveClass('text-slate-100');
    expect(screen.getByLabelText(/Quick-Cast Fireball/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Toggle Prepared for Fireball/i)).toBeInTheDocument();
  });

  it('bypasses copying state when skipCopying is true', () => {
    const wizardCopyingChar = {
      ...mockCharacter,
      className: 'Wizard',
      spells: [{ id: 'fireball', prepared: false, copying: true }],
    };

    render(
      <SpellbookView
        character={wizardCopyingChar}
        catalog={mockCatalog}
        skipCopying={true}
      />
    );

    // No Copying badge, Prepare button is available
    expect(screen.queryByText('Copying')).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Toggle Prepared for Fireball/i)).toBeInTheDocument();
    expect(screen.getByText(/150 feet/)).toBeInTheDocument();
  });

  it('shows Finish Copying All only for Wizards with copying spells and confirms in two clicks', () => {
    const handleFinishAll = vi.fn();
    const wizardCopyingChar = {
      ...mockCharacter,
      className: 'Wizard',
      spells: [{ id: 'fireball', prepared: false, copying: true }],
    };

    const { rerender } = render(
      <SpellbookView
        character={wizardCopyingChar}
        catalog={mockCatalog}
        onFinishCopyingAll={handleFinishAll}
      />
    );

    const finishAllBtn = screen.getByLabelText(/Finish copying all spells/i);
    expect(finishAllBtn).toBeInTheDocument();
    expect(finishAllBtn).toHaveClass('text-slate-200');
    expect(finishAllBtn).not.toHaveClass('text-amber-300');
    expect(finishAllBtn).toHaveTextContent('Finish Copying All');

    // First click arms (keeps same visible text), second click confirms
    fireEvent.click(finishAllBtn);
    expect(handleFinishAll).not.toHaveBeenCalled();
    const armedAllBtn = screen.getByLabelText(/Click again to finish copying all spells/i);
    expect(armedAllBtn).toHaveClass('ring-green-400/70');
    expect(armedAllBtn).toHaveTextContent('Finish Copying All');
    fireEvent.click(armedAllBtn);
    expect(handleFinishAll).toHaveBeenCalledTimes(1);

    // Hidden when no spells are copying
    rerender(
      <SpellbookView
        character={{ ...wizardCopyingChar, spells: [{ id: 'fireball', prepared: false, copying: false }] }}
        catalog={mockCatalog}
        onFinishCopyingAll={handleFinishAll}
      />
    );
    expect(screen.queryByLabelText(/Finish copying all spells/i)).not.toBeInTheDocument();

    // Hidden for non-Wizard characters even if a spell has copying: true
    rerender(
      <SpellbookView
        character={{ ...wizardCopyingChar, className: 'Cleric' }}
        catalog={mockCatalog}
        onFinishCopyingAll={handleFinishAll}
      />
    );
    expect(screen.queryByLabelText(/Finish copying all spells/i)).not.toBeInTheDocument();
  });

  it('shows only Prepared card for pure prepared casters, only Known card for pure known casters (Bard), and both for multiclass', () => {
    const handleUpdate = vi.fn();

    // Pure Wizard: shows Prepared, hides Known
    const { rerender } = render(
      <SpellbookView
        character={mockCharacter}
        catalog={mockCatalog}
        onUpdateCharacter={handleUpdate}
      />
    );
    expect(screen.getByText('Prepared:')).toBeInTheDocument();
    expect(screen.queryByText('Known:')).not.toBeInTheDocument();

    // Pure Bard Lvl 5 (8 max known) with 1 leveled spell + 1 cantrip: shows Known (1 / 8), hides Prepared
    const bardChar = {
      id: 'char_bard',
      name: 'Scanlan',
      className: 'Bard',
      level: 5,
      spells: [
        { id: 'fireball', prepared: false },
        { id: 'acid-splash', prepared: true },
      ],
    };
    rerender(
      <SpellbookView
        character={bardChar}
        catalog={mockCatalog}
        onUpdateCharacter={handleUpdate}
      />
    );
    expect(screen.queryByText('Prepared:')).not.toBeInTheDocument();
    expect(screen.getByText('Known:')).toBeInTheDocument();
    expect(limitPill('known')).toHaveTextContent('Known: 1 / 8');

    // Allows editing Max Known
    fireEvent.click(screen.getByRole('button', { name: 'Change Max Known' }));
    const input = screen.getByLabelText('Max Known');
    fireEvent.change(input, { target: { value: '10' } });
    expect(handleUpdate).toHaveBeenCalledWith(expect.objectContaining({ customMaxKnown: 10 }));
    fireEvent.keyDown(input, { key: 'Enter' });

    // Multiclass Wizard 4 + Bard 2: shows both Prepared and Known
    rerender(
      <SpellbookView
        character={{
          ...bardChar,
          classes: [
            { className: 'Wizard', level: 4 },
            { className: 'Bard', level: 2 },
          ],
        }}
        catalog={mockCatalog}
        onUpdateCharacter={handleUpdate}
      />
    );
    expect(screen.getByText('Prepared:')).toBeInTheDocument();
    expect(screen.getByText('Known:')).toBeInTheDocument();

    // Turns red (text-red-400, like Attune and Mastery) when Prepared or Known count exceeds max limit
    rerender(
      <SpellbookView
        character={{
          ...mockCharacter,
          customMaxPrepared: 0,
        }}
        catalog={mockCatalog}
        onUpdateCharacter={handleUpdate}
      />
    );
    expect(limitPill('prepared')).toHaveTextContent('1 / 0');
    expect(screen.getByTestId('prepared-count')).toHaveClass('text-red-400');
    expect(screen.getByRole('button', { name: 'Change Max Prepared' })).toHaveClass('text-red-400');
  });

  it('does not count spells absent from catalog as prepared or known', () => {
    const handleUpdate = vi.fn();
    const charWithMissingSpell = {
      id: 'char_wiz',
      name: 'Wizard',
      className: 'Wizard',
      level: 5,
      spells: [
        { id: 'nonexistent-custom-spell', prepared: true, copying: false },
      ],
    };

    render(
      <SpellbookView
        character={charWithMissingSpell}
        catalog={mockCatalog}
        onUpdateCharacter={handleUpdate}
      />
    );

    expect(screen.getByText('Prepared:')).toBeInTheDocument();
    // Should be 0 / 8 (level 5 + INT mod 3 = 8), NOT 1 / 8
    expect(limitPill('prepared')).toHaveTextContent('Prepared: 0 / 8');
  });

  it('displays cantrips count as x / max cantrips and turns red when exceeding limit', () => {
    // mockCharacter is Wizard level 5 -> max 4 cantrips (from CANTRIPS_KNOWN_TABLE)
    // mockCharacter currently has 1 cantrip (acid-splash)
    render(
      <SpellbookView
        character={mockCharacter}
        catalog={mockCatalog}
      />
    );

    const cantripHeaderCount = screen.getByText('1 / 4 cantrips');
    expect(cantripHeaderCount).toBeInTheDocument();
    expect(cantripHeaderCount).not.toHaveClass('text-red-500');

    // Over the limit: customMaxCantrips set to 0 or 2 cantrips when max is 1
    const overLimitChar = {
      ...mockCharacter,
      customMaxCantrips: 0,
    };
    render(
      <SpellbookView
        character={overLimitChar}
        catalog={mockCatalog}
      />
    );
    const overCount = screen.getByText('1 / 0 cantrips');
    expect(overCount).toBeInTheDocument();
    expect(overCount).toHaveClass('text-red-500');
  });

  it('shows spell classes in expanded spellbook card detail view', () => {
    const catalogWithClasses = {
      ...mockCatalog,
      fireball: {
        ...mockCatalog.fireball,
        classes: ['Sorcerer', 'Wizard'],
      },
    };
    render(<SpellbookView character={mockCharacter} catalog={catalogWithClasses} />);
    fireEvent.click(screen.getByText('Fireball'));
    expect(screen.getByText('Classes:')).toBeInTheDocument();
    expect(screen.getByText('Sorcerer')).toBeInTheDocument();
    expect(screen.getByText('Wizard')).toBeInTheDocument();
  });

  it('filters spellbook spells via the expandable filter accordion', () => {
    const richCatalog = {
      fireball: {
        id: 'fireball',
        name: 'Fireball',
        level: 3,
        school: 'Evocation',
        classes: ['Sorcerer', 'Wizard'],
        concentration: false,
        ritual: false,
        components: { v: true, s: true, m: 'bat guano' },
      },
      detectMagic: {
        id: 'detectMagic',
        name: 'Detect Magic',
        level: 1,
        school: 'Divination',
        classes: ['Bard', 'Cleric', 'Wizard'],
        concentration: true,
        ritual: true,
        components: { v: true, s: true },
      },
      mistyStep: {
        id: 'mistyStep',
        name: 'Misty Step',
        level: 2,
        school: 'Conjuration',
        classes: ['Sorcerer', 'Warlock', 'Wizard'],
        concentration: false,
        ritual: false,
        components: { v: true },
      },
    };

    const charWithSpells = {
      id: 'char_filter',
      name: 'Mordenkainen',
      className: 'Wizard',
      level: 5,
      spells: [
        { id: 'fireball', prepared: true, copying: false },
        { id: 'detectMagic', prepared: false, copying: false },
        { id: 'mistyStep', prepared: false, copying: true },
      ],
    };

    render(<SpellbookView character={charWithSpells} catalog={richCatalog} />);

    // Filter button is collapsed initially, and uses the shared hover
    const filterToggle = screen.getByRole('button', { name: /Toggle Spellbook Filters/i });
    expect(filterToggle).toHaveClass('btn-hover');
    expect(screen.getByRole('button', { name: /Switch to (compact|list) spellbook view/i })).toHaveClass('btn-hover');
    expect(screen.getByRole('button', { name: 'Finish copying all spells' })).toHaveClass('btn-hover');
    expect(screen.queryByLabelText('Filter Spellbook by Level')).not.toBeInTheDocument();

    // Open filter accordion
    fireEvent.click(filterToggle);
    const levelSelect = screen.getByLabelText('Filter Spellbook by Level');
    expect(levelSelect.closest('.animate-accordion-down')).toBeInTheDocument();
    const classSelect = screen.getByLabelText('Filter Spellbook by Class');
    const schoolSelect = screen.getByLabelText('Filter Spellbook by School');

    // Filter by Level 1
    fireEvent.change(levelSelect, { target: { value: '1' } });
    expect(screen.getByText('Detect Magic')).toBeInTheDocument();
    expect(screen.queryByText('Fireball')).not.toBeInTheDocument();
    fireEvent.change(levelSelect, { target: { value: 'all' } });

    // Filter by Prepared
    fireEvent.click(screen.getByRole('button', { name: 'Prepared' }));
    expect(screen.getByText('Fireball')).toBeInTheDocument();
    expect(screen.queryByText('Detect Magic')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Prepared' }));

    // Filter by Copying
    fireEvent.click(screen.getByRole('button', { name: 'Copying' }));
    expect(screen.getByText('Misty Step')).toBeInTheDocument();
    expect(screen.queryByText('Fireball')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Copying' }));

    // Filter by Class (Cleric -> only Detect Magic)
    fireEvent.change(classSelect, { target: { value: 'Cleric' } });
    expect(screen.getByText('Detect Magic')).toBeInTheDocument();
    expect(screen.queryByText('Fireball')).not.toBeInTheDocument();
    fireEvent.change(classSelect, { target: { value: 'all' } });

    // Filter by School (Evocation -> only Fireball)
    fireEvent.change(schoolSelect, { target: { value: 'Evocation' } });
    expect(screen.getByText('Fireball')).toBeInTheDocument();
    expect(screen.queryByText('Detect Magic')).not.toBeInTheDocument();
    fireEvent.change(schoolSelect, { target: { value: 'all' } });

    // Filter by Concentration & Ritual
    fireEvent.click(screen.getByRole('button', { name: 'Concentration' }));
    expect(screen.getByText('Detect Magic')).toBeInTheDocument();
    expect(screen.queryByText('Fireball')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ritual' }));
    expect(screen.getByText('Detect Magic')).toBeInTheDocument();

    // Reset clears all filters
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByText('Fireball')).toBeInTheDocument();
    expect(screen.getByText('Detect Magic')).toBeInTheDocument();

    // Filter by M component -> only Fireball
    fireEvent.click(screen.getByRole('button', { name: 'M' }));
    expect(screen.getByText('Fireball')).toBeInTheDocument();
    expect(screen.queryByText('Detect Magic')).not.toBeInTheDocument();
  });

  it('renders spell note and allows adding/editing note for spell', () => {
    const handleUpdateNote = vi.fn();
    const charWithNote = {
      id: 'char_note',
      name: 'Mordenkainen',
      className: 'Wizard',
      level: 5,
      spells: [
        { id: 'fireball', prepared: true, note: 'Save for boss room' },
        { id: 'acid-splash', prepared: false },
      ],
    };

    render(
      <SpellbookView
        character={charWithNote}
        catalog={mockCatalog}
        onUpdateNote={handleUpdateNote}
      />
    );

    // Expand Fireball accordion
    fireEvent.click(screen.getByText('Fireball'));

    // Note should be visible
    expect(screen.getByText('Note:')).toBeInTheDocument();
    expect(screen.getByText('Save for boss room')).toBeInTheDocument();

    // Edit note
    fireEvent.click(screen.getByRole('button', { name: /Edit note for Fireball/i }));
    const textarea = screen.getByPlaceholderText(/Add a note for this spell/i);
    expect(textarea.value).toBe('Save for boss room');
    fireEvent.change(textarea, { target: { value: 'Save for undead boss' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Note/i }));

    expect(handleUpdateNote).toHaveBeenCalledWith('fireball', 'Save for undead boss');
  });

  it('renders MythallarLogo in the empty spellbook state', () => {
    render(
      <SpellbookView
        character={{ ...mockCharacter, spells: [] }}
        catalog={mockCatalog}
      />
    );
    expect(screen.getByText('Your Spellbook is Empty')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Mythallar Logo' })).toHaveClass('bg-slate-300');
  });

  it('toggles collapsed state on spellbook-dropzone while keeping content mounted for smooth transitions', () => {
    render(<SpellbookView character={mockCharacter} catalog={mockCatalog} />);

    const dropzone = screen.getByTestId('spellbook-dropzone');
    expect(dropzone).toHaveAttribute('data-collapsed', 'false');
    expect(screen.getByText('Fireball')).toBeInTheDocument();

    const collapseButton = screen.getByLabelText('Collapse Spellbook');
    fireEvent.click(collapseButton);

    expect(dropzone).toHaveAttribute('data-collapsed', 'true');
    // Content stays mounted in DOM so CSS height transition interpolates smoothly
    expect(screen.getByText('Fireball')).toBeInTheDocument();

    const expandButton = screen.getByLabelText('Expand Spellbook');
    fireEvent.click(expandButton);

    expect(dropzone).toHaveAttribute('data-collapsed', 'false');
    expect(screen.getByText('Fireball')).toBeInTheDocument();
  });

  it('renders search input matching inventory search bar dimensions and filters spells by name, school, and notes', () => {
    const charWithNotes = {
      ...mockCharacter,
      spells: [
        { id: 'fireball', prepared: true, note: 'favorite explosion' },
        { id: 'acid-splash', prepared: false },
      ],
    };

    render(<SpellbookView character={charWithNotes} catalog={mockCatalog} />);

    // Search bar is present with matching dimensions and classes
    const searchInput = screen.getByRole('textbox', { name: /Search spellbook/i });
    expect(searchInput).toBeInTheDocument();
    expect(searchInput).toHaveAttribute('placeholder', 'Search spellbook...');
    expect(searchInput.className).toContain('pl-7');
    expect(searchInput.className).toContain('pr-7');
    expect(searchInput.className).toContain('py-1');
    expect(searchInput.className).toContain('text-xs');
    expect(searchInput.className).toContain('rounded-lg');
    expect(searchInput.className).toContain('bg-dnd-card');

    // Initially both spells present
    expect(screen.getByText('Fireball')).toBeInTheDocument();
    expect(screen.getByText('Acid Splash')).toBeInTheDocument();

    // Search by spell name
    fireEvent.change(searchInput, { target: { value: 'fire' } });
    expect(screen.getByText('Fireball')).toBeInTheDocument();
    expect(screen.queryByText('Acid Splash')).not.toBeInTheDocument();

    // Search by school (Acid Splash is Conjuration)
    fireEvent.change(searchInput, { target: { value: 'conjuration' } });
    expect(screen.getByText('Acid Splash')).toBeInTheDocument();
    expect(screen.queryByText('Fireball')).not.toBeInTheDocument();

    // Search by spell note
    fireEvent.change(searchInput, { target: { value: 'explosion' } });
    expect(screen.getByText('Fireball')).toBeInTheDocument();
    expect(screen.queryByText('Acid Splash')).not.toBeInTheDocument();

    // Clear search using clear button
    const clearBtn = screen.getByRole('button', { name: /Clear search/i });
    fireEvent.click(clearBtn);
    expect(searchInput).toHaveValue('');
    expect(screen.getByText('Fireball')).toBeInTheDocument();
    expect(screen.getByText('Acid Splash')).toBeInTheDocument();
  });

  it('shows no spells matching message and resets search on click', () => {
    render(<SpellbookView character={mockCharacter} catalog={mockCatalog} />);

    const searchInput = screen.getByRole('textbox', { name: /Search spellbook/i });
    fireEvent.change(searchInput, { target: { value: 'meteor' } });

    expect(screen.queryByText('Fireball')).not.toBeInTheDocument();
    expect(screen.queryByText('Acid Splash')).not.toBeInTheDocument();
    expect(screen.getByText(/no spells matching "meteor"/i)).toBeInTheDocument();

    const resetBtn = screen.getByRole('button', { name: /Reset filters/i });
    fireEvent.click(resetBtn);

    expect(searchInput).toHaveValue('');
    expect(screen.getByText('Fireball')).toBeInTheDocument();
    expect(screen.getByText('Acid Splash')).toBeInTheDocument();
  });

  it('constrains Prepared/Known limit breakdown popover on mobile viewports', () => {
    render(
      <SpellbookView
        character={mockCharacter}
        catalog={mockCatalog}
      />
    );

    fireEvent.click(screen.getByLabelText(/Prepared spells limit breakdown/i));
    const popover = screen.getByText(/Prepared Limit per Class/i).closest('div.absolute');
    expect(popover).toHaveClass('max-sm:left-0', 'max-sm:right-auto', 'max-w-[calc(100vw-3rem)]');
  });

  it('filters spellbook by casting time (action, bonus, reaction, other) and resets on Reset', () => {
    const timedCatalog = {
      ...mockCatalog,
      'misty-step': {
        id: 'misty-step',
        name: 'Misty Step',
        level: 2,
        school: 'Conjuration',
        time: '1 bonus',
        range: 'Self',
      },
      shield: {
        id: 'shield',
        name: 'Shield',
        level: 1,
        school: 'Abjuration',
        time: '1 reaction',
        range: 'Self',
      },
      'find-familiar': {
        id: 'find-familiar',
        name: 'Find Familiar',
        level: 1,
        school: 'Conjuration',
        time: '1 hour',
        range: '10 feet',
      },
    };
    const timedChar = {
      ...mockCharacter,
      spells: [
        { id: 'fireball', prepared: true },
        { id: 'misty-step', prepared: true },
        { id: 'shield', prepared: true },
        { id: 'find-familiar', prepared: false },
      ],
    };

    render(<SpellbookView character={timedChar} catalog={timedCatalog} />);

    fireEvent.click(screen.getByRole('button', { name: /Filters/i }));

    const castingTimeSelect = screen.getByLabelText('Filter Spellbook by Casting Time');
    expect(castingTimeSelect).toHaveValue('all');
    expect(screen.getByRole('option', { name: 'All Casting Times' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Action' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Bonus Action' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Reaction' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Other' })).toBeInTheDocument();

    fireEvent.change(castingTimeSelect, { target: { value: 'bonus' } });
    expect(screen.getByText('Misty Step')).toBeInTheDocument();
    expect(screen.queryByText('Fireball')).not.toBeInTheDocument();
    expect(screen.queryByText('Shield')).not.toBeInTheDocument();
    expect(screen.queryByText('Find Familiar')).not.toBeInTheDocument();

    fireEvent.change(castingTimeSelect, { target: { value: 'reaction' } });
    expect(screen.getByText('Shield')).toBeInTheDocument();
    expect(screen.queryByText('Misty Step')).not.toBeInTheDocument();

    fireEvent.change(castingTimeSelect, { target: { value: 'other' } });
    expect(screen.getByText('Find Familiar')).toBeInTheDocument();
    expect(screen.queryByText('Fireball')).not.toBeInTheDocument();

    fireEvent.change(castingTimeSelect, { target: { value: 'action' } });
    expect(screen.getByText('Fireball')).toBeInTheDocument();
    expect(screen.queryByText('Find Familiar')).not.toBeInTheDocument();

    const resetBtn = screen.getByRole('button', { name: 'Reset' });
    fireEvent.click(resetBtn);
    expect(castingTimeSelect).toHaveValue('all');
    expect(screen.getByText('Fireball')).toBeInTheDocument();
    expect(screen.getByText('Misty Step')).toBeInTheDocument();
    expect(screen.getByText('Shield')).toBeInTheDocument();
    expect(screen.getByText('Find Familiar')).toBeInTheDocument();
  });
});
