import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import CharacterHeader from './CharacterHeader';

const mockProfiles = [
  { id: 'c1', name: 'Mordenkainen', className: 'Wizard', level: 5 },
  { id: 'c2', name: 'Jareth', className: 'Warlock', level: 3 },
];

describe('CharacterHeader', () => {
  it('renders active character details and character level badge with edit button', () => {
    render(
      <CharacterHeader
        activeCharacter={mockProfiles[0]}
        profiles={mockProfiles}
        onUpdateCharacter={vi.fn()}
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onExport={vi.fn()}
        onImport={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Mordenkainen' })).toBeInTheDocument();
    expect(screen.getByText('Wizard')).toBeInTheDocument();
    expect(screen.getByText(/Character Level/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Edit Profile')).toBeInTheDocument();
  });

  it('triggers onUpdateCharacter when name is edited and saved', () => {
    const handleUpdate = vi.fn();
    render(
      <CharacterHeader
        activeCharacter={mockProfiles[0]}
        profiles={mockProfiles}
        onUpdateCharacter={handleUpdate}
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onExport={vi.fn()}
        onImport={vi.fn()}
      />
    );

    // Click single Edit Profile button
    fireEvent.click(screen.getByLabelText('Edit Profile'));

    const nameInput = screen.getByPlaceholderText('Character Name');
    fireEvent.change(nameInput, { target: { value: 'Bigby' } });

    // Click Done (Save Profile) button
    const saveBtn = screen.getByLabelText('Save Profile');
    fireEvent.click(saveBtn);
    expect(handleUpdate).toHaveBeenCalledWith(expect.objectContaining({ name: 'Bigby' }));
  });

  it('keeps class and level read-only in edit mode and displays legacy identity.subclass fallback', () => {
    const handleUpdate = vi.fn();
    const charWithLegacySub = {
      ...mockProfiles[0],
      sheet: { identity: { subclass: 'School of Evocation' } },
    };
    render(
      <CharacterHeader
        activeCharacter={charWithLegacySub}
        profiles={[charWithLegacySub, mockProfiles[1]]}
        onUpdateCharacter={handleUpdate}
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onExport={vi.fn()}
        onImport={vi.fn()}
      />
    );

    // Subclass reads "Wizard | School of Evocation": no brackets, in the muted subtitle tone
    const sub = screen.getByText('School of Evocation');
    expect(sub).toHaveClass('text-slate-400');
    expect(sub.previousElementSibling).toHaveTextContent('|');
    expect(sub.previousElementSibling.previousElementSibling).toHaveTextContent('Wizard');
    expect(screen.queryByText('(School of Evocation)')).not.toBeInTheDocument();

    // Click single Edit Profile button
    fireEvent.click(screen.getByLabelText('Edit Profile'));

    // Name input is visible, but class/level dropdowns and Add Class are removed
    expect(screen.getByPlaceholderText('Character Name')).toBeInTheDocument();
    expect(screen.queryByLabelText('Character Class 1')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Level for Wizard')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add Class/i })).not.toBeInTheDocument();
    expect(screen.getByText('Wizard')).toBeInTheDocument();
    expect(screen.getByText('School of Evocation')).toBeInTheDocument();

    // Click Done to finish editing
    fireEvent.click(screen.getByLabelText('Save Profile'));
    expect(screen.queryByPlaceholderText('Character Name')).not.toBeInTheDocument();
  });

  it('levels up character using Level Up modal popup', () => {
    const handleUpdate = vi.fn();
    render(
      <CharacterHeader
        activeCharacter={mockProfiles[0]}
        profiles={mockProfiles}
        onUpdateCharacter={handleUpdate}
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onExport={vi.fn()}
        onImport={vi.fn()}
      />
    );

    // Click Level Up button on card
    const levelUpBtn = screen.getByRole('button', { name: /^Level Up$/i });
    fireEvent.click(levelUpBtn);

    expect(screen.getByText(/Choose class for Level 6:/i)).toBeInTheDocument();

    // Submit Level Up button inside modal
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    const modalLevelUpBtn = screen.getAllByRole('button', { name: /^Level Up$/i })[1];
    fireEvent.click(modalLevelUpBtn);

    expect(handleUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        level: 6,
        classes: [{ className: 'Wizard', level: 6 }],
      })
    );
  });

  it('renders Level-Up Checklist badge on character name when tasks are pending and opens modal on click', () => {
    render(
      <CharacterHeader
        activeCharacter={mockProfiles[0]}
        profiles={mockProfiles}
        onUpdateCharacter={vi.fn()}
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onExport={vi.fn()}
        onImport={vi.fn()}
      />
    );

    const actionBadge = screen.getByRole('button', { name: 'Level-Up Checklist' });
    expect(actionBadge).toBeInTheDocument();
    fireEvent.click(actionBadge);

    expect(screen.getByRole('heading', { name: /Level-Up Checklist/i })).toBeInTheDocument();
    expect(screen.getByText('Hit Points & Hit Dice')).toBeInTheDocument();
  });

  it('allows multiclassing into a new class via Level Up modal popup', () => {
    const handleUpdate = vi.fn();
    render(
      <CharacterHeader
        activeCharacter={mockProfiles[0]}
        profiles={mockProfiles}
        onUpdateCharacter={handleUpdate}
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onExport={vi.fn()}
        onImport={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /^Level Up$/i }));

    // Select + New Class (Multiclass)
    const newClassRadio = screen.getByDisplayValue('__new_class__');
    fireEvent.click(newClassRadio);

    const multiclassSelect = screen.getByLabelText('Select new multiclass');
    fireEvent.change(multiclassSelect, { target: { value: 'Paladin' } });

    // Submit Level Up
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    const modalLevelUpBtn = screen.getAllByRole('button', { name: /^Level Up$/i })[1];
    fireEvent.click(modalLevelUpBtn);

    expect(handleUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        level: 6,
        classes: [
          { className: 'Wizard', level: 5 },
          { className: 'Paladin', level: 1 },
        ],
      })
    );
  });

  it('renders multiclass entries as read-only badges in edit mode without remove or add controls', () => {
    const handleUpdate = vi.fn();
    const multiclassChar = {
      id: 'c3',
      name: 'Elminster',
      className: 'Wizard',
      level: 6,
      classes: [
        { className: 'Wizard', level: 4, subclass: 'Evoker' },
        { className: 'Cleric', level: 2, subclass: 'Light Domain' },
      ],
    };

    render(
      <CharacterHeader
        activeCharacter={multiclassChar}
        profiles={[multiclassChar]}
        onUpdateCharacter={handleUpdate}
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onExport={vi.fn()}
        onImport={vi.fn()}
      />
    );

    fireEvent.click(screen.getByLabelText('Edit Profile'));

    expect(screen.getByText('Wizard')).toBeInTheDocument();
    expect(screen.getByText('Evoker')).toBeInTheDocument();
    expect(screen.getByText('Cleric')).toBeInTheDocument();
    expect(screen.getByText('Light Domain')).toBeInTheDocument();
    expect(screen.queryByLabelText('Remove Cleric')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add Class/i })).not.toBeInTheDocument();
  });

  it('wires onExport and onImport to CharacterManagerModal', () => {
    const handleExport = vi.fn();
    const handleImport = vi.fn();
    render(
      <CharacterHeader
        activeCharacter={mockProfiles[0]}
        profiles={mockProfiles}
        onUpdateCharacter={vi.fn()}
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onExport={handleExport}
        onImport={handleImport}
      />
    );

    // Open manager modal
    fireEvent.click(screen.getByRole('button', { name: /Manage Characters/i }));

    // Export button inside modal
    const exportBtn = screen.getByRole('button', { name: 'Export Mordenkainen' });
    expect(exportBtn).toBeInTheDocument();
    fireEvent.click(exportBtn);
    expect(handleExport).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Mordenkainen' })
    );

    // Import button inside modal
    const importBtn = screen.getByRole('button', { name: /Import Character JSON/i });
    expect(importBtn).toBeInTheDocument();
  });

  it('opens CharacterManagerModal when manage characters button is clicked', () => {
    const handleSelect = vi.fn();
    const handleDelete = vi.fn();
    render(
      <CharacterHeader
        activeCharacter={mockProfiles[0]}
        profiles={mockProfiles}
        onUpdateCharacter={vi.fn()}
        onSelectProfile={handleSelect}
        onCreateProfile={vi.fn()}
        onDeleteProfile={handleDelete}
        onExport={vi.fn()}
        onImport={vi.fn()}
      />
    );

    // Click button to open character manager modal
    const manageBtn = screen.getByRole('button', { name: /Manage Characters/i });
    fireEvent.click(manageBtn);

    // Modal is now open
    expect(screen.getByRole('heading', { level: 3, name: /Character Profiles/i })).toBeInTheDocument();

    // Can select other character from modal
    const switchBtn = screen.getByRole('button', { name: /Switch to Jareth/i });
    fireEvent.click(switchBtn);
    expect(handleSelect).toHaveBeenCalledWith('c2');
  });

  it('renders Simulacrum toggle button in edit mode and toggles simulacrum state', () => {
    const handleUpdate = vi.fn();
    const characterWithoutSim = {
      ...mockProfiles[0],
      sheet: { vitals: { hpMax: 40, ac: 15, spellcastingAbility: 'int' } },
    };

    const { rerender } = render(
      <CharacterHeader
        activeCharacter={characterWithoutSim}
        profiles={[characterWithoutSim]}
        onUpdateCharacter={handleUpdate}
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onExport={vi.fn()}
        onImport={vi.fn()}
      />
    );

    // Enter edit mode
    fireEvent.click(screen.getByLabelText('Edit Profile'));

    const simToggle = screen.getByRole('button', { name: 'Toggle Simulacrum' });
    expect(simToggle).toBeInTheDocument();
    expect(simToggle).toHaveAttribute('aria-pressed', 'false');

    // Click toggle to enable Simulacrum
    fireEvent.click(simToggle);
    expect(handleUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        simulacrum: expect.objectContaining({
          active: true,
          vitals: expect.objectContaining({
            hpCurrent: 20, // Math.floor(40 / 2)
            hpMax: 20,
            ac: 15,
          }),
        }),
      })
    );

    // When simulacrum is already active, clicking disables it
    const characterWithSim = {
      ...characterWithoutSim,
      simulacrum: {
        active: true,
        vitals: { hpCurrent: 20, hpMax: 20, ac: 15 },
      },
    };

    rerender(
      <CharacterHeader
        activeCharacter={characterWithSim}
        profiles={[characterWithSim]}
        onUpdateCharacter={handleUpdate}
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onExport={vi.fn()}
        onImport={vi.fn()}
      />
    );

    const activeToggle = screen.getByRole('button', { name: 'Toggle Simulacrum' });
    expect(activeToggle).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(activeToggle);
    expect(handleUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        simulacrum: expect.objectContaining({
          active: false,
        }),
      })
    );
  });

  it('keeps 21px height on Level Up button container in both full and icon-only states', () => {
    render(
      <CharacterHeader
        activeCharacter={mockProfiles[0]}
        profiles={mockProfiles}
        onUpdateCharacter={vi.fn()}
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onExport={vi.fn()}
        onImport={vi.fn()}
      />
    );

    const levelUpBtn = screen.getByRole('button', { name: /Level Up/i });
    expect(levelUpBtn).toHaveClass('h-[21px]');
  });
});
