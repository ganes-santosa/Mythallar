import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CharacterSheetHeader from './CharacterSheetHeader';

vi.mock('../../utils/builderData', () => ({
  loadBuilderData: vi.fn().mockResolvedValue({
    classes: [
      {
        name: 'Wizard',
        edition: '2024',
        subclasses: [
          {
            name: 'Diviner',
            shortName: 'Diviner',
            source: 'XPHB',
            features: [{ level: 3, name: 'Portent', description: 'Glimpse the future.' }],
          },
          {
            name: 'Abjurer',
            shortName: 'Abjurer',
            source: 'XPHB',
            features: [{ level: 3, name: 'Arcane Ward', description: 'Weave protective magic.' }],
          },
          {
            name: 'School of Evocation',
            shortName: 'Evocation',
            source: 'PHB',
            features: [{ level: 2, name: 'Sculpt Spells', description: 'Protect allies.' }],
          },
        ],
      },
      {
        name: 'Cleric',
        edition: '2024',
        subclasses: [
          {
            name: 'Life Domain',
            shortName: 'Life',
            source: 'XPHB',
            features: [{ level: 3, name: 'Disciple of Life', description: 'Healing spells restore extra HP.' }],
          },
          {
            name: 'Life Domain',
            shortName: 'Life',
            source: 'PHB',
            features: [{ level: 1, name: 'Disciple of Life (2014)', description: 'Legacy healing bonus.' }],
          },
          {
            name: 'Light Domain',
            shortName: 'Light',
            source: 'XPHB',
            features: [{ level: 3, name: 'Warding Flare', description: 'Interpose divine light.' }],
          },
        ],
      },
    ],
  }),
}));

const mockCharacter = {
  id: 'char-test-1',
  name: 'Aethelgard',
  className: 'Wizard',
  level: 5,
  classes: [
    { className: 'Wizard', level: 3 },
    { className: 'Cleric', level: 2 },
  ],
  sheet: {
    identity: {
      race: 'High Elf',
      subclass: 'Divination',
      background: 'Sage',
      portrait: 'data:image/webp;base64,mockWebpData',
    },
  },
};

describe('CharacterSheetHeader', () => {
  it('renders prominent portrait on the left and identity fields on the right', () => {
    render(
      <CharacterSheetHeader
        character={mockCharacter}
        profiles={[mockCharacter]}
        onUpdateCharacter={() => {}}
      />
    );

    // Portrait image exists
    const img = screen.getByRole('img', { name: 'Aethelgard' });
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute('src', 'data:image/webp;base64,mockWebpData');

    // Right-side info
    expect(screen.getByRole('heading', { level: 2, name: 'Aethelgard' })).toBeInTheDocument();
    expect(screen.getByText(/Character Level/i)).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();

    // Multiclass pills (primary class falls back to legacy identity.subclass)
    expect(screen.getByText('Wizard')).toBeInTheDocument();
    expect(screen.getByText('Divination')).toBeInTheDocument();
    expect(screen.getByText(/Lvl 3/i)).toBeInTheDocument();
    expect(screen.getByText('Cleric')).toBeInTheDocument();
    expect(screen.getByText(/Lvl 2/i)).toBeInTheDocument();

    // Row 3 displays Race / Species and Background (no duplicate Subclass / Tradition box)
    expect(screen.getByText('High Elf')).toBeInTheDocument();
    expect(screen.getByText('Sage')).toBeInTheDocument();
    expect(screen.queryByText('Subclass / Tradition')).not.toBeInTheDocument();
    expect(screen.queryByText('• Sage')).not.toBeInTheDocument();
  });

  it('renders placeholder avatar button when character has no portrait', () => {
    const noPortraitChar = {
      ...mockCharacter,
      sheet: {
        ...mockCharacter.sheet,
        identity: {
          race: 'Human',
          subclass: '',
          background: '',
          portrait: '',
        },
      },
    };

    render(
      <CharacterSheetHeader
        character={noPortraitChar}
        profiles={[noPortraitChar]}
        onUpdateCharacter={() => {}}
      />
    );

    expect(screen.getByText('Add Portrait')).toBeInTheDocument();
    const uploadBtn = screen.getByRole('button', { name: /Upload character portrait/i });
    expect(uploadBtn).toBeInTheDocument();
  });

  it('updates identity metadata field when user is editing and types in input', () => {
    const handleUpdate = vi.fn();
    render(
      <CharacterSheetHeader
        character={mockCharacter}
        profiles={[mockCharacter]}
        onUpdateCharacter={handleUpdate}
      />
    );

    // Enter edit mode
    const editBtn = screen.getByLabelText('Edit Profile');
    fireEvent.click(editBtn);

    const raceInput = screen.getByLabelText(/Race \/ Species/i);
    fireEvent.change(raceInput, { target: { value: 'Wood Elf' } });

    expect(handleUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        sheet: expect.objectContaining({
          identity: expect.objectContaining({
            race: 'Wood Elf',
          }),
        }),
      })
    );
  });

  it('allows inline editing of character name and classes', () => {
    const handleUpdate = vi.fn();
    render(
      <CharacterSheetHeader
        character={mockCharacter}
        profiles={[mockCharacter]}
        onUpdateCharacter={handleUpdate}
      />
    );

    const editBtn = screen.getByLabelText('Edit Profile');
    fireEvent.click(editBtn);

    const nameInput = screen.getByPlaceholderText('Character Name');
    fireEvent.change(nameInput, { target: { value: 'Aethelgard the Wise' } });

    const saveBtn = screen.getByLabelText('Save Profile');
    fireEvent.click(saveBtn);

    expect(handleUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Aethelgard the Wise',
      })
    );
  });

  it('renders Character Lore sub-accordion and allows editing text', () => {
    const handleUpdate = vi.fn();
    const charWithLore = {
      ...mockCharacter,
      sheet: {
        ...mockCharacter.sheet,
        identity: {
          ...mockCharacter.sheet.identity,
          lore: 'Born in Silverymoon under an eclipse.',
        },
      },
    };

    render(
      <CharacterSheetHeader
        character={charWithLore}
        profiles={[charWithLore]}
        onUpdateCharacter={handleUpdate}
      />
    );

    // Header exists
    expect(screen.getByText('Character Lore')).toBeInTheDocument();

    // Click Edit Character Lore opens editor and expands
    const editLoreBtn = screen.getByLabelText('Edit Character Lore');
    fireEvent.click(editLoreBtn);

    const textarea = screen.getByLabelText('Character Lore Text Editor');
    expect(textarea).toBeInTheDocument();
    expect(textarea.value).toBe('Born in Silverymoon under an eclipse.');

    fireEvent.change(textarea, { target: { value: 'Exiled scholar seeking Netherese relics.' } });

    // Click Save Character Lore
    const saveLoreBtn = screen.getByLabelText('Save Character Lore');
    fireEvent.click(saveLoreBtn);

    expect(handleUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        sheet: expect.objectContaining({
          identity: expect.objectContaining({
            lore: 'Exiled scholar seeking Netherese relics.',
          }),
        }),
      })
    );
  });

  it('allows expanding and collapsing Character Lore sub-accordion', () => {
    const charWithLore = {
      ...mockCharacter,
      sheet: {
        ...mockCharacter.sheet,
        identity: {
          ...mockCharacter.sheet.identity,
          lore: 'Born in Silverymoon under an eclipse.',
        },
      },
    };

    render(
      <CharacterSheetHeader
        character={charWithLore}
        profiles={[charWithLore]}
        onUpdateCharacter={() => {}}
      />
    );

    // Starts slim and collapsed
    const expandBtn = screen.getByLabelText('Expand Character Lore');
    expect(expandBtn).toBeInTheDocument();

    // Click to expand
    fireEvent.click(expandBtn);
    expect(screen.getByLabelText('Collapse Character Lore')).toBeInTheDocument();
    expect(screen.getByText('Born in Silverymoon under an eclipse.')).toBeInTheDocument();

    // Click to collapse
    fireEvent.click(screen.getByLabelText('Collapse Character Lore'));
    expect(screen.getByLabelText('Expand Character Lore')).toBeInTheDocument();
  });

  it('switches shared collapsible panel between Character Lore and Character Traits and edits traits', () => {
    const handleUpdate = vi.fn();
    const charWithLoreAndTraits = {
      ...mockCharacter,
      sheet: {
        ...mockCharacter.sheet,
        identity: {
          ...mockCharacter.sheet.identity,
          lore: 'Born in Silverymoon under an eclipse.',
          personalityTraits: 'Curious and soft-spoken.',
          ideals: 'Knowledge.',
          bonds: 'Ancient tome.',
          flaws: 'Hubris.',
        },
      },
    };

    render(
      <CharacterSheetHeader
        character={charWithLoreAndTraits}
        profiles={[charWithLoreAndTraits]}
        onUpdateCharacter={handleUpdate}
      />
    );

    // Expand Lore first
    fireEvent.click(screen.getByLabelText('Expand Character Lore'));
    expect(screen.getByLabelText('Collapse Character Lore')).toBeInTheDocument();
    expect(screen.getByText('Born in Silverymoon under an eclipse.')).toBeInTheDocument();

    // Click Character Traits pill while Lore is open -> closes Lore and opens Traits in shared panel
    fireEvent.click(screen.getByLabelText('Expand Character Traits'));
    expect(screen.getByLabelText('Expand Character Lore')).toBeInTheDocument();
    expect(screen.getByLabelText('Collapse Character Traits')).toBeInTheDocument();
    expect(screen.getByText('Curious and soft-spoken.')).toBeInTheDocument();
    expect(screen.getByText('Knowledge.')).toBeInTheDocument();
    expect(screen.getByText('Ancient tome.')).toBeInTheDocument();
    expect(screen.getByText('Hubris.')).toBeInTheDocument();

    // Edit traits and save
    fireEvent.click(screen.getByLabelText('Edit Character Traits'));
    const flawsInput = screen.getByLabelText('Flaws');
    fireEvent.change(flawsInput, { target: { value: 'Overconfident in arcane mastery.' } });
    fireEvent.click(screen.getByLabelText('Save Character Traits'));

    expect(handleUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        sheet: expect.objectContaining({
          identity: expect.objectContaining({
            personalityTraits: 'Curious and soft-spoken.',
            ideals: 'Knowledge.',
            bonds: 'Ancient tome.',
            flaws: 'Overconfident in arcane mastery.',
          }),
        }),
      })
    );
  });

  it('renders "No character lore written yet..." when empty and only allows editing via edit button', () => {
    const emptyLoreChar = {
      ...mockCharacter,
      sheet: {
        ...mockCharacter.sheet,
        identity: {
          ...mockCharacter.sheet.identity,
          lore: '',
          personalityTraits: '',
        },
      },
    };

    render(
      <CharacterSheetHeader
        character={emptyLoreChar}
        profiles={[emptyLoreChar]}
        onUpdateCharacter={() => {}}
      />
    );

    // Expand lore sub-accordion
    fireEvent.click(screen.getByLabelText('Expand Character Lore'));

    const emptyLoreText = screen.getByText('No character lore written yet...');
    expect(emptyLoreText).toBeInTheDocument();

    // Clicking the empty text does NOT enter edit mode
    fireEvent.click(emptyLoreText);
    expect(screen.queryByLabelText('Character Lore Text Editor')).not.toBeInTheDocument();

    // Switch to traits sub-accordion
    fireEvent.click(screen.getByLabelText('Expand Character Traits'));
    const noneTraits = screen.getAllByText('None');
    expect(noneTraits.length).toBeGreaterThan(0);

    // Clicking traits display box does NOT enter edit mode
    fireEvent.click(noneTraits[0]);
    expect(screen.queryByLabelText('Personality Traits')).not.toBeInTheDocument();

    // Editing only opens via edit button
    fireEvent.click(screen.getByLabelText('Edit Character Traits'));
    expect(screen.getByLabelText('Personality Traits')).toBeInTheDocument();
  });

  it('renders background on Row 3 (not duplicated inside Character Lore) and updates background on edit', () => {
    const handleUpdate = vi.fn();
    render(
      <CharacterSheetHeader
        character={mockCharacter}
        profiles={[mockCharacter]}
        onUpdateCharacter={handleUpdate}
      />
    );

    // Background is visible directly on Row 3 without expanding Lore
    expect(screen.getAllByText('Background')).toHaveLength(1);
    expect(screen.getByText('Sage')).toBeInTheDocument();

    // Expanding Lore does not duplicate Background
    const expandBtn = screen.getByLabelText('Expand Character Lore');
    fireEvent.click(expandBtn);
    expect(screen.getAllByText('Background')).toHaveLength(1);

    // Enter edit mode
    const editBtn = screen.getByLabelText('Edit Profile');
    fireEvent.click(editBtn);

    // Inline class/level dropdowns and Add Class are removed from Edit mode
    expect(screen.queryByLabelText('Character Class 1')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Level for Wizard')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add Class/i })).not.toBeInTheDocument();

    const bgInput = screen.getByLabelText('Background');
    fireEvent.change(bgInput, { target: { value: 'Cloistered Scholar' } });

    expect(handleUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        sheet: expect.objectContaining({
          identity: expect.objectContaining({
            background: 'Cloistered Scholar',
          }),
        }),
      })
    );
  });

  it('renders speed horizontally below race and subclass and allows updating walking speed and optional speeds', () => {
    const handleUpdate = vi.fn();
    const charWithSpeeds = {
      ...mockCharacter,
      sheet: {
        ...mockCharacter.sheet,
        vitals: {
          ...mockCharacter.sheet.vitals,
          speed: 30,
          speeds: { walk: 30, fly: 60 },
        },
      },
    };

    render(
      <CharacterSheetHeader
        character={charWithSpeeds}
        profiles={[charWithSpeeds]}
        onUpdateCharacter={handleUpdate}
      />
    );

    expect(screen.getByText('Walking Speed')).toBeInTheDocument();
    expect(screen.getByText('30 ft')).toBeInTheDocument();
    expect(screen.getByText('Fly:')).toBeInTheDocument();
    expect(screen.getByText('60 ft')).toBeInTheDocument();

    // Enter edit mode
    const editBtn = screen.getByLabelText('Edit Profile');
    fireEvent.click(editBtn);

    // Walking speed input
    const walkInput = screen.getByLabelText('Walking Speed');
    fireEvent.change(walkInput, { target: { value: '' } });
    expect(walkInput.value).toBe('');
    fireEvent.change(walkInput, { target: { value: '035' } });
    expect(walkInput.value).toBe('35');
    fireEvent.blur(walkInput);

    expect(handleUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        sheet: expect.objectContaining({
          vitals: expect.objectContaining({
            speed: 35,
            speeds: expect.objectContaining({ walk: 35 }),
          }),
        }),
      })
    );

    // Remove flying speed
    const removeFlyBtn = screen.getByLabelText('Remove Fly speed');
    fireEvent.click(removeFlyBtn);
    expect(handleUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        sheet: expect.objectContaining({
          vitals: expect.objectContaining({
            speeds: { walk: 30 },
          }),
        }),
      })
    );
  });

  it('allows adding optional speed types like swim or custom speed types via + Speed button', () => {
    const handleUpdate = vi.fn();
    render(
      <CharacterSheetHeader
        character={mockCharacter}
        profiles={[mockCharacter]}
        onUpdateCharacter={handleUpdate}
      />
    );

    // Click + Speed button
    const addSpeedBtn = screen.getByLabelText('+ Add Speed');
    fireEvent.click(addSpeedBtn);

    // Select custom speed
    const select = screen.getByLabelText('Movement Type');
    fireEvent.change(select, { target: { value: 'custom' } });

    const customNameInput = screen.getByLabelText('Custom Speed Name');
    fireEvent.change(customNameInput, { target: { value: 'Hover' } });

    const distInput = screen.getByLabelText('Speed Distance');
    fireEvent.change(distInput, { target: { value: '25' } });

    const submitBtn = screen.getByRole('button', { name: 'Add' });
    fireEvent.click(submitBtn);

    expect(handleUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        sheet: expect.objectContaining({
          vitals: expect.objectContaining({
            speeds: expect.objectContaining({
              hover: 25,
            }),
          }),
        }),
      })
    );
  });

  it('applies uniform Level 3 bg-dnd-panel/70 to race, background, and secondary speed chips', () => {
    const charWithDetails = {
      ...mockCharacter,
      sheet: {
        ...mockCharacter.sheet,
        identity: {
          race: 'Elf',
          background: 'Sage',
        },
        vitals: {
          ...mockCharacter.sheet.vitals,
          speeds: { walk: 30, fly: 60 },
        },
      },
    };

    render(
      <CharacterSheetHeader
        character={charWithDetails}
        profiles={[charWithDetails]}
        onUpdateCharacter={vi.fn()}
      />
    );

    const raceEl = screen.getByText('Elf');
    expect(raceEl.className).toContain('bg-dnd-panel/70');

    const bgEl = screen.getByText('Sage');
    expect(bgEl.className).toContain('bg-dnd-panel/70');

    const flyEl = screen.getByText('Fly:').closest('div');
    expect(flyEl.className).toContain('bg-dnd-panel/70');
  });

  it('opens Level-Up Checklist modal when exclamation badge on name is clicked', () => {
    render(
      <CharacterSheetHeader
        character={mockCharacter}
        profiles={[mockCharacter]}
        onUpdateCharacter={vi.fn()}
      />
    );

    const actionBadge = screen.getByRole('button', { name: 'Level-Up Checklist' });
    expect(actionBadge).toBeInTheDocument();
    fireEvent.click(actionBadge);

    expect(screen.getByRole('heading', { name: /Level-Up Checklist/i })).toBeInTheDocument();
  });

  it('renders Simulacrum toggle button left of Done in edit mode and toggles simulacrum state', () => {
    const handleUpdate = vi.fn();
    const characterWithoutSim = {
      ...mockCharacter,
      sheet: {
        ...mockCharacter.sheet,
        vitals: { hpMax: 50, ac: 16, spellcastingAbility: 'int' },
      },
    };

    const { rerender } = render(
      <CharacterSheetHeader
        character={characterWithoutSim}
        profiles={[characterWithoutSim]}
        onUpdateCharacter={handleUpdate}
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
            hpCurrent: 25, // Math.floor(50 / 2)
            hpMax: 25,
            ac: 16,
          }),
        }),
      })
    );

    // Rerender with active simulacrum
    const characterWithSim = {
      ...characterWithoutSim,
      simulacrum: {
        active: true,
        vitals: { hpCurrent: 25, hpMax: 25, ac: 16 },
      },
    };

    rerender(
      <CharacterSheetHeader
        character={characterWithSim}
        profiles={[characterWithSim]}
        onUpdateCharacter={handleUpdate}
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
      <CharacterSheetHeader
        character={mockCharacter}
        profiles={[mockCharacter]}
        onUpdateCharacter={vi.fn()}
      />
    );

    const levelUpBtn = screen.getByRole('button', { name: /Level Up/i });
    expect(levelUpBtn).toHaveClass('h-[21px]');
  });

  it('opens ImageCropModal upon portrait file upload and updates identity portrait on apply', async () => {
    // Mock canvas methods
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
      drawImage: vi.fn(),
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      getImageData: vi.fn(),
      putImageData: vi.fn(),
    });
    HTMLCanvasElement.prototype.toDataURL = vi.fn().mockReturnValue('data:image/webp;base64,mockSheetCroppedAvatar');

    const handleUpdate = vi.fn();
    render(
      <CharacterSheetHeader
        character={mockCharacter}
        profiles={[mockCharacter]}
        onUpdateCharacter={handleUpdate}
      />
    );

    const fileInput = screen.getByLabelText('Portrait file input');
    const fakeFile = new File(['fake-bytes'], 'avatar.jpg', { type: 'image/jpeg' });
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    // Expect ImageCropModal to open
    expect(await screen.findByRole('heading', { name: /Crop Character Portrait/i })).toBeInTheDocument();

    // Click Apply Crop
    fireEvent.click(screen.getByRole('button', { name: /Apply Crop/i }));

    await waitFor(() => {
      expect(handleUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          sheet: expect.objectContaining({
            identity: expect.objectContaining({
              portrait: expect.stringContaining('data:image/'),
            }),
          }),
        })
      );
    });
  });

  it('renders per-class subclasses and links vanilla subclass selection to identity and notes', async () => {
    const handleUpdate = vi.fn();
    const multiSubChar = {
      ...mockCharacter,
      ruleset: '2024',
      classes: [
        { className: 'Wizard', level: 3, subclass: 'Diviner' },
        { className: 'Cleric', level: 2, subclass: 'Life Domain' },
      ],
      sheet: {
        ...mockCharacter.sheet,
        notes: [],
      },
    };

    render(
      <CharacterSheetHeader
        character={multiSubChar}
        profiles={[multiSubChar]}
        onUpdateCharacter={handleUpdate}
      />
    );

    // View mode renders per-class subclass badges
    for (const [cls, sub] of [['Wizard', 'Diviner'], ['Cleric', 'Life Domain']]) {
      const el = screen.getByText(sub);
      expect(el).toHaveClass('text-slate-400');
      expect(el.previousElementSibling).toHaveTextContent('|');
      expect(el.previousElementSibling.previousElementSibling).toHaveTextContent(cls);
    }
    expect(screen.queryByText('(Diviner)')).not.toBeInTheDocument();

    // Enter edit mode and wait for vanilla subclasses to load
    fireEvent.click(screen.getByLabelText('Edit Profile'));

    const wizardSubSelect = await waitFor(() => {
      const sel = screen.getByLabelText('Subclass for Wizard');
      expect(sel.tagName).toBe('SELECT');
      expect(sel).toHaveValue('Diviner');
      return sel;
    });

    fireEvent.change(wizardSubSelect, { target: { value: 'Abjurer' } });

    expect(handleUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        classes: [
          expect.objectContaining({ className: 'Wizard', subclass: 'Abjurer' }),
          expect.objectContaining({ className: 'Cleric', subclass: 'Life Domain' }),
        ],
        sheet: expect.objectContaining({
          identity: expect.objectContaining({
            subclass: 'Abjurer',
          }),
          notes: expect.arrayContaining([
            expect.objectContaining({ title: 'Abjurer' }),
          ]),
        }),
      })
    );
  });

  it('does not duplicate subclass note when re-selecting a vanilla subclass that already has a note', async () => {
    const handleUpdate = vi.fn();
    const charWithExistingNote = {
      ...mockCharacter,
      ruleset: '2024',
      classes: [{ className: 'Wizard', level: 3, subclass: '' }],
      sheet: {
        ...mockCharacter.sheet,
        identity: { ...mockCharacter.sheet.identity, subclass: '' },
        notes: [{ id: 'existing-1', title: 'School of Evocation', content: 'Custom edited note' }],
      },
    };

    render(
      <CharacterSheetHeader
        character={charWithExistingNote}
        profiles={[charWithExistingNote]}
        onUpdateCharacter={handleUpdate}
      />
    );

    fireEvent.click(screen.getByLabelText('Edit Profile'));

    const wizardSubSelect = await waitFor(() => {
      const sel = screen.getByLabelText('Subclass for Wizard');
      expect(sel.tagName).toBe('SELECT');
      expect(screen.getByRole('option', { name: 'School of Evocation' })).toBeInTheDocument();
      return sel;
    });

    fireEvent.change(wizardSubSelect, { target: { value: 'School of Evocation' } });

    const updated = handleUpdate.mock.calls[0][0];
    expect(updated.sheet.notes).toHaveLength(1);
    expect(updated.sheet.notes[0].id).toBe('existing-1');
  });

  it('updates secondary multiclass subclass and adds its note without overwriting identity.subclass', async () => {
    const handleUpdate = vi.fn();
    const multiChar = {
      ...mockCharacter,
      ruleset: '2024',
      classes: [
        { className: 'Wizard', level: 3, subclass: 'Diviner' },
        { className: 'Cleric', level: 3, subclass: '' },
      ],
      sheet: {
        ...mockCharacter.sheet,
        identity: { ...mockCharacter.sheet.identity, subclass: 'Diviner' },
        notes: [],
      },
    };

    render(
      <CharacterSheetHeader
        character={multiChar}
        profiles={[multiChar]}
        onUpdateCharacter={handleUpdate}
      />
    );

    fireEvent.click(screen.getByLabelText('Edit Profile'));

    const clericSubSelect = await waitFor(() => {
      const sel = screen.getByLabelText('Subclass for Cleric');
      expect(sel.tagName).toBe('SELECT');
      expect(screen.getByRole('option', { name: 'Life Domain' })).toBeInTheDocument();
      return sel;
    });

    fireEvent.change(clericSubSelect, { target: { value: 'Life Domain' } });

    const updated = handleUpdate.mock.calls[0][0];
    expect(updated.classes[1].subclass).toBe('Life Domain');
    expect(updated.sheet.identity.subclass).toBe('Diviner');
    expect(updated.sheet.notes).toEqual(
      expect.arrayContaining([expect.objectContaining({ title: 'Life Domain' })])
    );
  });

  it('pre-selects Custom / Homebrew for saved homebrew subclass and edits without touching notes', async () => {
    const handleUpdate = vi.fn();
    const homebrewChar = {
      ...mockCharacter,
      ruleset: '2024',
      classes: [{ className: 'Wizard', level: 3, subclass: 'Blood Weaver' }],
      sheet: {
        ...mockCharacter.sheet,
        identity: { ...mockCharacter.sheet.identity, subclass: 'Blood Weaver' },
        notes: [],
      },
    };

    render(
      <CharacterSheetHeader
        character={homebrewChar}
        profiles={[homebrewChar]}
        onUpdateCharacter={handleUpdate}
      />
    );

    fireEvent.click(screen.getByLabelText('Edit Profile'));

    const wizardSubSelect = await waitFor(() => {
      const sel = screen.getByLabelText('Subclass for Wizard');
      expect(sel.tagName).toBe('SELECT');
      expect(sel).toHaveValue('__custom__');
      return sel;
    });

    const customInput = screen.getByLabelText('Custom subclass for Wizard');
    expect(customInput).toHaveValue('Blood Weaver');

    fireEvent.change(customInput, { target: { value: 'Crimson Arcanist' } });

    const updated = handleUpdate.mock.calls[0][0];
    expect(updated.classes[0].subclass).toBe('Crimson Arcanist');
    expect(updated.sheet.identity.subclass).toBe('Crimson Arcanist');
    expect(updated.sheet.notes).toEqual([]);

    // Selecting None clears subclass and hides custom input
    fireEvent.change(wizardSubSelect, { target: { value: '' } });
    const cleared = handleUpdate.mock.calls[1][0];
    expect(cleared.classes[0].subclass).toBe('');
    expect(cleared.sheet.identity.subclass).toBe('');
    expect(screen.queryByLabelText('Custom subclass for Wizard')).not.toBeInTheDocument();
  });

  it('keeps custom subclass input mounted when user clears a saved homebrew subclass mid-edit', async () => {
    function StatefulHarness() {
      const [char, setChar] = React.useState({
        ...mockCharacter,
        ruleset: '2024',
        classes: [{ className: 'Wizard', level: 3, subclass: 'Blood Weaver' }],
        sheet: {
          ...mockCharacter.sheet,
          identity: { ...mockCharacter.sheet.identity, subclass: 'Blood Weaver' },
          notes: [],
        },
      });
      return (
        <CharacterSheetHeader
          character={char}
          profiles={[char]}
          onUpdateCharacter={setChar}
        />
      );
    }

    render(<StatefulHarness />);
    fireEvent.click(screen.getByLabelText('Edit Profile'));

    const customInput = await waitFor(() => screen.getByLabelText('Custom subclass for Wizard'));
    expect(customInput).toHaveValue('Blood Weaver');

    // Clearing the text mid-typing must keep the custom input mounted and dropdown on __custom__
    fireEvent.change(customInput, { target: { value: '' } });
    expect(screen.getByLabelText('Custom subclass for Wizard')).toHaveValue('');
    expect(screen.getByLabelText('Subclass for Wizard')).toHaveValue('__custom__');
  });

  it('deduplicates identical subclass names across XPHB/PHB sources in the dropdown', async () => {
    const clericChar = {
      ...mockCharacter,
      ruleset: '2024',
      classes: [{ className: 'Cleric', level: 3, subclass: '' }],
    };

    render(
      <CharacterSheetHeader
        character={clericChar}
        profiles={[clericChar]}
        onUpdateCharacter={vi.fn()}
      />
    );

    fireEvent.click(screen.getByLabelText('Edit Profile'));

    await waitFor(() => {
      const lifeOptions = screen.getAllByRole('option', { name: 'Life Domain' });
      expect(lifeOptions).toHaveLength(1);
    });
  });

  it('pre-selects legacy sheet.identity.subclass in edit mode when classes[0].subclass is empty', async () => {
    const legacyChar = {
      ...mockCharacter,
      ruleset: '2024',
      classes: [{ className: 'Wizard', level: 3 }],
      sheet: {
        ...mockCharacter.sheet,
        identity: { ...mockCharacter.sheet.identity, subclass: 'Diviner' },
      },
    };

    render(
      <CharacterSheetHeader
        character={legacyChar}
        profiles={[legacyChar]}
        onUpdateCharacter={vi.fn()}
      />
    );

    fireEvent.click(screen.getByLabelText('Edit Profile'));

    await waitFor(() => {
      expect(screen.getByLabelText('Subclass for Wizard')).toHaveValue('Diviner');
    });
  });

  it('renders speed note indicator when vitals.speedNotes has an entry and expands full rule note on click', () => {
    const charWithSpeedNote = {
      ...mockCharacter,
      sheet: {
        ...mockCharacter.sheet,
        vitals: {
          ...mockCharacter.sheet.vitals,
          speed: 30,
          speeds: { walk: 30, fly: 30 },
          speedNotes: {
            fly: "You can't use your flying speed while you wear medium or heavy armor.",
          },
        },
      },
    };

    render(
      <CharacterSheetHeader
        character={charWithSpeedNote}
        profiles={[charWithSpeedNote]}
        onUpdateCharacter={vi.fn()}
      />
    );

    const flyEl = screen.getByText('Fly:').closest('div');
    expect(flyEl.className).toContain('bg-dnd-panel/70');
    expect(flyEl).toHaveTextContent('30 ft');

    const noteBtn = screen.getByRole('button', { name: 'Fly speed note' });
    expect(noteBtn).toHaveAttribute(
      'title',
      "You can't use your flying speed while you wear medium or heavy armor."
    );

    // Collapsed initially
    expect(
      screen.queryByText(/You can't use your flying speed while you wear medium or heavy armor\./i)
    ).not.toBeInTheDocument();

    // Expand on click
    fireEvent.click(noteBtn);
    expect(
      screen.getByText(/Fly: You can't use your flying speed while you wear medium or heavy armor\./i)
    ).toBeInTheDocument();

    // Collapse on second click
    fireEvent.click(noteBtn);
    expect(
      screen.queryByText(/You can't use your flying speed while you wear medium or heavy armor\./i)
    ).not.toBeInTheDocument();
  });

  it('allows editing speed note in Edit Mode and cleans up speedNote when speed is removed', () => {
    function StatefulHarness({ onUpdateSpy }) {
      const [char, setChar] = React.useState({
        ...mockCharacter,
        sheet: {
          ...mockCharacter.sheet,
          vitals: {
            ...mockCharacter.sheet.vitals,
            speed: 30,
            speeds: { walk: 30, fly: 30 },
            speedNotes: {},
          },
        },
      });
      return (
        <CharacterSheetHeader
          character={char}
          profiles={[char]}
          onUpdateCharacter={(next) => {
            onUpdateSpy(next);
            setChar(next);
          }}
        />
      );
    }

    const handleUpdate = vi.fn();
    render(<StatefulHarness onUpdateSpy={handleUpdate} />);

    // Enter edit mode
    fireEvent.click(screen.getByLabelText('Edit Profile'));

    // Open speed note input for Fly
    fireEvent.click(screen.getByRole('button', { name: 'Edit Fly speed note' }));

    const noteInput = screen.getByLabelText('Fly Speed Note');
    fireEvent.change(noteInput, { target: { value: 'Cannot wear heavy armor' } });
    fireEvent.keyDown(noteInput, { key: 'Enter' });

    expect(handleUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        sheet: expect.objectContaining({
          vitals: expect.objectContaining({
            speedNotes: { fly: 'Cannot wear heavy armor' },
          }),
        }),
      })
    );

    // Info button should now appear on Fly chip
    expect(screen.getByRole('button', { name: 'Fly speed note' })).toHaveAttribute(
      'title',
      'Cannot wear heavy armor'
    );

    // Remove flying speed -> cleans up speedNotes.fly
    fireEvent.click(screen.getByRole('button', { name: 'Remove Fly speed' }));
    const lastCall = handleUpdate.mock.calls[handleUpdate.mock.calls.length - 1][0];
    expect(lastCall.sheet.vitals.speeds).toEqual({ walk: 30 });
    expect(lastCall.sheet.vitals.speedNotes).not.toHaveProperty('fly');
  });

  it('clears an existing speed note when emptied and committed via blur', () => {
    function StatefulHarness({ onUpdateSpy }) {
      const [char, setChar] = React.useState({
        ...mockCharacter,
        sheet: {
          ...mockCharacter.sheet,
          vitals: {
            ...mockCharacter.sheet.vitals,
            speed: 30,
            speeds: { walk: 30, fly: 30 },
            speedNotes: { fly: 'Cannot wear heavy armor' },
          },
        },
      });
      return (
        <CharacterSheetHeader
          character={char}
          profiles={[char]}
          onUpdateCharacter={(next) => {
            onUpdateSpy(next);
            setChar(next);
          }}
        />
      );
    }

    const handleUpdate = vi.fn();
    render(<StatefulHarness onUpdateSpy={handleUpdate} />);

    fireEvent.click(screen.getByLabelText('Edit Profile'));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Fly speed note' }));

    const noteInput = screen.getByLabelText('Fly Speed Note');
    expect(noteInput).toHaveValue('Cannot wear heavy armor');
    fireEvent.change(noteInput, { target: { value: '   ' } });
    fireEvent.blur(noteInput);

    expect(handleUpdate).toHaveBeenCalledTimes(1);
    const updated = handleUpdate.mock.calls[0][0];
    expect(updated.sheet.vitals.speedNotes).toEqual({});
    expect(screen.queryByRole('button', { name: 'Fly speed note' })).not.toBeInTheDocument();
  });

  it('closes the speed note editor cleanly when clicking the Pencil button while the note input is focused', () => {
    function StatefulHarness({ onUpdateSpy }) {
      const [char, setChar] = React.useState({
        ...mockCharacter,
        sheet: {
          ...mockCharacter.sheet,
          vitals: {
            ...mockCharacter.sheet.vitals,
            speed: 30,
            speeds: { walk: 30, fly: 30 },
            speedNotes: { fly: 'Hover only' },
          },
        },
      });
      return (
        <CharacterSheetHeader
          character={char}
          profiles={[char]}
          onUpdateCharacter={(next) => {
            onUpdateSpy(next);
            setChar(next);
          }}
        />
      );
    }

    const handleUpdate = vi.fn();
    render(<StatefulHarness onUpdateSpy={handleUpdate} />);

    fireEvent.click(screen.getByLabelText('Edit Profile'));
    const pencilBtn = screen.getByRole('button', { name: 'Edit Fly speed note' });
    fireEvent.click(pencilBtn);

    const noteInput = screen.getByLabelText('Fly Speed Note');
    noteInput.focus();
    expect(noteInput).toBeInTheDocument();

    // Simulate real mouse sequence: mousedown (preventDefault skips blur) -> click
    const mouseDownEvent = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    pencilBtn.dispatchEvent(mouseDownEvent);
    expect(mouseDownEvent.defaultPrevented).toBe(true);
    fireEvent.click(pencilBtn);

    expect(screen.queryByLabelText('Fly Speed Note')).not.toBeInTheDocument();
    expect(pencilBtn).toHaveAttribute('aria-expanded', 'false');
  });

  it('saves the draft speed note when clicking the Pencil button to close the editor', () => {
    function StatefulHarness({ onUpdateSpy }) {
      const [char, setChar] = React.useState({
        ...mockCharacter,
        sheet: {
          ...mockCharacter.sheet,
          vitals: {
            ...mockCharacter.sheet.vitals,
            speed: 30,
            speeds: { walk: 30, fly: 30 },
            speedNotes: { fly: 'Hover only' },
          },
        },
      });
      return (
        <CharacterSheetHeader
          character={char}
          profiles={[char]}
          onUpdateCharacter={(next) => {
            onUpdateSpy(next);
            setChar(next);
          }}
        />
      );
    }

    const handleUpdate = vi.fn();
    render(<StatefulHarness onUpdateSpy={handleUpdate} />);

    fireEvent.click(screen.getByLabelText('Edit Profile'));
    const pencilBtn = screen.getByRole('button', { name: 'Edit Fly speed note' });
    fireEvent.click(pencilBtn);

    const noteInput = screen.getByLabelText('Fly Speed Note');
    noteInput.focus();
    fireEvent.change(noteInput, { target: { value: 'Only in light armor' } });

    const mouseDownEvent = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    pencilBtn.dispatchEvent(mouseDownEvent);
    expect(mouseDownEvent.defaultPrevented).toBe(true);
    fireEvent.click(pencilBtn);

    expect(screen.queryByLabelText('Fly Speed Note')).not.toBeInTheDocument();
    const lastCall = handleUpdate.mock.calls[handleUpdate.mock.calls.length - 1][0];
    expect(lastCall.sheet.vitals.speedNotes).toEqual({ fly: 'Only in light armor' });
  });

  it('preserves a committed speed note when removing a different speed chip while the note input is focused', () => {
    function StatefulHarness({ onUpdateSpy }) {
      const [char, setChar] = React.useState({
        ...mockCharacter,
        sheet: {
          ...mockCharacter.sheet,
          vitals: {
            ...mockCharacter.sheet.vitals,
            speed: 30,
            speeds: { walk: 30, fly: 30, swim: 30 },
            speedNotes: {},
          },
        },
      });
      return (
        <CharacterSheetHeader
          character={char}
          profiles={[char]}
          onUpdateCharacter={(next) => {
            onUpdateSpy(next);
            setChar(next);
          }}
        />
      );
    }

    const handleUpdate = vi.fn();
    render(<StatefulHarness onUpdateSpy={handleUpdate} />);

    fireEvent.click(screen.getByLabelText('Edit Profile'));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Fly speed note' }));

    const noteInput = screen.getByLabelText('Fly Speed Note');
    fireEvent.change(noteInput, { target: { value: 'No heavy armor' } });

    // Simulate real browser order when clicking Remove Swim speed while Fly note input has focus:
    // blur fires first, then click before React re-renders with updated character prop.
    fireEvent.blur(noteInput);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Swim speed' }));

    const lastCall = handleUpdate.mock.calls[handleUpdate.mock.calls.length - 1][0];
    expect(lastCall.sheet.vitals.speeds).toEqual({ walk: 30, fly: 30 });
    expect(lastCall.sheet.vitals.speedNotes).toEqual({ fly: 'No heavy armor' });
  });
});
