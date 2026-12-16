import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import ResourcesCard from './ResourcesCard';
import { resetFeatsCatalogueCache } from '../../utils/featsCatalogue';
import { resetBuilderDataCache } from '../../utils/builderData';
import { resetFeaturesCatalogueCache } from '../../utils/featuresCatalogue';

describe('ResourcesCard', () => {
  const mockResources = [
    { id: 'res_1', name: 'Lucky', current: 2, max: 3, resetOn: 'LR', note: 'Eldritch Adept' },
  ];

  it('renders tracked resources and increments counter on click', () => {
    const handleUpdate = vi.fn();
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes="Sample feature notes"
        onUpdateResources={handleUpdate}
        onUpdateNotes={() => {}}
      />
    );
    expect(screen.getByText('Lucky')).toBeInTheDocument();
    expect(screen.getByText((_, el) => el?.textContent?.replace(/\s+/g, ' ').trim() === '2 / 3')).toBeInTheDocument();

    const incBtn = screen.getByLabelText('Increment Lucky');
    fireEvent.click(incBtn);
    expect(handleUpdate).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'res_1', current: 3 }),
    ]);
  });

  it('splits features into Active and Passive subdivisions', () => {
    const mixed = [
      { id: 'p1', name: 'Scholar', tracked: false },
      { id: 'a1', name: 'Lucky', tracked: true, current: 3, max: 3, resetOn: 'LR' },
      { id: 'p2', name: 'Potent Cantrip', tracked: false },
      { id: 'a2', name: 'Arcane Recovery', tracked: true, current: 1, max: 1, resetOn: 'LR' },
    ];
    render(<ResourcesCard trackedResources={mixed} featuresNotes="" />);
    const active = screen.getByTestId('features-active');
    const passive = screen.getByTestId('features-passive');
    expect(within(active).getByText('Active')).toBeInTheDocument();
    expect(within(passive).getByText('Passive', { selector: '[data-testid="features-group-label"]' })).toBeInTheDocument();
    expect(within(active).getAllByTestId('tracked-resource-item').map((c) => c.getAttribute('aria-label')))
      .toEqual(['View Lucky details', 'View Arcane Recovery details']);
    expect(within(passive).getAllByTestId('tracked-resource-item').map((c) => c.getAttribute('aria-label')))
      .toEqual(['View Scholar details', 'View Potent Cantrip details']);
    // Active comes first; the line between them is the standard subdivision line
    expect(active.compareDocumentPosition(passive) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(passive).toHaveClass('border-t', 'border-white/5');
    expect(active).not.toHaveClass('border-t');
    // 8px above and below the line, like the Character card; a space-y parent would override the top margin
    expect(passive).toHaveClass('mt-2', 'pt-2');
    expect(passive.parentElement.className).not.toMatch(/\bspace-y-/);
  });

  it('shows only the subdivision that has features', () => {
    render(<ResourcesCard trackedResources={[{ id: 'p1', name: 'Scholar', tracked: false }]} featuresNotes="" />);
    expect(screen.queryByTestId('features-active')).not.toBeInTheDocument();
    expect(screen.getByTestId('features-passive')).not.toHaveClass('border-t');
  });

  it('decrements counter on click and clamps to 0', () => {
    const handleUpdate = vi.fn();
    render(
      <ResourcesCard
        trackedResources={[{ id: 'res_1', name: 'Lucky', current: 0, max: 3, resetOn: 'LR' }]}
        featuresNotes=""
        onUpdateResources={handleUpdate}
        onUpdateNotes={() => {}}
      />
    );
    const decBtn = screen.getByLabelText('Decrement Lucky');
    fireEvent.click(decBtn);
    expect(handleUpdate).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'res_1', current: 0 }),
    ]);
  });

  it('updates freeform feature notes on change', () => {
    const handleNotes = vi.fn();
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes="Existing notes"
        onUpdateResources={() => {}}
        onUpdateNotes={handleNotes}
      />
    );
    const textarea = screen.getByLabelText(/Feature Notes/i);
    fireEvent.change(textarea, { target: { value: 'New features note' } });
    expect(handleNotes).toHaveBeenCalledWith('New features note');
  });

  it('hides delete controls when isEditing is false, but shows add controls', () => {
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        feats={['War Caster']}
        isEditing={false}
        onUpdateResources={() => {}}
        onUpdateNotes={() => {}}
        onUpdateFeats={() => {}}
      />
    );

    // Delete buttons should not be present
    expect(screen.queryByLabelText('Delete Lucky')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Remove feat War Caster')).not.toBeInTheDocument();
    // Add buttons should be drawn outside editing state
    const addButtons = screen.getAllByRole('button', { name: /^\+ Add$/i });
    expect(addButtons).toHaveLength(2);
  });

  it('allows adding a new resource via inline form when isEditing is true', () => {
    const handleUpdate = vi.fn();
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        isEditing={true}
        onUpdateResources={handleUpdate}
        onUpdateNotes={() => {}}
      />
    );
    const openAddBtn = within(screen.getByTestId('tracked-resources-subdivision')).getByRole('button', { name: /^\+ Add$/i });
    fireEvent.click(openAddBtn);

    fireEvent.click(screen.getByRole('checkbox', { name: /track uses/i }));
    const nameInput = screen.getByLabelText('Feature Name');
    const maxInput = screen.getByLabelText('Max Uses');
    fireEvent.change(nameInput, { target: { value: 'Chronal Shift' } });
    fireEvent.change(maxInput, { target: { value: '2' } });

    const saveBtn = screen.getByRole('button', { name: /save feature/i });
    fireEvent.click(saveBtn);

    expect(handleUpdate).toHaveBeenCalledWith([
      ...mockResources,
      expect.objectContaining({ name: 'Chronal Shift', tracked: true, max: 2, current: 2 }),
    ]);
  });

  it('allows dragging to reorder tracked resources when isEditing is true', () => {
    const handleUpdate = vi.fn();
    const twoResources = [
      { id: 'res_1', name: 'Lucky', current: 2, max: 3, resetOn: 'LR', note: 'Eldritch Adept' },
      { id: 'res_2', name: 'Arcane Recovery', current: 1, max: 1, resetOn: 'SR', note: '' },
    ];
    render(
      <ResourcesCard
        trackedResources={twoResources}
        featuresNotes=""
        isEditing={true}
        onUpdateResources={handleUpdate}
        onUpdateNotes={() => {}}
      />
    );

    // Grip icons rendered in edit mode
    const grips = screen.getAllByTestId('resource-drag-handle');
    expect(grips).toHaveLength(2);

    const cards = screen.getAllByTestId('tracked-resource-item');
    expect(cards[0]).toHaveAttribute('draggable', 'true');

    // Simulate drag start on first item ("Lucky")
    fireEvent.dragStart(cards[0], {
      dataTransfer: { setData: vi.fn(), effectAllowed: 'move' },
    });

    // Simulate drag over and drop onto second item ("Arcane Recovery")
    fireEvent.dragOver(cards[1], {
      dataTransfer: { dropEffect: 'move' },
    });
    fireEvent.drop(cards[1]);

    // Order should be swapped: Arcane Recovery first, then Lucky
    expect(handleUpdate).toHaveBeenCalledWith([
      twoResources[1],
      twoResources[0],
    ]);
  });

  it('does not allow dragging or render grip handles when isEditing is false', () => {
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        isEditing={false}
        onUpdateResources={() => {}}
        onUpdateNotes={() => {}}
      />
    );

    expect(screen.queryByTestId('resource-drag-handle')).not.toBeInTheDocument();
    const cards = screen.getAllByTestId('tracked-resource-item');
    expect(cards[0]).toHaveAttribute('draggable', 'false');
  });

  it('renders Feats subdivision, normalizes legacy string feats, and allows adding and two-click deleting feats', () => {
    const handleUpdateFeats = vi.fn();
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        feats={['War Caster', 'Alert']}
        isEditing={true}
        onUpdateResources={() => {}}
        onUpdateNotes={() => {}}
        onUpdateFeats={handleUpdateFeats}
      />
    );

    // Displays existing feats
    expect(screen.getByText('Feats:')).toBeInTheDocument();
    expect(screen.getByText('War Caster')).toBeInTheDocument();
    expect(screen.getByText('Alert')).toBeInTheDocument();

    // Click + Add to toggle form
    const addBtn = within(screen.getByTestId('feats-subdivision')).getByRole('button', { name: /^\+ Add$/i });
    fireEvent.click(addBtn);

    const input = screen.getByPlaceholderText(/War Caster, Alert/i);
    fireEvent.change(input, { target: { value: 'Fey Touched' } });
    fireEvent.change(screen.getByLabelText('Feat Description'), {
      target: { value: 'Learn Misty Step.' },
    });

    const submitBtn = screen.getByRole('button', { name: /^Save Feat$/i });
    fireEvent.click(submitBtn);

    expect(handleUpdateFeats).toHaveBeenCalledWith([
      expect.objectContaining({ name: 'War Caster' }),
      expect.objectContaining({ name: 'Alert' }),
      expect.objectContaining({ name: 'Fey Touched', note: 'Learn Misty Step.' }),
    ]);

    // Two-click delete feat from chip
    const removeBtn = screen.getByLabelText('Delete Alert');
    fireEvent.click(removeBtn);
    expect(removeBtn).toHaveAttribute('aria-label', 'Click again to delete Alert');
    fireEvent.click(removeBtn);
    expect(handleUpdateFeats).toHaveBeenLastCalledWith([
      expect.objectContaining({ name: 'War Caster' }),
    ]);
  });

  it('opens feat viewer pane above Feats when clicking a feat chip and closes resource viewer if open', () => {
    const handleUpdateFeats = vi.fn();
    const handleUpdateResources = vi.fn();
    const sampleFeats = [
      { id: 'feat_wc', name: 'War Caster', note: 'Advantage on Concentration saves.', color: 'sky' },
    ];
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        feats={sampleFeats}
        onUpdateResources={handleUpdateResources}
        onUpdateFeats={handleUpdateFeats}
      />
    );

    // Open Tracked Resource viewer first
    fireEvent.click(screen.getByText('Lucky').closest('[data-testid="tracked-resource-item"]'));
    expect(screen.getByTestId('resource-viewer-card')).toBeInTheDocument();

    // Click War Caster feat chip -> opens feat viewer and closes resource viewer
    fireEvent.click(screen.getByTestId('feat-chip-feat_wc'));
    expect(screen.getByTestId('feat-viewer-card')).toBeInTheDocument();
    expect(screen.getByText('Advantage on Concentration saves.')).toBeInTheDocument();

    // Delete feat from inside feat viewer via two-click confirm
    const viewer = screen.getByTestId('feat-viewer-card');
    const delBtn = viewer.querySelector('button[aria-label="Delete War Caster"]');
    fireEvent.click(delBtn);
    expect(delBtn).toHaveAttribute('aria-label', 'Click again to delete War Caster');
    fireEvent.click(delBtn);
    expect(handleUpdateFeats).toHaveBeenCalledWith([]);
  });

  it('renders delete icon button next to X in FeatForm editing mode with two-click confirm and cancels via X', () => {
    const handleUpdateFeats = vi.fn();
    render(
      <ResourcesCard
        trackedResources={[]}
        featuresNotes=""
        feats={[{ id: 'feat_wc', name: 'War Caster', note: 'Advantage on saves.' }]}
        onUpdateFeats={handleUpdateFeats}
      />
    );

    // Open viewer
    fireEvent.click(screen.getByTestId('feat-chip-feat_wc'));
    // Click edit button
    fireEvent.click(screen.getByLabelText('Edit War Caster'));

    const editForm = screen.getByTestId('feat-edit-form');
    expect(editForm).toBeInTheDocument();

    // Verify Cancel button in footer is removed
    expect(screen.queryByText('Cancel')).toBeNull();

    // Delete icon button is present in the header next to X
    const delBtn = editForm.querySelector('button[aria-label="Delete War Caster"]');
    expect(delBtn).toBeInTheDocument();

    // Close button (X) is present and cancels edit mode
    const closeBtn = editForm.querySelector('button[aria-label="Close"]');
    expect(closeBtn).toBeInTheDocument();

    // First click arms delete button
    fireEvent.click(delBtn);
    expect(delBtn).toHaveAttribute('aria-label', 'Click again to delete War Caster');
    expect(handleUpdateFeats).not.toHaveBeenCalled();

    // Second click triggers delete
    fireEvent.click(delBtn);
    expect(handleUpdateFeats).toHaveBeenCalledWith([]);
  });

  it('autofills feat from catalogue suggestion and creates linked tracked resource when Track Resource is checked', async () => {
    resetFeatsCatalogueCache();
    const handleUpdateFeats = vi.fn();
    const handleUpdateResources = vi.fn();
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          name: 'Fey Touched',
          source: 'TCE',
          typeLine: 'Feat • +1 INT/WIS/CHA',
          trackedResource: { max: 1, resetOn: 'LR' },
          description: 'Feat • +1 INT/WIS/CHA\n\nLearn Misty Step and one 1st-level spell.',
        },
      ],
    });

    render(
      <ResourcesCard
        trackedResources={[]}
        featuresNotes=""
        feats={[]}
        onUpdateResources={handleUpdateResources}
        onUpdateFeats={handleUpdateFeats}
      />
    );

    fireEvent.click(within(screen.getByTestId('feats-subdivision')).getByRole('button', { name: /^\+ Add$/i }));

    // Wait for catalogue load
    const nameInput = screen.getByLabelText('Feat Name');
    fireEvent.focus(nameInput);
    fireEvent.change(nameInput, { target: { value: 'Fey' } });

    const option = await screen.findByText('Fey Touched');
    expect(option).toBeInTheDocument();

    fireEvent.mouseDown(option);

    expect(nameInput).toHaveValue('Fey Touched');
    expect(screen.getByLabelText('Feat Description')).toHaveValue(
      'Feat • +1 INT/WIS/CHA\n\nLearn Misty Step and one 1st-level spell.'
    );
    expect(screen.getByLabelText('Add Linked Feature')).toBeChecked();
    // Says where the counter goes
    expect(screen.getByText('Adds this feat to Features to track its uses')).toBeInTheDocument();
    expect(screen.getByLabelText('Tracked Resource Max')).toHaveValue(1);

    const saveBtn = screen.getByRole('button', { name: /^Save Feat$/i });
    fireEvent.click(saveBtn);

    expect(handleUpdateFeats).toHaveBeenCalledWith([
      expect.objectContaining({
        name: 'Fey Touched',
        note: 'Feat • +1 INT/WIS/CHA\n\nLearn Misty Step and one 1st-level spell.',
        statModifiers: { int: 1 },
      }),
    ]);
    expect(handleUpdateResources).toHaveBeenCalledWith([
      expect.objectContaining({
        name: 'Fey Touched',
        max: 1,
        current: 1,
        resetOn: 'LR',
      }),
    ]);
  });

  it('defaults feat stat boost to the first allowed ability on autofill, renders +1 STAT badge on feat chip and viewer, and lets user change or disable it', async () => {
    resetFeatsCatalogueCache();
    const handleUpdateFeats = vi.fn();
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          name: 'Fey Touched',
          source: 'XPHB',
          typeLine: 'General Feat (Prerequisite: Level 4+) • +1 INT/WIS/CHA',
          description: 'General Feat (Prerequisite: Level 4+) • +1 INT/WIS/CHA\n\nLearn Misty Step.',
        },
      ],
    });

    const { rerender } = render(
      <ResourcesCard
        trackedResources={[]}
        featuresNotes=""
        feats={[]}
        onUpdateFeats={handleUpdateFeats}
      />
    );

    fireEvent.click(within(screen.getByTestId('feats-subdivision')).getByRole('button', { name: /^\+ Add$/i }));
    const nameInput = screen.getByLabelText('Feat Name');
    fireEvent.focus(nameInput);
    fireEvent.change(nameInput, { target: { value: 'Fey' } });

    const option = await screen.findByText('Fey Touched');
    fireEvent.mouseDown(option);

    // Defaults to first allowed ability (+1 INT)
    const statSelect = screen.getByLabelText('ASI');
    expect(statSelect).toHaveValue('int:1');

    // Switch to +1 WIS
    fireEvent.change(statSelect, { target: { value: 'wis:1' } });
    fireEvent.click(screen.getByRole('button', { name: /^Save Feat$/i }));

    expect(handleUpdateFeats).toHaveBeenCalledWith([
      expect.objectContaining({
        name: 'Fey Touched',
        statModifiers: { wis: 1 },
      }),
    ]);

    // Render saved feat with statModifiers and verify +1 WIS chip badge appears on card and viewer
    const savedFeat = handleUpdateFeats.mock.calls[0][0][0];
    rerender(
      <ResourcesCard
        trackedResources={[]}
        featuresNotes=""
        feats={[savedFeat]}
        onUpdateFeats={handleUpdateFeats}
      />
    );

    const featChip = screen.getByTestId(`feat-chip-${savedFeat.id}`);
    expect(featChip).toHaveTextContent('+1 WIS');
    expect(screen.getByTestId('feat-stat-badge')).toHaveTextContent('+1 WIS');

    // Open viewer and check badge there too
    fireEvent.click(featChip);
    const viewerCard = screen.getByTestId('feat-viewer-card');
    expect(viewerCard).toHaveTextContent('+1 WIS');
  });

  it('does not autofill, submit form, or exit editing state when pressing Enter in Feat Name', async () => {
    resetFeatsCatalogueCache();
    const handleUpdateFeats = vi.fn();
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          name: 'Lucky',
          source: 'XPHB',
          typeLine: 'General Feat',
          description: 'You have luck points.',
        },
      ],
    });

    render(
      <ResourcesCard
        trackedResources={[]}
        featuresNotes=""
        feats={[]}
        onUpdateFeats={handleUpdateFeats}
      />
    );

    fireEvent.click(within(screen.getByTestId('feats-subdivision')).getByRole('button', { name: /^\+ Add$/i }));
    const form = screen.getByTestId('feat-add-form');
    expect(form).toBeInTheDocument();

    const nameInput = screen.getByLabelText('Feat Name');
    fireEvent.focus(nameInput);
    fireEvent.change(nameInput, { target: { value: 'Lucky' } });

    // Press Enter in input
    fireEvent.keyDown(nameInput, { key: 'Enter' });

    // Form remains open, no submission, no autofill of description
    expect(handleUpdateFeats).not.toHaveBeenCalled();
    expect(screen.getByTestId('feat-add-form')).toBeInTheDocument();
    expect(nameInput.value).toBe('Lucky');
    expect(screen.getByLabelText('Feat Description').value).toBe('');
  });

  it('also deletes linked tracked resource when deleting a linked feat, displays subtle linked icons on both cards, and requires two clicks on tracked resource delete button in editing mode', () => {
    const handleUpdateFeats = vi.fn();
    const handleUpdateResources = vi.fn();
    render(
      <ResourcesCard
        trackedResources={[
          { id: 'res_lucky', linkedFeatId: 'feat_lucky', name: 'Lucky', current: 3, max: 3, resetOn: 'LR' },
          { id: 'res_arcane', name: 'Arcane Recovery', current: 1, max: 1, resetOn: 'SR' },
        ]}
        featuresNotes=""
        feats={[
          { id: 'feat_lucky', name: 'Lucky', note: 'You have 3 luck points.' },
          { id: 'feat_alert', name: 'Alert', note: '+5 initiative.' },
        ]}
        isEditing={true}
        onUpdateResources={handleUpdateResources}
        onUpdateFeats={handleUpdateFeats}
      />
    );

    // Subtle linked icon appears on both the linked Tracked Resource card and the linked Feat chip (1 each)
    expect(screen.getAllByTestId('resource-linked-icon')).toHaveLength(1);
    expect(screen.getAllByTestId('feat-linked-icon')).toHaveLength(1);

    // Tracked Resource delete button in editing mode uses Trash2 and two-click confirm
    const resDelBtn = screen.getByLabelText('Delete Arcane Recovery');
    fireEvent.click(resDelBtn);
    expect(handleUpdateResources).not.toHaveBeenCalled();
    expect(resDelBtn).toHaveAttribute('aria-label', 'Click again to delete Arcane Recovery');
    fireEvent.click(resDelBtn);
    expect(handleUpdateResources).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'res_lucky' }),
    ]);

    // Deleting the linked feat deletes both the feat and the linked tracked resource
    const featChip = screen.getByTestId('feat-chip-feat_lucky');
    const delBtn = featChip.querySelector('button[aria-label="Delete Lucky"]');
    fireEvent.click(delBtn);
    fireEvent.click(delBtn);

    expect(handleUpdateFeats).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'feat_alert' }),
    ]);
    expect(handleUpdateResources).toHaveBeenLastCalledWith([
      expect.objectContaining({ id: 'res_arcane' }),
    ]);
  });

  it('renders freeform notes with 2 rows initially and auto-adjusts height style when content changes', () => {
    const { rerender } = render(<ResourcesCard featuresNotes="" />);
    const textarea = screen.getByLabelText(/Feature Notes/i);
    expect(textarea).toHaveAttribute('rows', '2');
    expect(textarea.className).toContain('min-h-[59px]');
    expect(textarea.className).toContain('max-h-[215px]');
    expect(textarea.style.height).toBe('auto');

    Object.defineProperty(textarea, 'scrollHeight', { value: 150, configurable: true });
    rerender(<ResourcesCard featuresNotes={'Line 1\nLine 2\nLine 3\nLine 4\nLine 5'} />);
    expect(textarea.style.height).toBe('150px');
  });

  it('renders resource counter stepper with Level 3 bg-dnd-panel/70', () => {
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        onUpdateResources={() => {}}
      />
    );
    const counterPill = screen.getByText((_, el) => el?.textContent?.replace(/\s+/g, ' ').trim() === '2 / 3').closest('div');
    expect(counterPill.className).toContain('bg-dnd-panel/70');
  });

  it('opens resource detail viewer on clicking a resource chip and shows description', () => {
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        onUpdateResources={() => {}}
      />
    );

    // Initial state: viewer not open
    expect(screen.queryByTestId('resource-viewer-card')).not.toBeInTheDocument();

    // Click resource chip
    const chip = screen.getByText('Lucky').closest('[data-testid="tracked-resource-item"]');
    fireEvent.click(chip);

    // Detail viewer should open
    expect(screen.getByTestId('resource-viewer-card')).toBeInTheDocument();
    expect(screen.getByTestId('resource-viewer-wrapper')).toHaveClass('animate-accordion-down');
    expect(screen.getByText('Eldritch Adept')).toBeInTheDocument();
    expect(screen.getByText(/Recovers @ Long Rest/i)).toBeInTheDocument();

    // Close button works
    const closeBtn = screen.getByLabelText('Close Lucky details');
    fireEvent.click(closeBtn);
    expect(screen.queryByTestId('resource-viewer-card')).not.toBeInTheDocument();
  });

  it('toggles detail viewer closed when clicking the same resource chip again', () => {
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        onUpdateResources={() => {}}
      />
    );

    const chip = screen.getByText('Lucky').closest('[data-testid="tracked-resource-item"]');
    fireEvent.click(chip);
    const viewerCard = screen.getByTestId('resource-viewer-card');
    expect(viewerCard).toBeInTheDocument();
    // Airplane helix icon renders inside viewer header
    const icon = viewerCard.querySelector('svg');
    expect(icon).toBeInTheDocument();

    fireEvent.click(chip);
    expect(screen.queryByTestId('resource-viewer-card')).not.toBeInTheDocument();
  });

  it('allows editing a resource inside detail viewer and saves changes', () => {
    const handleUpdate = vi.fn();
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        onUpdateResources={handleUpdate}
      />
    );

    const chip = screen.getByText('Lucky').closest('[data-testid="tracked-resource-item"]');
    fireEvent.click(chip);

    const editBtn = screen.getByLabelText('Edit Lucky');
    fireEvent.click(editBtn);

    const nameInput = screen.getByLabelText('Edit Feature Name');
    const descInput = screen.getByLabelText('Edit Feature Description');
    fireEvent.change(nameInput, { target: { value: 'Lucky (Feat)' } });
    fireEvent.change(descInput, { target: { value: 'Roll an extra d20 when attacking or saving.' } });

    const saveBtn = screen.getByRole('button', { name: /save changes/i });
    fireEvent.click(saveBtn);

    expect(handleUpdate).toHaveBeenCalledWith([
      expect.objectContaining({
        id: 'res_1',
        name: 'Lucky (Feat)',
        note: 'Roll an extra d20 when attacking or saving.',
      }),
    ]);
  });

  it('deletes a resource directly from the detail viewer using two-click confirmation', () => {
    const handleUpdate = vi.fn();
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        onUpdateResources={handleUpdate}
      />
    );

    const chip = screen.getByText('Lucky').closest('[data-testid="tracked-resource-item"]');
    fireEvent.click(chip);

    const deleteBtn = screen.getByRole('button', { name: 'Delete Lucky' });
    expect(deleteBtn).toHaveAttribute('aria-label', 'Delete Lucky');

    // First click arms the button
    fireEvent.click(deleteBtn);
    expect(deleteBtn).toHaveAttribute('aria-label', 'Click again to delete Lucky');
    expect(handleUpdate).not.toHaveBeenCalled();

    // Second click deletes the resource
    fireEvent.click(deleteBtn);
    expect(handleUpdate).toHaveBeenCalledWith([]);
  });

  it('deletes a resource from inside the edit form using two-click confirmation', () => {
    const handleUpdate = vi.fn();
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        onUpdateResources={handleUpdate}
      />
    );

    const chip = screen.getByText('Lucky').closest('[data-testid="tracked-resource-item"]');
    fireEvent.click(chip);

    const editBtn = screen.getByLabelText('Edit Lucky');
    fireEvent.click(editBtn);

    const deleteBtn = screen.getByRole('button', { name: 'Delete Lucky' });
    expect(deleteBtn).toHaveAttribute('aria-label', 'Delete Lucky');

    // First click arms the button
    fireEvent.click(deleteBtn);
    expect(deleteBtn).toHaveAttribute('aria-label', 'Click again to delete Lucky');
    expect(handleUpdate).not.toHaveBeenCalled();

    // Second click deletes the resource
    fireEvent.click(deleteBtn);
    expect(handleUpdate).toHaveBeenCalledWith([]);
  });

  it('includes description/notes textarea in Add Resource form', () => {
    const handleUpdate = vi.fn();
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        isEditing={true}
        onUpdateResources={handleUpdate}
      />
    );

    const openAddBtn = within(screen.getByTestId('tracked-resources-subdivision')).getByRole('button', { name: /^\+ Add$/i });
    fireEvent.click(openAddBtn);

    const nameInput = screen.getByLabelText('Feature Name');
    const noteInput = screen.getByLabelText('Feature Description');
    fireEvent.change(nameInput, { target: { value: 'Bardic Inspiration' } });
    fireEvent.change(noteInput, { target: { value: 'Add 1d6 to a roll within 10 minutes.' } });

    const saveBtn = screen.getByRole('button', { name: /save feature/i });
    fireEvent.click(saveBtn);

    expect(handleUpdate).toHaveBeenCalledWith([
      ...mockResources,
      expect.objectContaining({
        name: 'Bardic Inspiration',
        note: 'Add 1d6 to a roll within 10 minutes.',
      }),
    ]);
  });

  it('sizes the description textarea in the edit form to its measured text', () => {
    const original = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'scrollHeight');
    let contentHeight = 31;
    Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', { configurable: true, get: () => contentHeight });
    try {
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        onUpdateResources={() => {}}
      />
    );

    const chip = screen.getByText('Lucky').closest('[data-testid="tracked-resource-item"]');
    fireEvent.click(chip);

    const editBtn = screen.getByLabelText('Edit Lucky');
    fireEvent.click(editBtn);

    const descInput = screen.getByLabelText('Edit Feature Description');
    // A short note: the four-line minimum (4 * 19.5 + 12 = 90px)
    expect(descInput.style.height).toBe('90px');
    expect(descInput.style.minHeight).toBe('90px');
    expect(descInput.className).toContain('leading-relaxed');

    // More text: exactly as tall as the browser says the text is, with no bucket rounding
    contentHeight = 129;
    fireEvent.change(descInput, { target: { value: '1\n2\n3\n4\n5\n6' } });
    expect(descInput.style.height).toBe('129px');

    contentHeight = 207;
    fireEvent.change(descInput, { target: { value: '1\n2\n3\n4\n5\n6\n7\n8\n9\n10' } });
    expect(descInput.style.height).toBe('207px');
    } finally {
      if (original) Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', original);
      else delete HTMLTextAreaElement.prototype.scrollHeight;
    }
  });

  it('sizes the description textarea in the add form to its measured text', () => {
    const original = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'scrollHeight');
    let contentHeight = 31;
    Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', { configurable: true, get: () => contentHeight });
    try {
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        isEditing={true}
        onUpdateResources={() => {}}
      />
    );

    const openAddBtn = within(screen.getByTestId('tracked-resources-subdivision')).getByRole('button', { name: /^\+ Add$/i });
    fireEvent.click(openAddBtn);

    const noteInput = screen.getByLabelText('Feature Description');
    expect(noteInput.style.height).toBe('90px');

    contentHeight = 129;
    fireEvent.change(noteInput, { target: { value: '1\n2\n3\n4\n5\n6' } });
    expect(noteInput.style.height).toBe('129px');
    } finally {
      if (original) Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', original);
      else delete HTMLTextAreaElement.prototype.scrollHeight;
    }
  });

  it('allows picking a color tag when adding a tracked resource', () => {
    const handleUpdate = vi.fn();
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        isEditing={true}
        onUpdateResources={handleUpdate}
      />
    );

    const openAddBtn = within(screen.getByTestId('tracked-resources-subdivision')).getByRole('button', { name: /^\+ Add$/i });
    fireEvent.click(openAddBtn);

    // Open color dropdown and pick amber
    const colorDropdownBtn = screen.getByRole('button', { name: /select color tag/i });
    fireEvent.click(colorDropdownBtn);

    const amberSwatch = screen.getByRole('button', { name: 'Select amber' });
    fireEvent.click(amberSwatch);

    const nameInput = screen.getByLabelText('Feature Name');
    fireEvent.change(nameInput, { target: { value: 'Amber Amulet' } });

    const saveBtn = screen.getByRole('button', { name: /save feature/i });
    fireEvent.click(saveBtn);

    expect(handleUpdate).toHaveBeenCalledWith([
      ...mockResources,
      expect.objectContaining({
        name: 'Amber Amulet',
        color: 'amber',
      }),
    ]);
  });

  it('allows editing a resource color tag and displays color in viewer and chip gradient', () => {
    const handleUpdate = vi.fn();
    const coloredResource = [
      { id: 'res_col', name: 'Sorcery Points', current: 5, max: 5, resetOn: 'LR', color: 'purple', note: 'Metamagic fuel' },
    ];
    render(
      <ResourcesCard
        trackedResources={coloredResource}
        featuresNotes=""
        onUpdateResources={handleUpdate}
      />
    );

    // Chip has right gradient with purple glow
    const chip = screen.getByTestId('tracked-resource-item');
    const gradient = chip.querySelector('[data-testid="resource-right-gradient"]');
    expect(gradient.style.background).toContain('rgba(168, 85, 247');

    // Click chip to view details
    fireEvent.click(chip);
    const viewerCard = screen.getByTestId('resource-viewer-card');
    // Two cards in the standard tone, like the item viewer; the colour glows on the top one only
    const top = within(viewerCard).getByTestId('resource-viewer-top');
    const body = within(viewerCard).getByTestId('resource-viewer-body');
    for (const part of [top, body]) {
      expect(part).toHaveClass('bg-dnd-card', 'rounded-lg');
      expect(part.className).not.toMatch(/\bborder\b|\bring-/);
    }
    expect(top.style.backgroundImage).toContain('rgba(168, 85, 247');
    expect(body.style.backgroundImage).toBe('');
    expect(top.nextElementSibling).toBe(body);
    // The description sits in the second card, with no divider line
    const notes = within(body).getByTestId('resource-viewer-notes');
    expect(notes).not.toHaveClass('border-t');
    expect(viewerCard.className).not.toContain('bg-purple-950/40');
    expect(viewerCard.className).toContain('text-purple-300');

    // Click edit and change color to emerald
    const editBtn = screen.getByLabelText('Edit Sorcery Points');
    fireEvent.click(editBtn);

    const colorDropdownBtn = screen.getByRole('button', { name: /select color tag/i });
    fireEvent.click(colorDropdownBtn);

    const emeraldSwatch = screen.getByRole('button', { name: 'Select emerald' });
    fireEvent.click(emeraldSwatch);

    const saveBtn = screen.getByRole('button', { name: /save changes/i });
    fireEvent.click(saveBtn);

    expect(handleUpdate).toHaveBeenCalledWith([
      expect.objectContaining({
        id: 'res_col',
        color: 'emerald',
      }),
    ]);
  });

  it('supports no-color option and defaults chips without color to none gradient', () => {
    const handleUpdate = vi.fn();
    const noColorResource = [
      { id: 'res_none', name: 'Standard Ability', current: 1, max: 1, resetOn: 'LR', color: 'none' },
    ];
    render(
      <ResourcesCard
        trackedResources={noColorResource}
        featuresNotes=""
        onUpdateResources={handleUpdate}
      />
    );

    // Chip has background: none
    const chip = screen.getByTestId('tracked-resource-item');
    const gradient = chip.querySelector('[data-testid="resource-right-gradient"]');
    expect(gradient.style.background).toBe('none');

    // Click chip to view details
    fireEvent.click(chip);
    const viewerCard = screen.getByTestId('resource-viewer-card');
    expect(within(viewerCard).getByTestId('resource-viewer-top')).toHaveClass('bg-dnd-card');
    expect(within(viewerCard).getByTestId('resource-viewer-top').style.backgroundImage).not.toContain('gradient');
    expect(viewerCard.className).toContain('text-slate-200');
  });

  it('renders dropdown with right-0 alignment and displays all swatches including none and blue (sky)', () => {
    render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        isEditing={true}
      />
    );

    const openAddBtn = within(screen.getByTestId('tracked-resources-subdivision')).getByRole('button', { name: /^\+ Add$/i });
    fireEvent.click(openAddBtn);

    const colorDropdownBtn = screen.getByRole('button', { name: /select color tag/i });
    fireEvent.click(colorDropdownBtn);

    // Verify all swatches exist in dropdown
    expect(screen.getByRole('button', { name: 'Select none' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Select slate' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Select emerald' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Select sky' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Select purple' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Select amber' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Select rose' })).toBeInTheDocument();

    // The menu floats above the panel, right-aligned to the color button
    const menu = screen.getByRole('button', { name: 'Select none' }).parentElement;
    expect(menu).toHaveAttribute('data-floating-layer');
    expect(menu.style.position).toBe('fixed');
    expect(menu.style.right).not.toBe('');
    expect(menu).toHaveClass('shadow-2xl', 'bg-dnd-card');
  });

  it('displays "Drag items to reorder" hint only when isEditing is true with resources', () => {
    const { rerender } = render(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        isEditing={false}
      />
    );

    expect(screen.queryByText(/Drag items to reorder/i)).not.toBeInTheDocument();

    rerender(
      <ResourcesCard
        trackedResources={mockResources}
        featuresNotes=""
        isEditing={true}
      />
    );

    expect(screen.getByText(/Drag items to reorder/i)).toBeInTheDocument();

    rerender(
      <ResourcesCard
        trackedResources={[]}
        featuresNotes=""
        isEditing={true}
      />
    );

    expect(screen.queryByText(/Drag items to reorder/i)).not.toBeInTheDocument();
  });

  it('unifies tracked resources and feats in single top viewer: clicking active feat chip opens unified viewer with resource counters and feat details', () => {
    const handleUpdateResources = vi.fn();
    const handleUpdateFeats = vi.fn();
    const luckyResource = { id: 'res_lucky', name: 'Lucky', current: 2, max: 3, resetOn: 'LR', linkedFeatId: 'feat_lucky' };
    const luckyFeat = { id: 'feat_lucky', name: 'Lucky', note: 'Luck points for rerolls.' };
    const alertFeat = { id: 'feat_alert', name: 'Alert', note: '+5 bonus to initiative.' };

    render(
      <ResourcesCard
        trackedResources={[luckyResource]}
        featuresNotes=""
        feats={[luckyFeat, alertFeat]}
        onUpdateResources={handleUpdateResources}
        onUpdateFeats={handleUpdateFeats}
      />
    );

    // 1. Click active feat chip (Lucky)
    fireEvent.click(screen.getByTestId('feat-chip-feat_lucky'));

    // Should open the top viewer showing both Lucky counters (2 / 3) and description
    const viewerCard = screen.getByTestId('resource-viewer-card');
    expect(viewerCard).toBeInTheDocument();
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
    expect(screen.getByText('Luck points for rerolls.')).toBeInTheDocument();

    // 2. Click the Lucky tracked resource card -> toggles off or stays open (clicking same item toggles)
    fireEvent.click(screen.getByTestId('tracked-resource-item'));
    expect(screen.queryByTestId('resource-viewer-card')).not.toBeInTheDocument();

    // 3. Click the Lucky tracked resource card again -> opens viewer
    fireEvent.click(screen.getByTestId('tracked-resource-item'));
    expect(screen.getByTestId('resource-viewer-card')).toBeInTheDocument();

    // 4. Click passive feat chip (Alert) -> switches viewer to Alert
    fireEvent.click(screen.getByTestId('feat-chip-feat_alert'));
    expect(screen.getByText('+5 bonus to initiative.')).toBeInTheDocument();
    // Alert is passive, so no 2 / 3 counter
    expect(screen.queryByText('2 / 3')).not.toBeInTheDocument();

    // Verify there is only one viewer wrapper in the DOM
    expect(screen.getAllByTestId('resource-viewer-wrapper')).toHaveLength(1);
  });

  it('renders Feats section before Freeform Notes and displays feats in flex-wrap tag chips container', () => {
    const { container } = render(
      <ResourcesCard
        trackedResources={[{ id: 'res_1', name: 'Ki', current: 2, max: 4 }]}
        featuresNotes="Some freeform character notes"
        feats={[
          { id: 'feat_alert', name: 'Alert' },
          { id: 'feat_mobile', name: 'Mobile' },
        ]}
      />
    );

    const featsHeading = screen.getByText(/^Feats/i);
    const notesTextarea = screen.getByLabelText(/Feature Notes/i);

    // Feats must appear BEFORE Freeform Notes in DOM tree
    expect(featsHeading.compareDocumentPosition(notesTextarea) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    // Feats container must use flex-wrap layout
    const chipsContainer = screen.getByTestId('feats-chips-container');
    expect(chipsContainer).toBeInTheDocument();
    expect(chipsContainer.className).toContain('flex');
    expect(chipsContainer.className).toContain('flex-wrap');
    expect(chipsContainer.className).not.toContain('grid');
  });

  it('structures Character Features into Top Viewer -> Feats -> Tracked Resources -> Notes order with subdivision headers', () => {
    const luckyResource = { id: 'res_lucky', name: 'Lucky', current: 3, max: 3, resetOn: 'LR', linkedFeatId: 'feat_lucky' };
    const alertFeat = { id: 'feat_alert', name: 'Alert', note: '+5 initiative' };

    render(
      <ResourcesCard
        trackedResources={[luckyResource]}
        featuresNotes="Some freeform notes"
        feats={[alertFeat]}
      />
    );

    // Open top viewer by clicking feat chip
    fireEvent.click(screen.getByTestId('feat-chip-feat_alert'));
    const topViewer = screen.getByTestId('resource-viewer-wrapper');
    const featsSection = screen.getByTestId('feats-subdivision');
    const resourcesSection = screen.getByTestId('tracked-resources-subdivision');
    const notesSection = screen.getByTestId('notes-subdivision');

    // 1. All subdivisions present
    expect(topViewer).toBeInTheDocument();
    expect(featsSection).toBeInTheDocument();
    expect(resourcesSection).toBeInTheDocument();
    expect(notesSection).toBeInTheDocument();

    // 2. Strict DOM ordering: Viewer -> Feats -> Tracked Resources -> Notes
    expect(topViewer.compareDocumentPosition(featsSection) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(featsSection.compareDocumentPosition(resourcesSection) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(resourcesSection.compareDocumentPosition(notesSection) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    // 3. Clear subdivision headers
    expect(within(featsSection).getByText(/^Feats/i)).toBeInTheDocument();
    expect(within(resourcesSection).getByText(/^Features:/i)).toBeInTheDocument();
    expect(within(notesSection).getByText(/^Feature Notes/i)).toBeInTheDocument();
  });

  it('styles feat chips like Conditions/Defenses and renders subtle separator lines between subdivisions', () => {
    const { rerender } = render(
      <ResourcesCard
        trackedResources={[{ id: 'res_1', name: 'Ki', current: 2, max: 4 }]}
        featuresNotes="Some notes"
        feats={[{ id: 'feat_alert', name: 'Alert' }]}
      />
    );

    const featChip = screen.getByTestId('feat-chip-feat_alert');
    // Compact tag chip styling matching Conditions and Resistance & Immunities
    expect(featChip.className).toContain('rounded-lg');
    expect(featChip.className).toContain('text-[11px]');
    expect(featChip.className).toContain('px-2');
    expect(featChip.className).toContain('py-0.5');

    // Feats subheader matches Conditions / Resistance & Immunities appearance and icon color
    const featsLabel = screen.getByText('Feats:').closest('span');
    expect(featsLabel.className).not.toContain('font-semibold');
    expect(featsLabel.className).not.toContain('text-slate-300');
    const featsIcon = featsLabel.querySelector('svg');
    expect(featsIcon.getAttribute('class')).toContain('text-amber-400');

    // Subdivision lines matching Conditions / Resistance & Immunities
    const trackedResourcesSection = screen.getByTestId('tracked-resources-subdivision');
    const notesSection = screen.getByTestId('notes-subdivision');
    expect(trackedResourcesSection.className).toContain('border-t');
    expect(trackedResourcesSection.className).toContain('border-white/5');
    expect(trackedResourcesSection.className).toContain('pt-1.5');
    expect(notesSection.className).toContain('border-t');
    expect(notesSection.className).toContain('border-white/5');
    expect(notesSection.className).toContain('pt-1.5');

    // Empty state matches Resistance & Immunities
    rerender(
      <ResourcesCard
        trackedResources={[]}
        featuresNotes=""
        feats={[]}
      />
    );
    expect(screen.getByText('None recorded')).toBeInTheDocument();
  });

  it('applies subtle glow ring tokens ring-white/30 on selected feat chips and tracked resource cards', () => {
    const luckyResource = { id: 'res_lucky', name: 'Lucky', current: 3, max: 3, resetOn: 'LR', linkedFeatId: 'feat_lucky' };
    const luckyFeat = { id: 'feat_lucky', name: 'Lucky', note: 'Luck points' };

    render(
      <ResourcesCard
        trackedResources={[luckyResource]}
        featuresNotes=""
        feats={[luckyFeat]}
      />
    );

    const featChip = screen.getByTestId('feat-chip-feat_lucky');
    const resCard = screen.getByTestId('tracked-resource-item');

    // Initially not selected
    expect(featChip.className).not.toContain('ring-white/30');
    expect(resCard.className).not.toContain('ring-white/30');

    // Click feat chip -> active selected state with subtle glow ring on both linked feat chip and resource card
    fireEvent.click(featChip);
    expect(featChip.className).toContain('ring-1 ring-white/30');
    expect(featChip.className).toContain('shadow-[0_0_14px_rgba(255,255,255,0.09)]');
    expect(featChip.className).not.toContain('ring-dnd-gold');

    expect(resCard.className).toContain('ring-1 ring-white/30');
    expect(resCard.className).toContain('shadow-[0_0_14px_rgba(255,255,255,0.09)]');
    expect(resCard.className).not.toContain('ring-dnd-gold');

    // Click tracked resource card -> toggles off
    fireEvent.click(resCard);
    expect(resCard.className).not.toContain('ring-white/30');

    // Click tracked resource card again -> re-opens with subtle glow ring
    fireEvent.click(resCard);
    expect(resCard.className).toContain('ring-1 ring-white/30');
    expect(resCard.className).toContain('shadow-[0_0_14px_rgba(255,255,255,0.09)]');
    expect(resCard.className).not.toContain('ring-dnd-gold');

    // Detail viewer pane rendered without perimeter outline
    const viewerCard = screen.getByTestId('resource-viewer-card');
    expect(viewerCard.className).not.toContain('ring-1 ring-white/10');
    expect(viewerCard.className).not.toContain('border');
  });

  it('allows creating an untracked passive feature by default and toggling Track Uses to create a tracked feature', () => {
    const handleUpdate = vi.fn();
    const { rerender } = render(
      <ResourcesCard
        trackedResources={[]}
        featuresNotes=""
        onUpdateResources={handleUpdate}
      />
    );

    expect(screen.getByText('No features recorded.')).toBeInTheDocument();

    const openAddBtn = within(screen.getByTestId('tracked-resources-subdivision')).getByRole('button', { name: /^\+ Add$/i });
    fireEvent.click(openAddBtn);

    const trackToggle = screen.getByRole('checkbox', { name: /track uses/i });
    expect(trackToggle).not.toBeChecked();
    expect(screen.queryByLabelText('Max Uses')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Feature Name'), { target: { value: 'Sneak Attack' } });
    fireEvent.change(screen.getByLabelText('Feature Description'), { target: { value: 'Extra 1d6 damage once per turn.' } });
    fireEvent.click(screen.getByRole('button', { name: /^save feature$/i }));

    expect(handleUpdate).toHaveBeenCalledWith([
      expect.objectContaining({
        name: 'Sneak Attack',
        tracked: false,
        note: 'Extra 1d6 damage once per turn.',
      }),
    ]);

    const savedPassive = handleUpdate.mock.calls[0][0][0];
    rerender(
      <ResourcesCard
        trackedResources={[savedPassive]}
        featuresNotes=""
        onUpdateResources={handleUpdate}
      />
    );

    expect(screen.queryByLabelText('Increment Sneak Attack')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Decrement Sneak Attack')).not.toBeInTheDocument();

    // Re-open + Add and toggle Track Uses on
    fireEvent.click(within(screen.getByTestId('tracked-resources-subdivision')).getByRole('button', { name: /^\+ Add$/i }));
    const trackToggle2 = screen.getByRole('checkbox', { name: /track uses/i });
    fireEvent.click(trackToggle2);
    expect(trackToggle2).toBeChecked();

    fireEvent.change(screen.getByLabelText('Feature Name'), { target: { value: 'Second Wind' } });
    fireEvent.change(screen.getByLabelText('Max Uses'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Reset Timing'), { target: { value: 'SR' } });
    fireEvent.click(screen.getByRole('button', { name: /^save feature$/i }));

    expect(handleUpdate).toHaveBeenLastCalledWith([
      savedPassive,
      expect.objectContaining({
        name: 'Second Wind',
        tracked: true,
        max: 2,
        current: 2,
        resetOn: 'SR',
      }),
    ]);
  });

  it('renders untracked feature without stepper, opens detail viewer without rest badge, and allows toggling tracking in edit mode', () => {
    const handleUpdate = vi.fn();
    const features = [
      { id: 'f_passive', name: 'Evasion', tracked: false, note: 'Take no damage on a successful DEX save.' },
      { id: 'f_tracked', name: 'Action Surge', current: 1, max: 1, resetOn: 'SR', note: 'Take one additional action.' },
    ];
    render(
      <ResourcesCard
        trackedResources={features}
        featuresNotes=""
        onUpdateResources={handleUpdate}
      />
    );

    const evasion = screen.getByText('Evasion').closest('[data-testid="tracked-resource-item"]');
    expect(within(evasion).getByText('Passive')).toBeInTheDocument();
    expect(screen.queryByLabelText('Increment Evasion')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Decrement Evasion')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Increment Action Surge')).toBeInTheDocument();

    // Click untracked feature -> opens detail viewer without rest badge or 0 / 0
    fireEvent.click(evasion);
    const viewer = screen.getByTestId('resource-viewer-card');
    expect(within(viewer).getByText('Take no damage on a successful DEX save.')).toBeInTheDocument();
    expect(within(viewer).queryByText(/Recovers @/i)).not.toBeInTheDocument();
    expect(within(viewer).queryByText('0 / 0')).not.toBeInTheDocument();

    // Edit and toggle Track Uses on
    fireEvent.click(screen.getByLabelText('Edit Evasion'));
    const trackToggle = screen.getByRole('checkbox', { name: /track uses/i });
    expect(trackToggle).not.toBeChecked();
    fireEvent.click(trackToggle);
    expect(trackToggle).toBeChecked();

    fireEvent.change(screen.getByLabelText('Edit Max Uses'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Edit Reset Timing'), { target: { value: 'SR' } });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    expect(handleUpdate).toHaveBeenCalledWith([
      expect.objectContaining({
        id: 'f_passive',
        name: 'Evasion',
        tracked: true,
        max: 2,
        current: 2,
        resetOn: 'SR',
      }),
      features[1],
    ]);
  });

  it('Reset button only resets tracked features and hides when only untracked features exist', () => {
    const handleUpdate = vi.fn();
    const mixed = [
      { id: 'f_tracked', name: 'Ki', tracked: true, current: 0, max: 3, resetOn: 'SR' },
      { id: 'f_untracked', name: 'Darkvision', tracked: false, note: '60 ft' },
    ];
    const { rerender } = render(
      <ResourcesCard
        trackedResources={mixed}
        featuresNotes=""
        onUpdateResources={handleUpdate}
      />
    );

    const resetBtn = screen.getByRole('button', { name: /reset all resources/i });
    fireEvent.click(resetBtn);

    expect(handleUpdate).toHaveBeenCalledWith([
      { id: 'f_tracked', name: 'Ki', tracked: true, current: 3, max: 3, resetOn: 'SR' },
      { id: 'f_untracked', name: 'Darkvision', tracked: false, note: '60 ft' },
    ]);

    rerender(
      <ResourcesCard
        trackedResources={[{ id: 'f_untracked', name: 'Darkvision', tracked: false, note: '60 ft' }]}
        featuresNotes=""
        onUpdateResources={handleUpdate}
      />
    );
    expect(screen.queryByRole('button', { name: /reset all resources/i })).not.toBeInTheDocument();
  });

  it('does not render a Weapon Masteries subsection (mastery lives in the Weapons panel)', () => {
    render(<ResourcesCard trackedResources={[]} featuresNotes="" feats={[]} />);
    expect(screen.queryByText(/Weapon Masteries/i)).not.toBeInTheDocument();
    expect(screen.queryByTestId('weapon-masteries-subdivision')).not.toBeInTheDocument();
  });

  it('keeps feat tracking OFF when linked resource is tracked: false and sets tracked: true when re-enabled', () => {
    const handleUpdateFeats = vi.fn();
    const handleUpdateResources = vi.fn();
    const feat = { id: 'feat_lucky', name: 'Lucky', note: 'Luck points.' };
    const untrackedLinked = {
      id: 'res_lucky',
      linkedFeatId: 'feat_lucky',
      name: 'Lucky',
      tracked: false,
      note: 'Luck points.',
      color: 'none',
    };

    render(
      <ResourcesCard
        trackedResources={[untrackedLinked]}
        featuresNotes=""
        feats={[feat]}
        isEditing={false}
        onUpdateFeats={handleUpdateFeats}
        onUpdateResources={handleUpdateResources}
      />
    );

    // Clicking the feat chip opens feat viewer (since linked resource is untracked), then Edit opens FeatForm
    fireEvent.click(screen.getByTestId('feat-chip-feat_lucky'));
    expect(screen.getByTestId('feat-viewer-card')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Edit Lucky'));

    const trackCheckbox = screen.getByLabelText('Add Linked Feature');
    expect(trackCheckbox).not.toBeChecked();

    // Re-enable tracking and save
    fireEvent.click(trackCheckbox);
    fireEvent.change(screen.getByLabelText('Tracked Resource Max'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: /^Update Feat$/i }));

    expect(handleUpdateResources).toHaveBeenCalledWith([
      expect.objectContaining({
        id: 'res_lucky',
        linkedFeatId: 'feat_lucky',
        tracked: true,
        max: 3,
        current: 3,
      }),
    ]);
  });

  it('strips max, current, and resetOn when untoggling Track Uses in resource edit mode and preserves extra metadata', () => {
    function StatefulHarness({ onUpdateSpy }) {
      const [resources, setResources] = React.useState([
        {
          id: 'res_1',
          name: 'Second Wind',
          tracked: true,
          max: 2,
          current: 1,
          resetOn: 'LR',
          note: 'Heal as bonus action.',
          color: 'none',
          customMeta: 'keep-me',
        },
      ]);
      return (
        <ResourcesCard
          trackedResources={resources}
          featuresNotes=""
          onUpdateResources={(next) => {
            onUpdateSpy(next);
            setResources(next);
          }}
        />
      );
    }

    const handleUpdate = vi.fn();
    render(<StatefulHarness onUpdateSpy={handleUpdate} />);

    fireEvent.click(screen.getByLabelText('View Second Wind details'));
    fireEvent.click(screen.getByLabelText('Edit Second Wind'));

    const trackToggle = screen.getByRole('checkbox', { name: /track uses/i });
    expect(trackToggle).toBeChecked();
    fireEvent.click(trackToggle);
    expect(trackToggle).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: /^Save Changes$/i }));

    const saved = handleUpdate.mock.calls[0][0][0];
    expect(saved).toEqual({
      id: 'res_1',
      name: 'Second Wind',
      tracked: false,
      note: 'Heal as bonus action.',
      color: 'none',
      customMeta: 'keep-me',
    });
    expect(saved).not.toHaveProperty('max');
    expect(saved).not.toHaveProperty('current');
    expect(saved).not.toHaveProperty('resetOn');

    expect(within(screen.getByTestId('features-passive')).getByTestId('tracked-resource-item')).toHaveTextContent('Passive');
  });

  describe('feature autofill', () => {
    const CLASSES = [
      {
        name: 'Fighter',
        edition: '2024',
        source: 'XPHB',
        table: { columns: ['Second Wind'], rows: [['2'], ['2'], ['2'], ['3']] },
        features: [
          { name: 'Second Wind', level: 1, description: 'Regain HP.' },
          { name: 'Tactical Mind', level: 2, description: 'Add a d10 to a failed check.' },
        ],
        subclasses: [{ name: 'Champion', features: [{ name: 'Improved Critical', level: 3, description: 'Crit on 19.' }] }],
      },
    ];
    const SPECIES = [{ name: 'Elf', edition: '2024', source: 'XPHB', traits: [{ name: 'Fey Ancestry', description: 'Advantage against Charmed.' }], subraces: [] }];
    const originalFetch = global.fetch;

    beforeEach(() => {
      resetBuilderDataCache();
      resetFeaturesCatalogueCache();
      global.fetch = vi.fn().mockImplementation((url) =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve(String(url).includes('classes') ? CLASSES : String(url).includes('species') ? SPECIES : []),
        })
      );
    });
    afterEach(() => {
      global.fetch = originalFetch;
      resetBuilderDataCache();
      resetFeaturesCatalogueCache();
    });

    const renderAdding = (onUpdateResources = vi.fn()) =>
      render(
        <ResourcesCard
          trackedResources={[]}
          isAdding
          onSetIsAdding={() => {}}
          ruleset="2024"
          classes={[{ className: 'Fighter', level: 4 }]}
          onUpdateResources={onUpdateResources}
          onUpdateNotes={() => {}}
        />
      );

    it('suggests features as you type and fills the form when one is picked', async () => {
      const handleUpdate = vi.fn();
      renderAdding(handleUpdate);
      const nameInput = screen.getByLabelText('Feature Name');
      fireEvent.change(nameInput, { target: { value: 'second' } });

      const option = await screen.findByRole('option', { name: /Second Wind/ });
      expect(option).toHaveTextContent('Fighter 1 · Class Feature');
      // Uses at the character's Fighter level (4)
      expect(option).toHaveTextContent('3 / LR');
      fireEvent.mouseDown(option);

      expect(nameInput).toHaveValue('Second Wind');
      expect(screen.getByLabelText('Feature Description')).toHaveValue('Class Feature\n\nRegain HP.');
      expect(screen.getByRole('checkbox', { name: 'Track Uses' })).toBeChecked();
      expect(screen.getByLabelText('Max Uses')).toHaveValue(3);
      expect(screen.getByLabelText('Reset Timing')).toHaveValue('LR');

      fireEvent.submit(nameInput.closest('form'));
      expect(handleUpdate).toHaveBeenCalledWith([
        expect.objectContaining({ name: 'Second Wind', tracked: true, max: 3, current: 3, resetOn: 'LR', note: 'Class Feature\n\nRegain HP.' }),
      ]);
    });

    it('fills a passive feature without turning on Track Uses', async () => {
      renderAdding();
      fireEvent.change(screen.getByLabelText('Feature Name'), { target: { value: 'fey' } });
      const option = await screen.findByRole('option', { name: /Fey Ancestry/ });
      expect(option).toHaveTextContent('Elf · Species Feature');
      fireEvent.mouseDown(option);
      expect(screen.getByLabelText('Feature Description')).toHaveValue('Species Feature\n\nAdvantage against Charmed.');
      expect(screen.getByRole('checkbox', { name: 'Track Uses' })).not.toBeChecked();
    });

    it('offers feats too, and picking one opens the Add Feat form filled in', async () => {
      resetFeatsCatalogueCache();
      const FEATS = [
        { name: 'Crafter', source: 'XPHB', typeLine: 'Origin Feat', trackedResource: { max: 1, resetOn: 'LR' }, description: 'Origin Feat\n\nYou craft.' },
      ];
      global.fetch = vi.fn().mockImplementation((url) =>
        Promise.resolve({ ok: true, json: () => Promise.resolve(String(url).includes('feats') ? FEATS : []) })
      );
      const handleSetIsAdding = vi.fn();
      render(
        <ResourcesCard
          trackedResources={[]}
          feats={[]}
          isAdding
          onSetIsAdding={handleSetIsAdding}
          ruleset="2024"
          classes={[{ className: 'Fighter', level: 4 }]}
          onUpdateResources={() => {}}
          onUpdateFeats={() => {}}
          onUpdateNotes={() => {}}
        />
      );
      fireEvent.change(screen.getByLabelText('Feature Name'), { target: { value: 'craft' } });
      const option = await screen.findByRole('option', { name: /Crafter/ });
      expect(option).toHaveTextContent('Origin Feat');
      fireEvent.mouseDown(option);

      expect(handleSetIsAdding).toHaveBeenCalledWith(false);
      expect(screen.getByLabelText('Feat Name')).toHaveValue('Crafter');
      expect(screen.getByText('Add New Feat')).toBeInTheDocument();
      resetFeatsCatalogueCache();
    });

    it('lays the form out like the item form: Track Uses is a tick box at the bottom left that does not move when ticked', () => {
      renderAdding();
      const box = screen.getByRole('checkbox', { name: 'Track Uses' });
      const after = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      // Below the description, before Cancel / Save
      expect(after(screen.getByLabelText('Feature Description'), box)).toBe(true);
      expect(after(box, screen.getByRole('button', { name: 'Cancel' }))).toBe(true);
      expect(screen.queryByLabelText('Max Uses')).not.toBeInTheDocument();

      fireEvent.click(box);
      // The uses fields open after the tick box, so it stays where it was
      expect(after(box, screen.getByLabelText('Max Uses'))).toBe(true);
      expect(after(screen.getByLabelText('Max Uses'), screen.getByLabelText('Reset Timing'))).toBe(true);
      expect(after(screen.getByLabelText('Reset Timing'), screen.getByRole('button', { name: 'Cancel' }))).toBe(true);
    });

    it('still lets you type any name of your own', async () => {
      const handleUpdate = vi.fn();
      renderAdding(handleUpdate);
      const nameInput = screen.getByLabelText('Feature Name');
      fireEvent.change(nameInput, { target: { value: 'My Homebrew Trick' } });
      fireEvent.submit(nameInput.closest('form'));
      expect(handleUpdate).toHaveBeenCalledWith([expect.objectContaining({ name: 'My Homebrew Trick', tracked: false, note: '' })]);
    });
  });

  it('fits the feature viewer to its text, with no empty bucket space, and animates size changes', () => {
    const resources = [
      { id: 'f1', name: 'Talons', tracked: false, note: 'Species Feature\n\nYou have talons.' },
      { id: 'f2', name: 'Long One', tracked: false, note: Array.from({ length: 40 }, (_, i) => `Line ${i + 1}`).join('\n') },
    ];
    render(<ResourcesCard trackedResources={resources} onUpdateResources={() => {}} onUpdateNotes={() => {}} />);
    fireEvent.click(screen.getAllByTestId('tracked-resource-item')[0]);

    const card = screen.getByTestId('resource-viewer-card');
    expect(card.style.height).toBe('');
    expect(card.className).not.toMatch(/transition-\[height\]/);
    const notes = within(card).getByTestId('resource-viewer-notes');
    expect(notes.style.height).toBe('');
    // A long description scrolls after 16 lines (312px) instead of growing without limit
    expect(notes).toHaveClass('max-h-[312px]', 'overflow-y-auto');
    expect(within(card).getByTestId('resource-viewer-body').className).not.toMatch(/\bflex-1\b/);

    // The card sits in a box that animates its height between features and between view and edit
    const sizer = card.parentElement;
    expect(sizer).toHaveAttribute('data-testid', 'resource-viewer-size');
    expect(sizer).toHaveClass('p-0.5', 'pb-2');
    expect(sizer.parentElement).toHaveClass('overflow-hidden');

    fireEvent.click(screen.getByLabelText('Edit Talons'));
    expect(screen.getByTestId('resource-viewer-size')).toContainElement(screen.getByLabelText('Edit Feature Name'));
  });
});
