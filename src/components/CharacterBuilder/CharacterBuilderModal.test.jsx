import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import React from 'react';
import CharacterBuilderModal from './CharacterBuilderModal';
import { resetBuilderDataCache } from '../../utils/builderData';
import { resetFeatsCatalogueCache } from '../../utils/featsCatalogue';

describe('CharacterBuilderModal', () => {
  const mockClasses = [
    {
      id: 'fighter-2024',
      name: 'Fighter',
      edition: '2024',
      hitDie: 10,
      hitDieString: 'd10',
      savingThrows: ['str', 'con'],
      description: 'Martial warrior',
      equipmentText:
        'Choose A, B, or C: (A) Chain Mail, Greatsword, and 4 GP; (B) Longbow, and 11 GP; or (C) 155 GP',
      level1Features: [{ name: 'Second Wind', description: 'Regain HP' }],
      skillChoices: { count: 2, from: ['athletics', 'perception'] },
    },
    {
      id: 'wizard-2024',
      name: 'Wizard',
      edition: '2024',
      hitDie: 6,
      hitDieString: 'd6',
      savingThrows: ['int', 'wis'],
      hasSpellcasting: true,
      description: 'Arcane caster',
      level1Features: [{ name: 'Spellcasting', description: 'Cast spells' }],
      skillChoices: { count: 2, from: ['arcana', 'history'] },
    },
    {
      id: 'fighter-2014',
      name: 'Fighter',
      edition: '2014',
      hitDie: 10,
      hitDieString: 'd10',
      savingThrows: ['str', 'con'],
      description: 'Classic Fighter',
      level1Features: [{ name: 'Second Wind', description: 'Regain HP' }],
      skillChoices: { count: 2, from: ['athletics', 'perception'] },
    },
  ];

  const mockSpecies = [
    {
      id: 'human-2024',
      name: 'Human',
      edition: '2024',
      speed: 30,
      size: 'Medium',
      darkvision: 0,
      traits: [{ name: 'Resourceful', description: 'Heroic Inspiration on rest' }],
    },
    {
      id: 'tabaxi-2024',
      name: 'Tabaxi',
      edition: '2024',
      speed: 30,
      size: 'Medium',
      darkvision: 60,
      traits: [{ name: "Cat's Claws", description: 'Climb speed and unarmed claw strikes' }],
      subraces: [],
    },
    {
      id: 'tabaxi-2014',
      name: 'Tabaxi',
      edition: '2014',
      speed: 30,
      size: 'Medium',
      darkvision: 60,
      abilityBonuses: { dex: 2, cha: 1 },
      traits: [{ name: "Cat's Claws", description: 'Climb speed and unarmed claw strikes' }],
      subraces: [],
    },
    {
      id: 'dwarf-2014',
      name: 'Dwarf',
      edition: '2014',
      speed: 25,
      size: 'Medium',
      darkvision: 60,
      abilityBonuses: { con: 2 },
      traits: [{ name: 'Dwarven Resilience', description: 'Poison resistance' }],
      subraces: [
        {
          id: 'hill-dwarf-2014',
          name: 'Hill Dwarf',
          subraceName: 'Hill Dwarf',
          abilityBonuses: { wis: 1 },
          traits: [{ name: 'Dwarven Toughness', description: '+1 HP/level' }],
        },
      ],
    },
  ];

  const mockBackgrounds = [
    {
      id: 'soldier-2024',
      name: 'Soldier',
      edition: '2024',
      eligibleAbilities: ['str', 'dex', 'con'],
      originFeat: 'Savage Attacker',
      skillProficiencies: ['athletics', 'intimidation'],
    },
    {
      id: 'soldier-2014',
      name: 'Soldier',
      edition: '2014',
      eligibleAbilities: [],
      originFeat: null,
      skillProficiencies: ['athletics', 'intimidation'],
      feature: { name: 'Military Rank', description: 'Soldiers recognize authority' },
    },
  ];

  beforeEach(() => {
    vi.restoreAllMocks();
    global.fetch = vi.fn().mockImplementation((url) => {
      if (url.includes('classes.json')) return Promise.resolve({ ok: true, json: async () => mockClasses });
      if (url.includes('species.json')) return Promise.resolve({ ok: true, json: async () => mockSpecies });
      if (url.includes('backgrounds.json')) return Promise.resolve({ ok: true, json: async () => mockBackgrounds });
      if (url.includes('feats.json'))
        return Promise.resolve({
          ok: true,
          json: async () => [
            {
              name: 'Lucky',
              source: 'XPHB',
              typeLine: 'Origin Feat',
              trackedResource: { max: 3, resetOn: 'LR' },
              description: 'Origin Feat\n\nYou have Luck Points.',
            },
            {
              name: 'Lucky',
              source: 'PHB',
              typeLine: 'Feat',
              trackedResource: { max: 3, resetOn: 'LR' },
              description: 'Feat\n\nYou have 3 luck points.',
            },
            {
              name: 'Savage Attacker',
              source: 'XPHB',
              typeLine: 'Origin Feat',
              description: 'Origin Feat\n\nReroll weapon damage dice once per turn.',
            },
          ],
        });
      if (url.includes('spells.json')) return Promise.resolve({ ok: true, json: async () => [] });
      return Promise.resolve({ ok: false });
    });
  });

  it('searches the backgrounds by name, feat or book and shows the book of the ones outside the Player\'s Handbook', async () => {
    // Harper comes first, as Aberrant Heir does in the real list
    const backgrounds = [
      { id: 'harper-2024', name: 'Harper', edition: '2024', source: 'FRHoF', sourceName: 'Forgotten Realms: Heroes of Faerûn', eligibleAbilities: ['dex', 'int', 'cha'], originFeat: 'Harper Agent', skillProficiencies: [] },
      ...mockBackgrounds,
      { id: 'sage-2024', name: 'Sage', edition: '2024', source: 'XPHB', sourceName: "Player's Handbook (2024)", eligibleAbilities: ['con', 'int', 'wis'], originFeat: 'Magic Initiate (Wizard)', skillProficiencies: [] },
    ];
    global.fetch = vi.fn().mockImplementation((url) => {
      if (url.includes('classes.json')) return Promise.resolve({ ok: true, json: async () => mockClasses });
      if (url.includes('species.json')) return Promise.resolve({ ok: true, json: async () => mockSpecies });
      if (url.includes('backgrounds.json')) return Promise.resolve({ ok: true, json: async () => backgrounds });
      return Promise.resolve({ ok: true, json: async () => [] });
    });
    resetBuilderDataCache();
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: /Continue/i }));
    fireEvent.change(await screen.findByPlaceholderText(/e\.g\. Gale of Waterdeep/i), { target: { value: 'Test' } });
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    expect(await screen.findByRole('heading', { name: /Choose your class/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    expect(await screen.findByRole('heading', { name: /Choose your background/i })).toBeInTheDocument();

    const grid = screen.getByTestId('background-grid');
    const cards = () => within(grid).getAllByRole('button').map((b) => b.textContent);
    const pressed = () => within(grid).getAllByRole('button').filter((b) => b.className.includes('ring-1')).map((b) => b.textContent);
    // The default pick is the first Player's Handbook background, not the first of every book
    expect(pressed()).toHaveLength(1);
    expect(pressed()[0]).toContain('Soldier');
    // Books other than the Player's Handbook stay out of the list until asked for
    expect(cards()).toHaveLength(2);
    expect(within(grid).queryByText('Harper')).not.toBeInTheDocument();
    const moreBooks = screen.getByRole('button', { name: 'Show More Books (1)' });
    expect(moreBooks).toHaveAttribute('aria-pressed', 'false');
    expect(grid).toHaveClass('max-h-48');
    // A search counts what it would find in the hidden books
    fireEvent.change(screen.getByLabelText('Search Backgrounds'), { target: { value: 'zzz' } });
    expect(screen.getByRole('button', { name: 'Show More Books (0)' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Search Backgrounds'), { target: { value: '' } });
    fireEvent.click(moreBooks);
    expect(screen.getByRole('button', { name: 'Show Fewer Books' })).toHaveAttribute('aria-pressed', 'true');
    // Taller, so three rows of the three-line cards stay in view
    expect(grid).toHaveClass('max-h-[250px]');
    expect(cards()).toHaveLength(3);
    // Hiding the books again only hides their cards: a pick from one of them stays picked
    fireEvent.click(within(grid).getByText('Harper'));
    expect(pressed()[0]).toContain('Harper');
    fireEvent.click(screen.getByRole('button', { name: 'Show Fewer Books' }));
    expect(cards()).toHaveLength(2);
    expect(pressed()).toHaveLength(0);
    // ...and the detail card below still shows it
    expect(screen.getByTestId('background-origin-feat-card')).toHaveTextContent('Origin Feat: Harper Agent');
    fireEvent.click(screen.getByRole('button', { name: 'Show More Books (1)' }));
    // The book is named only outside the Player's Handbook
    expect(within(grid).getByText('Forgotten Realms: Heroes of Faerûn')).toBeInTheDocument();
    expect(within(grid).queryByText("Player's Handbook (2024)")).not.toBeInTheDocument();

    const search = screen.getByLabelText('Search Backgrounds');
    fireEvent.change(search, { target: { value: 'harp' } });
    expect(cards()).toHaveLength(1);
    expect(cards()[0]).toContain('Harper');
    fireEvent.change(search, { target: { value: 'magic initiate' } });
    expect(cards()[0]).toContain('Sage');
    fireEvent.change(search, { target: { value: 'faerûn' } });
    expect(cards()[0]).toContain('Harper');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(cards()).toHaveLength(3);
    resetBuilderDataCache();
  });

  it('lets you pick the feat and the skills a background leaves open, and saves them', async () => {
    const backgrounds = [
      ...mockBackgrounds,
      {
        id: 'haunted-one-2024', name: 'Haunted One', edition: '2024', source: 'RHW', sourceName: 'Ravenloft', eligibleAbilities: ['con', 'int', 'wis'],
        originFeat: 'Survivor', originFeatOptions: ['Survivor'], originFeatCategory: 'Dark Gift',
        skillProficiencies: ['arcana'], skillChoice: { count: 1, from: ['history', 'religion'] },
      },
    ];
    const feats = [
      { name: 'Survivor', source: 'RHW', typeLine: 'Origin Feat', description: 'Origin Feat\n\nYou endure.' },
      { name: 'Living Shadow', source: 'RHW', typeLine: 'Dark Gift', description: 'Dark Gift\n\nYour shadow moves.' },
      { name: 'Watchers', source: 'RHW', typeLine: 'Dark Gift', description: 'Dark Gift\n\nEyes follow you.' },
    ];
    global.fetch = vi.fn().mockImplementation((url) => {
      if (url.includes('classes.json')) return Promise.resolve({ ok: true, json: async () => mockClasses });
      if (url.includes('species.json')) return Promise.resolve({ ok: true, json: async () => mockSpecies });
      if (url.includes('backgrounds.json')) return Promise.resolve({ ok: true, json: async () => backgrounds });
      if (url.includes('feats.json')) return Promise.resolve({ ok: true, json: async () => feats });
      return Promise.resolve({ ok: true, json: async () => [] });
    });
    resetBuilderDataCache();
    resetFeatsCatalogueCache();
    const onCreate = vi.fn();
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={onCreate} />);
    fireEvent.click(await screen.findByRole('button', { name: /Continue/i }));
    fireEvent.change(await screen.findByPlaceholderText(/e\.g\. Gale of Waterdeep/i), { target: { value: 'Test' } });
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    expect(await screen.findByRole('heading', { name: /Choose your class/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    expect(await screen.findByRole('heading', { name: /Choose your background/i })).toBeInTheDocument();

    // A background with nothing to choose shows no pickers
    expect(screen.queryByTestId('background-feat-choice')).not.toBeInTheDocument();
    expect(screen.queryByTestId('background-skill-choice')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Show More Books/ }));
    fireEvent.click(within(screen.getByTestId('background-grid')).getByText('Haunted One'));
    const featChoice = await screen.findByTestId('background-feat-choice');
    // The feat the book names first is the starting pick
    expect(within(featChoice).getByRole('button', { name: 'Survivor' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('background-origin-feat-description')).toHaveTextContent('You endure.');
    fireEvent.click(within(featChoice).getByRole('button', { name: 'Living Shadow' }));
    expect(screen.getByTestId('background-origin-feat-card')).toHaveTextContent('Origin Feat: Living Shadow');
    expect(screen.getByTestId('background-origin-feat-description')).toHaveTextContent('Your shadow moves.');

    const skillChoice = screen.getByTestId('background-skill-choice');
    expect(skillChoice).toHaveTextContent('Choose 1 Skill Proficiency (0/1)');
    fireEvent.click(within(skillChoice).getByRole('button', { name: 'Religion' }));
    expect(skillChoice).toHaveTextContent('(1/1)');

    fireEvent.click(screen.getByRole('button', { name: /8\.\s*Equipment/i }));
    fireEvent.click(screen.getByRole('button', { name: /Create Character/i }));
    const created = onCreate.mock.calls[0][0];
    expect(created.sheet.feats.map((f) => f.name)).toContain('Living Shadow');
    expect(created.sheet.feats.map((f) => f.name)).not.toContain('Survivor');
    expect(created.sheet.skills.religion).toBe('proficient');
    expect(created.sheet.skills.arcana).toBe('proficient');
    resetBuilderDataCache();
    resetFeatsCatalogueCache();
  });

  it('does not render when isOpen is false', () => {
    const { container } = render(
      <CharacterBuilderModal isOpen={false} onClose={vi.fn()} onCreate={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders step 1 with 2024 (recommended) ruleset choice', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();
    expect(screen.getByText(/D&D 5th Edition 2024/i)).toBeInTheDocument();
    expect(screen.getByText(/Recommended/i)).toBeInTheDocument();
    expect(screen.getByText(/D&D 5th Edition 2014 \(Legacy\)/i)).toBeInTheDocument();
  });

  it('navigates through steps and creates a Level 1 character on completion', async () => {
    const handleCreate = vi.fn();
    const handleClose = vi.fn();

    render(
      <CharacterBuilderModal isOpen={true} onClose={handleClose} onCreate={handleCreate} />
    );

    // Step 1: Ruleset (default 2024)
    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 2: Identity (enter name)
    expect(await screen.findByRole('heading', { name: /Character Identity/i })).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Gale of Waterdeep/i), {
      target: { value: 'Minsc and Boo' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 3: Class
    expect(await screen.findByRole('heading', { name: /Choose your class/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 4: Background
    expect(await screen.findByRole('heading', { name: /Choose your background/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 5: Species
    expect(await screen.findByRole('heading', { name: /Choose your species/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 6: Languages
    expect(await screen.findByRole('heading', { name: /Choose your languages/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 7: Ability Scores
    expect(await screen.findByRole('heading', { name: /Determine your ability scores/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 8: Equipment (final step)
    expect(await screen.findByRole('heading', { name: /Prepare your equipment/i })).toBeInTheDocument();

    // Final Create
    fireEvent.click(screen.getByRole('button', { name: /Create Character/i }));

    expect(handleCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Minsc and Boo',
        level: 1, // STRICTLY LEVEL 1
        ruleset: '2024',
      })
    );
    expect(handleClose).toHaveBeenCalled();
  });

  it('gives starting weapons their catalogue stats', async () => {
    const baseFetch = global.fetch;
    global.fetch = vi.fn().mockImplementation((url) => {
      if (url.includes('items.json')) {
        return Promise.resolve({
          ok: true,
          json: async () => [
            {
              name: 'Greatsword',
              source: 'XPHB',
              weapon: { category: 'martial', attackType: 'melee', damage: '2d6', damageType: 'slashing', properties: ['heavy', 'two-handed'], mastery: 'graze' },
            },
          ],
        });
      }
      return baseFetch(url);
    });
    const { resetItemsCatalogueCache } = await import('../../utils/itemsCatalogue');
    resetItemsCatalogueCache();

    const handleCreate = vi.fn();
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={handleCreate} />);
    await screen.findByRole('heading', { name: /Choose your ruleset/i });
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('items.json')));
    await act(async () => {});

    fireEvent.click(screen.getByRole('button', { name: /8\.\s*Equipment/i }));
    fireEvent.click(screen.getByRole('button', { name: /Create Character/i }));

    const created = handleCreate.mock.calls[0][0];
    const sword = created.sheet.items.find((i) => i.name === 'Greatsword');
    expect(sword.equipped).toBe(true);
    expect(sword.weapon).toMatchObject({ baseItem: 'Greatsword', damage: '2d6', mastery: 'graze' });
    expect(created.sheet.ruleset).toBe('2024');
    resetItemsCatalogueCache();
  });

  it('supports 2014 ruleset navigation sequence and subrace selection', async () => {
    const handleCreate = vi.fn();
    render(
      <CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={handleCreate} />
    );

    // Select 2014 ruleset
    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();
    fireEvent.click(screen.getByText(/D&D 5th Edition 2014 \(Legacy\)/i));
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 2 in 2014 is Identity
    expect(await screen.findByRole('heading', { name: /Character Identity/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 3 in 2014 is Race & Subrace
    expect(await screen.findByRole('heading', { name: /Choose your race & subrace/i })).toBeInTheDocument();
  });

  it('allows going back to previous steps without losing entered data', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Now on Identity step
    expect(await screen.findByRole('heading', { name: /Character Identity/i })).toBeInTheDocument();

    // Click Back
    fireEvent.click(screen.getByRole('button', { name: /Previous step/i }));
    expect(screen.getByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();
  });

  it('triggers onBack from the initial ruleset step to return to creation options', async () => {
    const handleBack = vi.fn();
    render(
      <CharacterBuilderModal
        isOpen={true}
        onClose={vi.fn()}
        onCreate={vi.fn()}
        onBack={handleBack}
      />
    );

    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();
    const backBtn = screen.getByRole('button', { name: /Back to options/i });
    expect(backBtn).not.toBeDisabled();

    fireEvent.click(backBtn);
    expect(handleBack).toHaveBeenCalledTimes(1);
  });

  it('allows searching and selecting expanded races like Tabaxi with their traits', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    // Step 1: Ruleset
    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    // Step 2: Identity
    expect(await screen.findByRole('heading', { name: /Character Identity/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    // Step 3: Class
    expect(await screen.findByRole('heading', { name: /Choose your class/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    // Step 4: Background
    expect(await screen.findByRole('heading', { name: /Choose your background/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 5: Species
    expect(await screen.findByRole('heading', { name: /Choose your species/i })).toBeInTheDocument();

    // Search for "tabaxi"
    const searchInput = screen.getByPlaceholderText(/Search species/i);
    fireEvent.change(searchInput, { target: { value: 'tabaxi' } });

    // Click Tabaxi card
    fireEvent.click(screen.getByRole('button', { name: /Tabaxi/i }));
    expect(screen.getByText("Cat's Claws")).toBeInTheDocument();
    expect(screen.getByText("30 ft Speed")).toBeInTheDocument();
    expect(screen.getByText("Darkvision 60 ft")).toBeInTheDocument();
  });

  it('renders a long-form layout with stable modal height and interactive section pill bar', async () => {
    const { container } = render(
      <CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />
    );

    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();

    // Verify modal has consistent, fixed height classes
    const modalPanel = container.querySelector('.max-w-3xl');
    expect(modalPanel).toHaveClass('h-[88vh]', 'sm:h-[90vh]', 'max-h-[860px]');
    // No outer shell: the header, the sections and the footer are separate containers
    expect(modalPanel).not.toHaveClass('bg-dnd-card');
    expect(screen.getByTestId('builder-header-card')).toHaveClass('bg-dnd-card', 'rounded-2xl');
    expect(screen.getByTestId('builder-footer-card')).toHaveClass('bg-dnd-card', 'rounded-2xl');
    expect(container.querySelector('#builder-section-ruleset').parentElement).not.toHaveClass('p-3', 'bg-dnd-bg');

    // Verify all long-form sections are mounted in DOM
    expect(container.querySelector('#builder-section-ruleset')).toBeInTheDocument();
    // Each section is its own container
    expect(container.querySelector('#builder-section-ruleset')).toHaveClass('bg-dnd-card', 'rounded-2xl');
    expect(container.querySelector('#builder-section-class')).not.toHaveClass('border-t');
    expect(container.querySelector('#builder-section-identity')).toBeInTheDocument();
    expect(container.querySelector('#builder-section-class')).toBeInTheDocument();
    expect(container.querySelector('#builder-section-background')).toBeInTheDocument();
    expect(container.querySelector('#builder-section-species')).toBeInTheDocument();
    expect(container.querySelector('#builder-section-languages')).toBeInTheDocument();
    expect(container.querySelector('#builder-section-abilities')).toBeInTheDocument();
    expect(container.querySelector('#builder-section-equipment')).toBeInTheDocument();

    // Click on Equipment pill in top pill bar
    const equipPill = screen.getByRole('button', { name: /8\.\s*Equipment/i });
    fireEvent.click(equipPill);

    // Header subtitle updates to section 8
    expect(screen.getByText(/Section 8 of 8 — Equipment/i)).toBeInTheDocument();

    // Footer button changes to Create Character
    expect(screen.getByRole('button', { name: /Create Character/i })).toBeInTheDocument();
  });

  it('renders expandable Starting Features accordion inside the class section', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();

    // Find Starting Features accordion toggle
    const toggleAccordion = screen.getByRole('button', { name: /Expand Starting Features/i });
    expect(toggleAccordion).toBeInTheDocument();

    // Features like Second Wind should exist for Fighter
    expect(screen.getByText('Second Wind')).toBeInTheDocument();
    expect(screen.getByText('Regain HP')).toBeInTheDocument();

    // Click to toggle
    fireEvent.click(toggleAccordion);
    expect(screen.getByRole('button', { name: /Collapse Starting Features/i })).toBeInTheDocument();
  });

  it('displays skill proficiencies in Title Case with visual checkboxes', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    // Wait for class section to be rendered
    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();

    // In Fighter mock, skill choices from: ['athletics', 'perception']
    const athleticsChip = screen.getByRole('button', { name: /Athletics/i });
    const perceptionChip = screen.getByRole('button', { name: /Perception/i });
    expect(athleticsChip).toBeInTheDocument();
    expect(perceptionChip).toBeInTheDocument();

    // Select Athletics
    fireEvent.click(athleticsChip);
    expect(screen.getByText(/1\/2/)).toBeInTheDocument();

    // Select Perception
    fireEvent.click(perceptionChip);
    expect(screen.getByText(/2\/2/)).toBeInTheDocument();
  });

  it('allocates 2024 background ASI using point-buy steppers with a 3-point budget', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();

    // Soldier background has eligible abilities: ['str', 'dex', 'con']
    // Defaults to 0/unfilled -> 3 points remaining with theme accent color
    const remainingBadge = screen.getByText(/3 of 3 points remaining/i);
    expect(remainingBadge).toBeInTheDocument();
    expect(remainingBadge.className).toContain('text-dnd-gold');
    expect(remainingBadge.className).not.toContain('text-amber-400');

    // Increase STR to +1 and then +2
    const increaseStr = screen.getByRole('button', { name: /Increase STR/i });
    fireEvent.click(increaseStr);
    expect(screen.getByText(/2 of 3 points remaining/i)).toBeInTheDocument();

    fireEvent.click(increaseStr);
    expect(screen.getByText(/1 of 3 points remaining/i)).toBeInTheDocument();

    // Increase CON by 1
    const increaseCon = screen.getByRole('button', { name: /Increase CON/i });
    fireEvent.click(increaseCon);
    expect(screen.getByText(/0 of 3 points remaining/i)).toBeInTheDocument();
    // At 0 points remaining, increase buttons should be disabled
    expect(increaseCon).toBeDisabled();
    expect(increaseStr).toBeDisabled();

    // Decrease STR from +2 to +1
    const decreaseStr = screen.getByRole('button', { name: /Decrease STR/i });
    fireEvent.click(decreaseStr);
    expect(screen.getByText(/1 of 3 points remaining/i)).toBeInTheDocument();
  });

  it('allows assigning and swapping Standard Array values via tactile chips with unified Total display', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();

    // Navigate to Abilities (section 6 in 2024 ruleset)
    const abilitiesPill = screen.getByRole('button', { name: /7\.\s*Abilities/i });
    fireEvent.click(abilitiesPill);

    expect(screen.getByRole('heading', { name: /Determine your ability scores/i })).toBeInTheDocument();

    // Standard Array starts unassigned ('—')
    const strBaseBox = screen.getByLabelText(/Strength Base Score/i);
    const dexBaseBox = screen.getByLabelText(/Dexterity Base Score/i);
    expect(strBaseBox).toHaveTextContent('—');
    expect(dexBaseBox).toHaveTextContent('—');

    // Assign 15 to STR and 14 to DEX
    fireEvent.click(screen.getByRole('button', { name: /Assign 15 to Strength/i }));
    fireEvent.click(screen.getByRole('button', { name: /Assign 14 to Dexterity/i }));
    expect(strBaseBox).toHaveTextContent('15');
    expect(dexBaseBox).toHaveTextContent('14');

    // Click "Assign 15 to Dexterity" chip -> swaps DEX to 15 and STR to 14
    const assign15ToDex = screen.getByRole('button', { name: /Assign 15 to Dexterity/i });
    fireEvent.click(assign15ToDex);
    expect(dexBaseBox).toHaveTextContent('15');
    expect(strBaseBox).toHaveTextContent('14');

    // Unified "Total:" labels rendered across the 6 cards
    const totalLabels = screen.getAllByText(/Total:/i);
    expect(totalLabels).toHaveLength(6);
  });

  it('supports Custom ability method with clean direct score inputs and steppers', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();

    // Navigate to Abilities
    const abilitiesPill = screen.getByRole('button', { name: /7\.\s*Abilities/i });
    fireEvent.click(abilitiesPill);

    // Switch to Custom (methods: Stat Roll - Custom - Standard Array - Point Buy)
    const customMethodBtn = screen.getByRole('button', { name: /^Custom$/i });
    fireEvent.click(customMethodBtn);

    // Clutter preset buttons should not exist
    expect(screen.queryByRole('button', { name: /All 10s/i })).not.toBeInTheDocument();

    const strInput = screen.getByRole('spinbutton', { name: /Strength Base Score/i });
    expect(strInput.value).toBe('10');

    // Type 18 for STR
    fireEvent.change(strInput, { target: { value: '18' } });
    expect(strInput.value).toBe('18');

    // Increase via stepper +
    const incStr = screen.getByRole('button', { name: /Increase base Strength/i });
    fireEvent.click(incStr);
    expect(strInput.value).toBe('19');
  });

  it('scrolls to top 0 when clicking either ruleset card or step 1 pill', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();

    const rulesetSection = document.getElementById('builder-section-ruleset');
    const scrollContainer = rulesetSection.parentElement;
    scrollContainer.scrollTo = vi.fn();

    // Click 2014 card
    fireEvent.click(screen.getByText(/D&D 5th Edition 2014 \(Legacy\)/i));
    expect(scrollContainer.scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' });

    // Click 2024 card
    fireEvent.click(screen.getByText(/D&D 5th Edition 2024/i));
    expect(scrollContainer.scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' });
  });

  it('scrolls a section flush to the top, leaving no strip of the section before it', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);
    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();

    const identitySection = document.getElementById('builder-section-identity');
    const scrollContainer = identitySection.parentElement;
    scrollContainer.scrollTo = vi.fn();
    scrollContainer.getBoundingClientRect = () => ({ top: 100 });
    identitySection.getBoundingClientRect = () => ({ top: 340 });

    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    expect(scrollContainer.scrollTo).toHaveBeenLastCalledWith({ top: 240, behavior: 'smooth' });
  });

  it('scrolls to bottom when clicking either equipment option in Equipment step', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();

    // Switch to 2014 ruleset
    fireEvent.click(screen.getByText(/D&D 5th Edition 2014 \(Legacy\)/i));

    const equipSection = document.getElementById('builder-section-equipment');
    const scrollContainer = equipSection.parentElement;
    Object.defineProperty(scrollContainer, 'scrollHeight', { value: 3200, configurable: true });
    scrollContainer.scrollTo = vi.fn();

    // Click "Starting Wealth"
    const wealthOption = screen.getByRole('button', { name: /Starting Wealth/i });
    fireEvent.click(wealthOption);
    expect(scrollContainer.scrollTo).toHaveBeenLastCalledWith({ top: 3200, behavior: 'smooth' });

    // Click "Class & Background Equipment"
    const gearOption = screen.getByRole('button', { name: /Class & Background Equipment/i });
    fireEvent.click(gearOption);
    expect(scrollContainer.scrollTo).toHaveBeenLastCalledWith({ top: 3200, behavior: 'smooth' });
  });

  it('applies opening and closing grid transitions to Starting Wealth card when toggling equipment options in 2014', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();

    // Switch to 2014 ruleset
    fireEvent.click(screen.getByText(/D&D 5th Edition 2014 \(Legacy\)/i));

    // Initially startingWealthMode is 'gear' -> wrapper has grid-rows-[0fr] opacity-0
    const wealthHeading = screen.getByText(/Starting Wealth \(/i);
    const transitionWrapper = wealthHeading.closest('.grid');
    expect(transitionWrapper).toHaveClass('grid-rows-[0fr]');
    expect(transitionWrapper).toHaveClass('opacity-0');
    expect(transitionWrapper).toHaveClass('transition-[grid-template-rows,opacity]');

    // Click "Starting Wealth" -> wrapper transitions to open: grid-rows-[1fr] opacity-100
    const wealthOption = screen.getByRole('button', { name: /Starting Wealth/i });
    fireEvent.click(wealthOption);
    expect(transitionWrapper).toHaveClass('grid-rows-[1fr]');
    expect(transitionWrapper).toHaveClass('opacity-100');

    // Click "Class & Background Equipment" -> wrapper transitions to closed: grid-rows-[0fr] opacity-0
    const gearOption = screen.getByRole('button', { name: /Class & Background Equipment/i });
    fireEvent.click(gearOption);
    expect(transitionWrapper).toHaveClass('grid-rows-[0fr]');
    expect(transitionWrapper).toHaveClass('opacity-0');
  });

  it('applies uniform opening and closing transition classes to Lineage panel when switching species', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();

    // Switch to 2014 where Dwarf has subrace and Tabaxi has none
    fireEvent.click(screen.getByText(/D&D 5th Edition 2014 \(Legacy\)/i));

    // Navigate to Race section
    fireEvent.click(screen.getByRole('button', { name: /3\.\s*Race & Subrace/i }));
    expect(await screen.findByRole('heading', { name: /Choose your race & subrace/i })).toBeInTheDocument();

    // Select Dwarf -> has subraces
    fireEvent.click(screen.getByRole('button', { name: /^Dwarf/i }));
    const lineageHeading = screen.getByText(/Choose Subrace for Dwarf:/i);
    const lineageWrapper = lineageHeading.closest('.grid');
    expect(lineageWrapper).toHaveClass('grid-rows-[1fr]');
    expect(lineageWrapper).toHaveClass('opacity-100');
    expect(lineageWrapper).toHaveClass('transition-[grid-template-rows,opacity]');

    // Select Tabaxi -> has no subraces -> panel closes smoothly
    fireEvent.click(screen.getByRole('button', { name: /^Tabaxi/i }));
    expect(lineageWrapper).toHaveClass('grid-rows-[0fr]');
    expect(lineageWrapper).toHaveClass('opacity-0');
    expect(lineageWrapper).toHaveClass('pointer-events-none');
    // Content stays mounted in DOM during exit animation
    expect(screen.getByText(/Choose Subrace for Dwarf:/i)).toBeInTheDocument();
  });

  it('animates ability score helper banners on open and close across method changes', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();

    // Navigate to Abilities section
    fireEvent.click(screen.getByRole('button', { name: /7\.\s*Abilities/i }));
    expect(await screen.findByRole('heading', { name: /Determine your ability scores/i })).toBeInTheDocument();

    // Default method is Standard Array
    const stdPoolLabel = screen.getByText(/Standard Array Pool:/i);
    const stdWrapper = stdPoolLabel.closest('.grid');
    expect(stdWrapper).toHaveClass('grid-rows-[1fr]');
    expect(stdWrapper).toHaveClass('opacity-100');

    // Switch to Custom -> Standard Array closes with grid-rows-[0fr] opacity-0
    fireEvent.click(screen.getByRole('button', { name: 'Custom' }));
    expect(stdWrapper).toHaveClass('grid-rows-[0fr]');
    expect(stdWrapper).toHaveClass('opacity-0');
    // Elements remain mounted in DOM to animate closing
    expect(screen.getByText(/Standard Array Pool:/i)).toBeInTheDocument();
    // Custom scores default to 10 but must NOT bleed assignments into closing Standard Array pool banner chips
    expect(screen.queryByText(/\(STR\)/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\(DEX\)/i)).not.toBeInTheDocument();

    // Switch to Point Buy -> Point Buy expands with grid-rows-[1fr] opacity-100
    fireEvent.click(screen.getByRole('button', { name: 'Point Buy' }));
    const pbLabel = screen.getByText(/Point Buy Budget:/i);
    const pbWrapper = pbLabel.closest('.grid');
    expect(pbWrapper).toBe(stdWrapper);
    expect(pbWrapper).toHaveClass('grid-rows-[1fr]');
    expect(pbWrapper).toHaveClass('opacity-100');

    // Method selector and ruleset buttons use uniform ring-white/30 outline matching prepared cards
    const rulesetBtn = screen.getByRole('button', { name: /D&D 5th Edition 2024/i });
    expect(rulesetBtn.className).toContain('ring-1 ring-white/30');
    expect(rulesetBtn.className).not.toContain('ring-dnd-gold');

    // Switching between Point Buy and Standard Array keeps top banner open without collapse
    fireEvent.click(screen.getByRole('button', { name: 'Standard Array' }));
    expect(screen.getByText(/Standard Array Pool:/i)).toBeInTheDocument();
    expect(stdWrapper).toHaveClass('grid-rows-[1fr]');
    expect(stdWrapper).toHaveClass('opacity-100');

    // Reset button in Standard Array clears assignments
    const stdResetBtn = screen.getByRole('button', { name: /Reset/i });
    expect(stdResetBtn).toBeInTheDocument();
    fireEvent.click(stdResetBtn);

    // Switch back to Point Buy and check Point Buy Reset button and chip badges
    fireEvent.click(screen.getByRole('button', { name: 'Point Buy' }));
    expect(screen.getByText(/of 27 Remaining/i)).toBeInTheDocument();
    expect(screen.getByText(/Spent/i)).toBeInTheDocument();
    const pbResetBtn = screen.getByRole('button', { name: /Reset/i });
    expect(pbResetBtn).toBeInTheDocument();
  });

  it('wraps dynamic panels and ability cards in SmoothSize to animate size changes', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();

    // 1. Class Detail Viewer
    fireEvent.click(screen.getByRole('button', { name: /3\.\s*Class/i }));
    expect(await screen.findByRole('heading', { name: /Choose your class/i })).toBeInTheDocument();
    const classDetail = screen.getByText(/Hit Die: d10 • Saves: STR, CON/i).closest('.rounded-xl');
    expect(classDetail).toBeInTheDocument();

    // 2. Species Detail Viewer
    fireEvent.click(screen.getByRole('button', { name: /5\.\s*Species/i }));
    expect(await screen.findByRole('heading', { name: /Choose your species/i })).toBeInTheDocument();
    const speciesDetail = screen.getByText(/30 ft Speed/i).closest('.rounded-xl');
    expect(speciesDetail).toBeInTheDocument();

    // 3. Ability Score Cards
    fireEvent.click(screen.getByRole('button', { name: /7\.\s*Abilities/i }));
    expect(await screen.findByRole('heading', { name: /Determine your ability scores/i })).toBeInTheDocument();
    const strLabel = screen.getByText('Strength');
    const strCard = strLabel.closest('.rounded-xl');
    expect(strCard).toBeInTheDocument();
  });

  it('unifies active selection outline across all cards with ring-1 ring-white/30 and transition-colors', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();

    // 1. Ruleset card
    const ruleset2024 = screen.getByRole('button', { name: /D&D 5th Edition 2024/i });
    expect(ruleset2024.className).toContain('ring-1 ring-white/30');
    expect(ruleset2024.className).toContain('transition-colors');

    // 2. Class card
    const fighterBtn = screen.getByRole('button', { name: /Fighter/i });
    expect(fighterBtn.querySelector('svg')).toBeInTheDocument();
    fireEvent.click(fighterBtn);
    expect(fighterBtn.className).toContain('ring-1 ring-white/30');
    expect(fighterBtn.className).toContain('transition-colors');

    // 3. Equipment card
    const equipA = screen.getAllByRole('button', { name: /Class Equipment/i })[0];
    expect(equipA.className).toContain('ring-1 ring-white/30');
    expect(equipA.className).toContain('transition-colors');
    expect(screen.getByText('Total Starting Gold')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Starting Wealth/i }).length).toBeGreaterThan(0);

    // 4. Species grid scroll container uses p-1 so glowing ring-1 outlines are not clipped
    const humanBtn = screen.getByRole('button', { name: /Human Speed/i });
    expect(humanBtn.parentElement.className).toContain('p-1');
    expect(humanBtn.parentElement.className).not.toContain('pr-1 ');

    // 5. Background card origin feat text matches class card hit die text (text-slate-400)
    const soldierBtn = screen.getByRole('button', { name: /Soldier/i });
    const soldierFeatText = soldierBtn.querySelector('.text-slate-400');
    expect(soldierFeatText).toBeInTheDocument();
    expect(soldierFeatText.textContent).toContain('Feat: Savage Attacker');
  });

  it('uses Title Case headers with gold category icons, non-uppercase Recommended badge, and non-monospace Class Detail badge', async () => {
    const { container } = render(
      <CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />
    );

    const rulesetHeading = await screen.findByRole('heading', { name: /Choose Your Ruleset/i });
    expect(rulesetHeading.textContent).toBe('Choose Your Ruleset');
    expect(rulesetHeading.parentElement.querySelector('svg.text-dnd-gold')).toBeInTheDocument();

    // No 01 / 02 monospace section badges
    expect(container.querySelector('.font-mono')).toBeNull();

    // Recommended badge is Title Case without uppercase class
    const recommendedBadge = screen.getByText('Recommended');
    expect(recommendedBadge.className).not.toContain('uppercase');

    // Class Detail Viewer Hit Die & Saves badge uses standard font and pill badge
    const hitDieBadge = screen.getByText(/Hit Die: d10 • Saves: STR, CON/i);
    expect(hitDieBadge.className).not.toContain('font-mono');
    expect(hitDieBadge.className).toContain('bg-dnd-gold/15');
    expect(hitDieBadge.className).toContain('text-dnd-gold');
  });

  it('renders decoupled intrinsic-aspect portrait card alongside identity and traits form card with Character Lore card below', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    // Navigate to Identity step
    fireEvent.click(screen.getByRole('button', { name: /2\.\s*Identity/i }));
    expect(await screen.findByRole('heading', { name: /Character Identity/i })).toBeInTheDocument();

    // Portrait upload container and button
    const portraitBtn = screen.getByRole('button', { name: /Upload character portrait/i });
    expect(portraitBtn).toBeInTheDocument();
    expect(screen.getByText('Add Portrait')).toBeInTheDocument();

    // Top profile card pairs the intrinsic-aspect portrait with Character Name, Age, Gender, and Alignment
    const portraitCard = portraitBtn.closest('.character-profile-card');
    expect(portraitCard).toBeInTheDocument();
    expect(portraitCard).toHaveClass('sm:items-stretch');
    expect(portraitCard.querySelector('.bg-gradient-to-r')).toBeInTheDocument();

    // File input for portrait
    const fileInput = screen.getByLabelText('Portrait file input');
    expect(fileInput).toBeInTheDocument();
    expect(fileInput).toHaveAttribute('type', 'file');

    // Name field is full width of info column (line 1)
    const nameInput = screen.getByPlaceholderText(/e\.g\. Gale of Waterdeep/i);
    expect(nameInput).toBeInTheDocument();

    // Age, Gender, and Alignment are on line 2 in a 4-col grid:
    // Age has col-span-1, Gender has col-span-1, Alignment has col-span-2
    const ageInput = screen.getByPlaceholderText(/e\.g\. 28/i);
    const genderInput = screen.getByPlaceholderText(/e\.g\. Male \/ Female \/ Non-binary/i);
    const alignmentInput = screen.getByPlaceholderText(/e\.g\. Chaotic Good/i);

    expect(ageInput.closest('div')).toHaveClass('col-span-1');
    expect(genderInput.closest('div')).toHaveClass('col-span-1');
    expect(alignmentInput.closest('div')).toHaveClass('col-span-2');

    // No Appearance input exists
    expect(screen.queryByPlaceholderText(/Silver hair/i)).toBeNull();

    // All 4 Character Traits (Personality Traits, Ideals, Bonds, Flaws) are directly visible in the 2x2 grid
    expect(screen.getByPlaceholderText(/e\.g\. Curious and soft-spoken/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e\.g\. Knowledge\. The path to power/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e\.g\. An ancient tome I must protect/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e\.g\. Overconfident in arcane mastery/i)).toBeInTheDocument();

    // Character Lore textarea is directly visible below with uniform 40px spacing rhythm
    const loreLabel = screen.getByText('Character Lore');
    expect(loreLabel).toBeInTheDocument();
    expect(loreLabel.closest('.\\!mt-5')).toBeInTheDocument();
    const loreTextarea = screen.getByPlaceholderText(/Write character background, origin, or personal history/i);
    expect(loreTextarea).toBeInTheDocument();
    expect(loreTextarea).toHaveClass('block');
    // Grows with its text like Character Lore on the sheet: no drag handle, four lines at least
    expect(loreTextarea).toHaveClass('resize-none', 'transition-[height]');
    expect(loreTextarea).not.toHaveClass('resize-y');
    expect(loreTextarea.style.minHeight).toBe('90px');
  });

  it('opens ImageCropModal upon file selection in Identity step and sets portrait on apply without forcing aspect ratio', async () => {
    // Mock canvas methods for jsdom
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
      drawImage: vi.fn(),
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      getImageData: vi.fn(),
      putImageData: vi.fn(),
    });
    HTMLCanvasElement.prototype.toDataURL = vi.fn().mockReturnValue('data:image/webp;base64,mockCroppedAvatar');

    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    // Navigate to Identity step
    fireEvent.click(screen.getByRole('button', { name: /2\.\s*Identity/i }));
    expect(await screen.findByRole('heading', { name: /Character Identity/i })).toBeInTheDocument();

    const fileInput = screen.getByLabelText('Portrait file input');
    const fakeFile = new File(['fake-bytes'], 'avatar.jpg', { type: 'image/jpeg' });

    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    // Expect crop modal to open
    expect(await screen.findByRole('heading', { name: /Crop Character Portrait/i })).toBeInTheDocument();

    // Click Apply Crop
    fireEvent.click(screen.getByRole('button', { name: /Apply Crop/i }));

    // Crop modal closes and portrait image is rendered with w-full h-auto block (intrinsic aspect ratio)
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Crop Character Portrait/i })).toBeNull();
    });
    const portraitImg = screen.getByAltText(/Character Portrait/i);
    expect(portraitImg).toBeInTheDocument();
    expect(portraitImg).toHaveClass('w-full', 'h-auto', 'block');
  });

  it('displays Select Feat dropdown inside the Feat trait card when species or subrace grants a feat, transforms into an A-Z searchable field on click, and does NOT show it for non-feat Human subraces like Mark of Passage', async () => {
    const speciesWithFeat = [
      ...mockSpecies.filter((s) => s.id !== 'human-2024'),
      {
        id: 'human-2024',
        name: 'Human',
        edition: '2024',
        speed: 30,
        size: 'Small or Medium',
        darkvision: 0,
        traits: [
          { name: 'Versatile', description: 'You gain an Origin feat of your choice.' },
        ],
        subraces: [
          {
            id: 'human-mark-of-passage-2024',
            name: 'Mark of Passage Human',
            subraceName: 'Mark of Passage',
            traits: [{ name: 'Magical Passage', description: 'You can cast misty step.' }],
            speed: 35,
            darkvision: 0,
          },
          {
            id: 'human-variant-2024',
            name: 'Variant Human',
            subraceName: 'Variant',
            traits: [
              { name: 'Skills', description: 'You gain proficiency in one skill of your choice.' },
              { name: 'Feat', description: 'You gain one feat of your choice.' },
            ],
            speed: 30,
            darkvision: 0,
          },
        ],
      },
      {
        id: 'custom-lineage-2024',
        name: 'Custom Lineage',
        edition: '2024',
        speed: 30,
        size: 'Small or Medium',
        darkvision: 60,
        traits: [{ name: 'Feat', description: 'You gain one feat of your choice for which you qualify.' }],
        subraces: [],
      },
    ];
    global.fetch = vi.fn().mockImplementation((url) => {
      if (url.includes('classes.json')) return Promise.resolve({ ok: true, json: async () => mockClasses });
      if (url.includes('species.json')) return Promise.resolve({ ok: true, json: async () => speciesWithFeat });
      if (url.includes('backgrounds.json'))
        return Promise.resolve({
          ok: true,
          json: async () => [
            {
              id: 'wayfarer-2024',
              name: 'Wayfarer',
              edition: '2024',
              eligibleAbilities: ['dex', 'wis', 'cha'],
              originFeat: 'Lucky',
              skillProficiencies: ['insight', 'stealth'],
            },
          ],
        });
      if (url.includes('feats.json'))
        return Promise.resolve({
          ok: true,
          json: async () => [
            {
              name: 'Lucky',
              source: 'XPHB',
              typeLine: 'Origin Feat',
              trackedResource: { max: 3, resetOn: 'LR' },
              description: 'Origin Feat\n\nYou have Luck Points.',
            },
            {
              name: 'Alert',
              source: 'XPHB',
              typeLine: 'Origin Feat',
              description: 'Origin Feat\n\nInitiative Proficiency.',
            },
          ],
        });
      return Promise.resolve({ ok: false });
    });

    const { resetBuilderDataCache } = await import('../../utils/builderData');
    const { resetFeatsCatalogueCache } = await import('../../utils/featsCatalogue');
    resetBuilderDataCache();
    resetFeatsCatalogueCache();

    const onCreate = vi.fn();
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={onCreate} />);

    await screen.findByRole('heading', { name: /Choose your ruleset/i });

    // Select Human -> defaults to first subrace (Mark of Passage), which does NOT grant a feat
    fireEvent.click(screen.getByRole('button', { name: /^Human/i }));
    expect(screen.queryByRole('button', { name: /Select Feat/i })).toBeNull();

    // Switch subrace to Variant Human -> grants a feat, so Select Feat dropdown appears inside the Feat trait card
    fireEvent.click(screen.getByRole('button', { name: /^Variant$/i }));
    const selectFeatBtn = await screen.findByRole('button', { name: /Select Feat/i });
    expect(selectFeatBtn).toBeInTheDocument();

    // Feat trait card must be displayed FIRST before Skills trait card
    const featCard = selectFeatBtn.closest('.bg-dnd-card');
    const traitsContainer = featCard.parentElement;
    expect(traitsContainer.firstElementChild).toBe(featCard);

    // Click Select Feat dropdown -> transforms into searchable input and immediately shows A-Z options as floating overlay
    fireEvent.click(selectFeatBtn);
    const featInput = await screen.findByLabelText(/Species Starting Feat/i);
    expect(featInput).toBeInTheDocument();

    const listbox = screen.getByRole('listbox', { name: /Feat options/i });
    expect(listbox).toHaveClass('z-[60]', 'overflow-y-auto', 'custom-scroll', 'shadow-2xl');
    expect(listbox).toHaveAttribute('data-floating-layer');
    expect(listbox.style.position).toBe('fixed');

    // All A-Z feats appear immediately without typing
    const options = screen.getAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual([
      expect.stringContaining('Alert'),
      expect.stringContaining('Lucky'),
    ]);

    // Pick Alert from the dropdown list
    fireEvent.mouseDown(options[0]);

    // Dropdown closes and button now shows Alert
    expect(screen.getByRole('button', { name: /Select Feat/i })).toHaveTextContent('Alert');

    // Feat card expands below the dropdown with a border-t border-white/5 subdivision line and displays the feat description
    const featDescriptionEl = screen.getByTestId('selected-species-feat-description');
    expect(featDescriptionEl).toHaveClass('border-t', 'border-white/5');
    expect(featDescriptionEl).toHaveTextContent('Origin Feat Initiative Proficiency.');

    // Navigate to final step and click Create Character
    fireEvent.click(screen.getByRole('button', { name: /8\.\s*Equipment/i }));
    const finishBtn = screen.getByRole('button', { name: /Create Character/i });
    fireEvent.click(finishBtn);

    expect(onCreate).toHaveBeenCalledTimes(1);
    const created = onCreate.mock.calls[0][0];

    // Background Origin Feat (Lucky) + Species Starting Feat (Alert)
    expect(created.sheet.feats.map((f) => f.name)).toEqual(['Lucky', 'Alert']);
    // Lucky is tracked and linked to the Lucky feat (alongside routed species/class features)
    const linkedResources = created.sheet.trackedResources.filter((r) => r.linkedFeatId);
    expect(linkedResources).toHaveLength(1);
    expect(linkedResources[0].name).toBe('Lucky');
    expect(linkedResources[0].max).toBe(3);
    expect(linkedResources[0].linkedFeatId).toBe(created.sheet.feats[0].id);
    expect(created.sheet.trackedResources.map((r) => r.name)).toEqual(['Lucky', 'Skills', 'Second Wind']);
  });

  it('2024: lets user pick 2 Standard Languages from Origin and saves them to sheet.proficiencies.languages', async () => {
    const onCreate = vi.fn();
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={onCreate} />);

    expect(await screen.findByRole('heading', { name: /Choose your languages/i })).toBeInTheDocument();
    expect(screen.getByText(/Choose 2 Standard Languages \(0\/2\)/i)).toBeInTheDocument();

    // Pick 2 standard languages
    fireEvent.click(screen.getByRole('button', { name: /^Elvish$/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Draconic$/i }));
    expect(screen.getByText(/Choose 2 Standard Languages \(2\/2\)/i)).toBeInTheDocument();

    // Trying to pick a 3rd does not exceed 2
    fireEvent.click(screen.getByRole('button', { name: /^Dwarvish$/i }));
    expect(screen.getByText(/Choose 2 Standard Languages \(2\/2\)/i)).toBeInTheDocument();

    // Finish character
    fireEvent.click(screen.getByRole('button', { name: /8\.\s*Equipment/i }));
    fireEvent.click(screen.getByRole('button', { name: /Create Character/i }));

    expect(onCreate).toHaveBeenCalledTimes(1);
    const created = onCreate.mock.calls[0][0];
    expect(created.sheet.proficiencies.languages).toEqual(['Common', 'Elvish', 'Draconic']);
  });

  it('2014: derives automatic languages and pick budget from race, background, and class', async () => {
    const onCreate = vi.fn();
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={onCreate} />);

    expect(await screen.findByRole('heading', { name: /Choose your ruleset/i })).toBeInTheDocument();
    fireEvent.click(screen.getByText(/D&D 5th Edition 2014 \(Legacy\)/i));

    // Default 2014 species in mockSpecies is Tabaxi (+1 additional language of choice) + Soldier (0) + Fighter (0)
    expect(await screen.findByText(/Choose 1 Additional Language \(0\/1\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Sylvan$/i }));
    expect(screen.getByText(/Choose 1 Additional Language \(1\/1\)/i)).toBeInTheDocument();

    // Switching to Dwarf (Common + Dwarvish, 0 picks with Soldier) updates known languages and clears extra picks
    fireEvent.click(screen.getByRole('button', { name: /^Dwarf\b/i }));
    expect(screen.getByText(/do not grant additional language choices/i)).toBeInTheDocument();

    // Finish character -> Common + Dwarvish
    fireEvent.click(screen.getByRole('button', { name: /8\.\s*Equipment/i }));
    fireEvent.click(screen.getByRole('button', { name: /Create Character/i }));

    expect(onCreate).toHaveBeenCalledTimes(1);
    const created = onCreate.mock.calls[0][0];
    expect(created.sheet.proficiencies.languages).toEqual(['Common', 'Dwarvish']);
  });

  it('2024: renders Ability Score Boost and full detailed Origin Feat as separate inner cards inside the Background detail container', async () => {
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: /Choose your background/i })).toBeInTheDocument();

    const asiCard = screen.getByTestId('background-asi-card');
    expect(asiCard).toHaveClass('bg-dnd-card');
    expect(asiCard).toHaveTextContent(/Ability Score Boost/i);

    const featCard = screen.getByTestId('background-origin-feat-card');
    expect(featCard).toHaveClass('bg-dnd-card');
    expect(featCard).toHaveTextContent(/Origin Feat:/i);

    const featDesc = screen.getByTestId('background-origin-feat-description');
    expect(featDesc).toHaveTextContent(/Reroll weapon damage dice once per turn\.|You have Luck Points\./);
  });
});
