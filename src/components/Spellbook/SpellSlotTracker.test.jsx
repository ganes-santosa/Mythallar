import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import SpellSlotTracker from './SpellSlotTracker';

const mockCharacter = {
  id: 'char_1',
  name: 'Mordenkainen',
  className: 'Wizard',
  level: 5,
  slotsUsed: {
    1: 1, // 1 used out of 4 (3 left)
    2: 0,
    3: 2, // 2 used out of 2 (0 left)
  },
  customSlots: {},
};

describe('SpellSlotTracker', () => {
  it('renders active spell levels and remaining slot counters', () => {
    render(
      <SpellSlotTracker
        character={mockCharacter}
        onUseSlot={vi.fn()}
        onRestoreSlot={vi.fn()}
        onUpdateMaxSlot={vi.fn()}
        onLongRest={vi.fn()}
        onShortRest={vi.fn()}
      />
    );

    expect(screen.getByText('1st Level')).toBeInTheDocument();
    expect(screen.getByText('2nd Level')).toBeInTheDocument();
    expect(screen.getByText('3rd Level')).toBeInTheDocument();
    expect(screen.getByText('3 / 4')).toBeInTheDocument();
  });

  it('handles slot pip click to use an available slot', () => {
    const handleUse = vi.fn();
    render(
      <SpellSlotTracker
        character={mockCharacter}
        onUseSlot={handleUse}
        onRestoreSlot={vi.fn()}
        onUpdateMaxSlot={vi.fn()}
        onLongRest={vi.fn()}
        onShortRest={vi.fn()}
      />
    );

    // Level 1 has 3 remaining pips
    const availablePip = screen.getAllByLabelText(/Use 1st Level slot/i)[0];
    fireEvent.click(availablePip);
    expect(handleUse).toHaveBeenCalledWith(1);
  });

  it('handles slot pip click to restore an expended slot', () => {
    const handleRestore = vi.fn();
    render(
      <SpellSlotTracker
        character={mockCharacter}
        onUseSlot={vi.fn()}
        onRestoreSlot={handleRestore}
        onUpdateMaxSlot={vi.fn()}
        onLongRest={vi.fn()}
        onShortRest={vi.fn()}
      />
    );

    // Level 1 has 1 expended pip
    const usedPip = screen.getByLabelText(/Restore 1st Level slot/i);
    fireEvent.click(usedPip);
    expect(handleRestore).toHaveBeenCalledWith(1);
  });

  it('directly changes remaining slots to pip clicked via onSetSlotsUsed', () => {
    const handleSetSlotsUsed = vi.fn();
    render(
      <SpellSlotTracker
        character={mockCharacter}
        onUseSlot={vi.fn()}
        onRestoreSlot={vi.fn()}
        onSetSlotsUsed={handleSetSlotsUsed}
        onUpdateMaxSlot={vi.fn()}
        onLongRest={vi.fn()}
        onShortRest={vi.fn()}
      />
    );

    // Click 2nd pip on 1st level (max 4 slots, clicking index 1 -> targetRemaining 2 -> used 2)
    const pips = screen.getAllByLabelText(/Use 1st Level slot/i);
    fireEvent.click(pips[1]);
    expect(handleSetSlotsUsed).toHaveBeenCalledWith(1, 2);
  });

  it('gives the rest and settings buttons the shared hover, but not while armed', () => {
    render(
      <SpellSlotTracker
        character={mockCharacter}
        onUseSlot={vi.fn()}
        onRestoreSlot={vi.fn()}
        onUpdateMaxSlot={vi.fn()}
        onLongRest={vi.fn()}
        onShortRest={vi.fn()}
      />
    );

    expect(screen.getByRole('button', { name: 'Short Rest' })).toHaveClass('btn-hover');
    expect(screen.getByRole('button', { name: 'Edit maximum spell slots' })).toHaveClass('btn-hover');
    const longRest = screen.getByRole('button', { name: 'Long Rest' });
    // Keeps its blue identity; only the hover is shared
    expect(longRest).toHaveClass('btn-hover', 'bg-blue-950/40');
    fireEvent.click(longRest);
    expect(screen.getByRole('button', { name: /Click again to confirm Long Rest/i })).not.toHaveClass('btn-hover');
  });

  it('calls onLongRest with two-click confirmation when Long Rest button is clicked', () => {
    const handleLongRest = vi.fn();
    render(
      <SpellSlotTracker
        character={mockCharacter}
        onUseSlot={vi.fn()}
        onRestoreSlot={vi.fn()}
        onUpdateMaxSlot={vi.fn()}
        onLongRest={handleLongRest}
        onShortRest={vi.fn()}
      />
    );

    const restBtn = screen.getByRole('button', { name: /^Long Rest$/i });
    fireEvent.click(restBtn);
    expect(handleLongRest).not.toHaveBeenCalled();

    // Armed state updates aria-label and turns icon green
    const confirmBtn = screen.getByRole('button', { name: /Click again to confirm Long Rest/i });
    const moonIcon = confirmBtn.querySelector('svg');
    expect(moonIcon).toHaveClass('text-green-400');

    fireEvent.click(confirmBtn);
    expect(handleLongRest).toHaveBeenCalledTimes(1);
  });

  it('allows editing max slots when Edit is toggled', () => {
    const handleUpdateMax = vi.fn();
    render(
      <SpellSlotTracker
        character={mockCharacter}
        onUseSlot={vi.fn()}
        onRestoreSlot={vi.fn()}
        onUpdateMaxSlot={handleUpdateMax}
        onLongRest={vi.fn()}
        onShortRest={vi.fn()}
      />
    );

    const editToggle = screen.getByRole('button', { name: /Edit maximum spell slots/i });
    fireEvent.click(editToggle);

    const plusBtn = screen.getByLabelText(/Increase max 1st Level slots/i);
    fireEvent.click(plusBtn);
    expect(handleUpdateMax).toHaveBeenCalledWith(1, 5); // 4 + 1 = 5
  });

  it('allows resetting max slots to rules default via reset button', () => {
    const handleResetMax = vi.fn();
    render(
      <SpellSlotTracker
        character={mockCharacter}
        onUseSlot={vi.fn()}
        onRestoreSlot={vi.fn()}
        onUpdateMaxSlot={vi.fn()}
        onResetMaxSlot={handleResetMax}
        onLongRest={vi.fn()}
        onShortRest={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Edit maximum spell slots/i }));
    const resetBtn = screen.getByLabelText(/Reset max 1st Level slots to default/i);
    fireEvent.click(resetBtn);
    expect(handleResetMax).toHaveBeenCalledWith(1);
  });


  it('renders spell slots without prepared controls', () => {
    render(<SpellSlotTracker character={mockCharacter} onLongRest={vi.fn()} onShortRest={vi.fn()} />);
    expect(screen.queryByLabelText(/Max Prepared/i)).not.toBeInTheDocument();
  });

  it('toggles hints for spell slot breakdown', () => {
    render(
      <SpellSlotTracker
        character={{
          id: 'char_2',
          name: 'Gandalf',
          classes: [
            { className: 'Wizard', level: 4 },
            { className: 'Cleric', level: 2 },
          ],
        }}
        onUseSlot={vi.fn()}
        onRestoreSlot={vi.fn()}
        onUpdateMaxSlot={vi.fn()}
        onLongRest={vi.fn()}
        onShortRest={vi.fn()}
      />
    );

    // Spell slot source breakdown hint
    const slotHintBtn = screen.getByLabelText(/Spell slots source breakdown/i);
    fireEvent.click(slotHintBtn);
    expect(screen.getByText(/Caster Level Breakdown/i)).toBeInTheDocument();
    expect(screen.getByText(/Wizard \(Level 4\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Cleric \(Level 2\)/i)).toBeInTheDocument();

  });

  it('displays separate Pact Magic accordion when character has Warlock levels', () => {
    const handleShortRest = vi.fn();
    render(
      <SpellSlotTracker
        character={{
          id: 'char_3',
          name: 'Locky',
          classes: [
            { className: 'Sorcerer', level: 3 },
            { className: 'Warlock', level: 2 },
          ],
          pactSlotsUsed: 0,
        }}
        onUseSlot={vi.fn()}
        onRestoreSlot={vi.fn()}
        onUpdateMaxSlot={vi.fn()}
        onLongRest={vi.fn()}
        onShortRest={handleShortRest}
      />
    );

    expect(screen.getByText(/Pact Magic \(Short Rest\)/i)).toBeInTheDocument();

    // Short Rest button inside Pact Magic section uses two-click confirm
    const shortRestBtn = screen.getByRole('button', { name: /Reset Pact Magic slots on Short Rest/i });
    expect(shortRestBtn).toHaveClass('bg-dnd-card');
    expect(shortRestBtn).toHaveClass('text-amber-200/80');
    expect(shortRestBtn.querySelector('svg')).toHaveClass('text-amber-400');
    fireEvent.click(shortRestBtn);
    expect(handleShortRest).not.toHaveBeenCalled();

    const armedBtn = screen.getByRole('button', { name: /Click again to confirm Short Rest/i });
    const sunIcon = armedBtn.querySelector('svg');
    expect(sunIcon).toHaveClass('text-green-400');

    fireEvent.click(armedBtn);
    expect(handleShortRest).toHaveBeenCalledTimes(1);
  });

  it('allows manual number input for max slots and clicking Done', () => {
    const handleUpdateMax = vi.fn();
    render(
      <SpellSlotTracker
        character={mockCharacter}
        onUseSlot={vi.fn()}
        onRestoreSlot={vi.fn()}
        onUpdateMaxSlot={handleUpdateMax}
        onLongRest={vi.fn()}
        onShortRest={vi.fn()}
      />
    );

    // Enter edit mode
    fireEvent.click(screen.getByRole('button', { name: /Edit maximum spell slots/i }));

    // Manual input in SlotLevelRow
    const maxInput = screen.getByRole('spinbutton', { name: /^Max 1st Level slots$/i });
    expect(maxInput).toBeInTheDocument();
    fireEvent.change(maxInput, { target: { value: '' } });
    expect(maxInput.value).toBe('');
    fireEvent.change(maxInput, { target: { value: '06' } });
    expect(maxInput.value).toBe('6');
    fireEvent.blur(maxInput);
    expect(handleUpdateMax).toHaveBeenCalledWith(1, 6);

    // Done button exits edit mode
    const doneBtn = screen.getByRole('button', { name: /Done editing max slots/i });
    fireEvent.click(doneBtn);
    expect(screen.queryByRole('spinbutton', { name: /^Max 1st Level slots$/i })).not.toBeInTheDocument();
  });

  it('renders standard short rest button with muted amber styling for non-wizards without pact slots', () => {
    const nonWizardChar = {
      ...mockCharacter,
      className: 'Cleric',
      classData: [{ name: 'Cleric', level: 5 }],
      slots: { 1: 4, 2: 3, 3: 2 },
    };
    render(
      <SpellSlotTracker
        character={nonWizardChar}
        onUseSlot={vi.fn()}
        onRestoreSlot={vi.fn()}
        onUpdateMaxSlot={vi.fn()}
        onLongRest={vi.fn()}
        onShortRest={vi.fn()}
      />
    );

    const shortRestBtn = screen.getByRole('button', { name: 'Short Rest' });
    expect(shortRestBtn).toHaveClass('bg-dnd-card');
    expect(shortRestBtn).toHaveClass('text-amber-200/80');
    expect(shortRestBtn.querySelector('svg')).toHaveClass('text-amber-400');
  });

  it('triggers onShortRest on Short Rest click', () => {
    const handleShortRest = vi.fn();
    render(
      <SpellSlotTracker
        character={mockCharacter}
        onUseSlot={vi.fn()}
        onRestoreSlot={vi.fn()}
        onUpdateMaxSlot={vi.fn()}
        onLongRest={vi.fn()}
        onShortRest={handleShortRest}
      />
    );

    const shortRestBtn = screen.getByRole('button', { name: 'Short Rest' });
    expect(shortRestBtn).toHaveClass('bg-dnd-card');
    expect(shortRestBtn).toHaveClass('text-amber-200/80');
    expect(shortRestBtn.querySelector('svg')).toHaveClass('text-amber-400');
    fireEvent.click(shortRestBtn);

    expect(handleShortRest).toHaveBeenCalledTimes(1);
  });

  it('renders slot level badge with Level 3 bg-dnd-panel/70', () => {
    render(
      <SpellSlotTracker
        character={mockCharacter}
        onUseSlot={vi.fn()}
        onRestoreSlot={vi.fn()}
        onUpdateMaxSlot={vi.fn()}
        onLongRest={vi.fn()}
        onShortRest={vi.fn()}
      />
    );

    const badge = screen.getByText('3 / 4');
    expect(badge.className).toContain('bg-dnd-panel/70');
  });

  it('supports custom title, icon, and hideRestButtons prop for Simulacrum', () => {
    const handleUpdateMax = vi.fn();
    render(
      <SpellSlotTracker
        title="Simulacrum Spell Slots"
        hideRestButtons={true}
        character={mockCharacter}
        onUseSlot={vi.fn()}
        onRestoreSlot={vi.fn()}
        onUpdateMaxSlot={handleUpdateMax}
      />
    );

    // Custom title is rendered
    expect(screen.getByRole('button', { name: 'Collapse Simulacrum Spell Slots' })).toBeInTheDocument();
    expect(screen.getByText('Simulacrum Spell Slots')).toBeInTheDocument();

    // Rest buttons are suppressed
    expect(screen.queryByRole('button', { name: 'Short Rest' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Long Rest' })).not.toBeInTheDocument();

    // Edit button remains available
    const editBtn = screen.getByRole('button', { name: /Edit maximum spell slots/i });
    expect(editBtn).toBeInTheDocument();
    fireEvent.click(editBtn);

    const doneBtn = screen.getByRole('button', { name: /Done editing max slots/i });
    expect(doneBtn).toBeInTheDocument();
  });

  it('uses mobile-friendly pip tap targets and viewport-safe hint popovers', () => {
    render(
      <SpellSlotTracker
        character={{
          ...mockCharacter,
          classes: [
            { className: 'Wizard', level: 3 },
            { className: 'Warlock', level: 2 },
          ],
        }}
        onUseSlot={vi.fn()}
        onRestoreSlot={vi.fn()}
        onUpdateMaxSlot={vi.fn()}
        onLongRest={vi.fn()}
        onShortRest={vi.fn()}
      />
    );

    const pip = screen.getAllByLabelText(/Use 1st Level slot/i)[0];
    expect(pip).toHaveClass('w-7', 'h-7', 'sm:w-5', 'sm:h-5');

    fireEvent.click(screen.getByLabelText(/Spell slots source breakdown/i));
    const slotsPopover = screen.getByText(/Caster Level Breakdown/i).closest('div.absolute');
    expect(slotsPopover).toHaveClass('max-w-[calc(100vw-3rem)]');

    fireEvent.click(screen.getByLabelText(/Pact magic source breakdown/i));
    const pactPopover = screen.getByText(/Pact Magic Slots/i).closest('div.absolute');
    expect(pactPopover).toHaveClass('max-w-[calc(100vw-3rem)]');
  });
});


