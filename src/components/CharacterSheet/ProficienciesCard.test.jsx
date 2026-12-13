import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import ProficienciesCard from './ProficienciesCard';

vi.mock('../../utils/itemsCatalogue', () => ({
  loadItemsCatalogue: () => Promise.resolve([]),
}));

describe('ProficienciesCard', () => {
  const mockProficiencies = {
    armor: ['Light Armor', 'Medium Armor'],
    weapons: ['Simple Weapons'],
    tools: ["Thieves' Tools"],
    languages: ['Common', 'Elvish'],
  };

  it('renders all four categories with tag chips', () => {
    render(<ProficienciesCard proficiencies={mockProficiencies} onUpdateProficiencies={() => {}} />);
    expect(screen.getByText('Light Armor')).toBeInTheDocument();
    expect(screen.getByText('Simple Weapons')).toBeInTheDocument();
    expect(screen.getByText("Thieves' Tools")).toBeInTheDocument();
    expect(screen.getByText('Common')).toBeInTheDocument();
    expect(screen.getByText('Elvish')).toBeInTheDocument();
  });

  it('hides remove buttons and add buttons when isEditing is false', () => {
    render(<ProficienciesCard proficiencies={mockProficiencies} isEditing={false} onUpdateProficiencies={() => {}} />);
    expect(screen.queryByLabelText('Remove Elvish language')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Add armor proficiency')).not.toBeInTheDocument();
  });

  it('allows removing an existing proficiency chip when isEditing is true', () => {
    const handleUpdate = vi.fn();
    render(<ProficienciesCard proficiencies={mockProficiencies} isEditing={true} onUpdateProficiencies={handleUpdate} />);
    const removeBtn = screen.getByLabelText('Remove Elvish language');
    fireEvent.click(removeBtn);

    expect(handleUpdate).toHaveBeenCalledWith(expect.objectContaining({
      languages: ['Common'],
    }));
  });

  it('allows adding a new chip to a category when isEditing is true', () => {
    const handleUpdate = vi.fn();
    render(<ProficienciesCard proficiencies={mockProficiencies} isEditing={true} onUpdateProficiencies={handleUpdate} />);

    const openAddBtn = screen.getByLabelText('Add armor proficiency');
    fireEvent.click(openAddBtn);

    const input = screen.getByPlaceholderText('e.g. Shields');
    fireEvent.change(input, { target: { value: 'Shields' } });

    const submitBtn = screen.getByRole('button', { name: 'Add' });
    fireEvent.click(submitBtn);

    expect(handleUpdate).toHaveBeenCalledWith(expect.objectContaining({
      armor: expect.arrayContaining(['Light Armor', 'Medium Armor', 'Shields']),
    }));

    // Form stays persistent after submit
    expect(screen.getByPlaceholderText('e.g. Shields')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('e.g. Shields').value).toBe('');

    // Clicking outside closes the form
    fireEvent.pointerDown(document.body);
    expect(screen.queryByPlaceholderText('e.g. Shields')).not.toBeInTheDocument();
  });

  it('renders proficiency tag chips with Level 3 bg-dnd-panel/70', () => {
    render(<ProficienciesCard proficiencies={mockProficiencies} onUpdateProficiencies={() => {}} />);
    const chip = screen.getByText('Light Armor').closest('.group');
    expect(chip.className).toContain('bg-dnd-panel/70');
  });

  it('fills the field from a clicked suggestion without adding it', () => {
    const handleUpdate = vi.fn();
    render(<ProficienciesCard proficiencies={mockProficiencies} isEditing={true} onUpdateProficiencies={handleUpdate} />);
    fireEvent.click(screen.getByLabelText('Add weapons proficiency'));
    const input = screen.getByPlaceholderText('e.g. Simple Weapons');
    fireEvent.change(input, { target: { value: 'mart' } });

    const listbox = screen.getByRole('listbox');
    expect(within(listbox).getByText('Martial Weapons')).toBeInTheDocument();
    expect(within(listbox).getByText('Martial Weapons with the Finesse or Light Property')).toBeInTheDocument();

    fireEvent.mouseDown(within(listbox).getByText('Martial Weapons'));
    expect(handleUpdate).not.toHaveBeenCalled();
    expect(input.value).toBe('Martial Weapons');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(handleUpdate).toHaveBeenCalledWith(expect.objectContaining({
      weapons: ['Simple Weapons', 'Martial Weapons'],
    }));
    expect(input.value).toBe('');
  });

  it('fills the field from a highlighted suggestion on Enter, then adds on the next Enter', () => {
    const handleUpdate = vi.fn();
    render(<ProficienciesCard proficiencies={mockProficiencies} isEditing={true} onUpdateProficiencies={handleUpdate} />);
    fireEvent.click(screen.getByLabelText('Add weapons proficiency'));
    const input = screen.getByPlaceholderText('e.g. Simple Weapons');
    fireEvent.change(input, { target: { value: 'mart' } });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(handleUpdate).not.toHaveBeenCalled();
    expect(input.value).toBe('Martial Weapons');

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(handleUpdate).toHaveBeenCalledWith(expect.objectContaining({
      weapons: ['Simple Weapons', 'Martial Weapons'],
    }));
  });

  it('does not suggest entries the character already has', () => {
    render(<ProficienciesCard proficiencies={mockProficiencies} isEditing={true} onUpdateProficiencies={() => {}} />);
    fireEvent.click(screen.getByLabelText('Add weapons proficiency'));
    fireEvent.change(screen.getByPlaceholderText('e.g. Simple Weapons'), { target: { value: 'simple' } });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('adds typed text with Enter and keeps the input open', () => {
    const handleUpdate = vi.fn();
    render(<ProficienciesCard proficiencies={mockProficiencies} isEditing={true} onUpdateProficiencies={handleUpdate} />);
    fireEvent.click(screen.getByLabelText('Add languages proficiency'));
    const input = screen.getByPlaceholderText('e.g. Draconic');
    fireEvent.change(input, { target: { value: 'Aquan' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(handleUpdate).toHaveBeenCalledWith(expect.objectContaining({
      languages: ['Common', 'Elvish', 'Aquan'],
    }));
    expect(screen.getByPlaceholderText('e.g. Draconic')).toBeInTheDocument();
  });

  it('does not add a duplicate entry', () => {
    const handleUpdate = vi.fn();
    render(<ProficienciesCard proficiencies={mockProficiencies} isEditing={true} onUpdateProficiencies={handleUpdate} />);
    fireEvent.click(screen.getByLabelText('Add languages proficiency'));
    const input = screen.getByPlaceholderText('e.g. Draconic');
    fireEvent.change(input, { target: { value: 'elvish' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(handleUpdate).not.toHaveBeenCalled();
  });

  it('shows feat-granted weapon proficiencies as chips that cannot be removed', () => {
    const feats = [{ name: 'Tavern Brawler', description: 'Improvised Weaponry: You have proficiency with improvised weapons.' }];
    render(<ProficienciesCard proficiencies={mockProficiencies} feats={feats} isEditing={true} onUpdateProficiencies={() => {}} />);
    const chip = screen.getByText('Improvised Weapons').closest('[data-testid="granted-proficiency"]');
    expect(chip).toHaveAttribute('title', 'From Tavern Brawler');
    expect(screen.queryByLabelText('Remove Improvised Weapons weapon')).not.toBeInTheDocument();
  });

  it('skips a feat grant the list already has', () => {
    const feats = [{ name: 'Martial Weapon Training', description: 'You gain proficiency with Martial weapons.' }];
    render(
      <ProficienciesCard
        proficiencies={{ ...mockProficiencies, weapons: ['Martial Weapons'] }}
        feats={feats}
        onUpdateProficiencies={() => {}}
      />
    );
    expect(screen.getAllByText('Martial Weapons')).toHaveLength(1);
    expect(screen.queryByTestId('granted-proficiency')).not.toBeInTheDocument();
  });

  it('uses min-w-0 on the add proficiency input so narrow mobile forms do not overflow', () => {
    render(<ProficienciesCard proficiencies={mockProficiencies} isEditing={true} onUpdateProficiencies={() => {}} />);
    fireEvent.click(screen.getByLabelText('Add armor proficiency'));
    const input = screen.getByPlaceholderText('e.g. Shields');
    expect(input).toHaveClass('min-w-0');
  });
});
