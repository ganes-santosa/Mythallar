import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import CharacterManagerModal from './CharacterManagerModal';
import { CloudSyncContext } from '../../context/CloudSyncContext';

const mockProfiles = [
  { id: 'c1', name: 'Mordenkainen', className: 'Wizard', level: 9, spells: [{ id: 's1' }] },
  { id: 'c2', name: 'Astarion', className: 'Rogue', level: 3, spells: [] },
  { id: 'c3', name: 'Gale of Waterdeep', className: 'Wizard', level: 12, spells: [{ id: 's1' }, { id: 's2' }] },
];

describe('CharacterManagerModal', () => {
  it('renders all characters with names, levels, and classes', () => {
    render(
      <CharacterManagerModal
        isOpen={true}
        onClose={vi.fn()}
        profiles={mockProfiles}
        activeId="c1"
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onDeleteProfile={vi.fn()}
      />
    );

    expect(screen.getByText('Mordenkainen')).toBeInTheDocument();
    expect(screen.getByText('Astarion')).toBeInTheDocument();
    expect(screen.getByText('Gale of Waterdeep')).toBeInTheDocument();
  });

  it('sorts characters by level descending by default', () => {
    render(
      <CharacterManagerModal
        isOpen={true}
        onClose={vi.fn()}
        profiles={mockProfiles}
        activeId="c1"
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onDeleteProfile={vi.fn()}
      />
    );

    const characterHeadings = screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent);
    // Highest level first: Gale (12), Mordenkainen (9), Astarion (3)
    expect(characterHeadings[0]).toBe('Gale of Waterdeep');
    expect(characterHeadings[1]).toBe('Mordenkainen');
    expect(characterHeadings[2]).toBe('Astarion');
  });

  it('allows sorting by name ascending', () => {
    render(
      <CharacterManagerModal
        isOpen={true}
        onClose={vi.fn()}
        profiles={mockProfiles}
        activeId="c1"
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onDeleteProfile={vi.fn()}
      />
    );

    const sortSelect = screen.getByLabelText(/Sort Characters/i);
    fireEvent.change(sortSelect, { target: { value: 'name-asc' } });

    const characterHeadings = screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent);
    // Name asc: Astarion, Gale, Mordenkainen
    expect(characterHeadings[0]).toBe('Astarion');
    expect(characterHeadings[1]).toBe('Gale of Waterdeep');
    expect(characterHeadings[2]).toBe('Mordenkainen');
  });

  it('triggers onSelectProfile and closes when selecting a character', () => {
    const handleSelect = vi.fn();
    const handleClose = vi.fn();

    render(
      <CharacterManagerModal
        isOpen={true}
        onClose={handleClose}
        profiles={mockProfiles}
        activeId="c1"
        onSelectProfile={handleSelect}
        onCreateProfile={vi.fn()}
        onDeleteProfile={vi.fn()}
      />
    );

    const selectAstarionBtn = screen.getByRole('button', { name: /Switch to Astarion/i });
    fireEvent.click(selectAstarionBtn);

    expect(handleSelect).toHaveBeenCalledWith('c2');
    expect(handleClose).toHaveBeenCalled();
  });

  describe('cloud status', () => {
    const renderWithSync = (value) =>
      render(
        <CloudSyncContext.Provider value={value}>
          <CharacterManagerModal
            isOpen={true}
            onClose={vi.fn()}
            profiles={mockProfiles}
            activeId="c1"
            onSelectProfile={vi.fn()}
            onCreateProfile={vi.fn()}
            onDeleteProfile={vi.fn()}
          />
        </CloudSyncContext.Provider>
      );

    it('shows no status badges when signed out', () => {
      renderWithSync({ signedIn: false });
      expect(screen.queryByText('Local Only')).not.toBeInTheDocument();
    });

    it('shows a badge per character and a two-click Sync to Cloud on Local Only ones', () => {
      const onSyncCharacter = vi.fn();
      const statuses = { c1: 'synced', c2: 'local', c3: 'error' };
      renderWithSync({ signedIn: true, getStatus: (c) => statuses[c.id], onSyncCharacter });

      expect(screen.getByText('Synced')).toBeInTheDocument();
      expect(screen.getByText('Local Only')).toBeInTheDocument();
      expect(screen.getByText('Sync Error')).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /Sync .* to Cloud/i })).toHaveLength(1);

      fireEvent.click(screen.getByRole('button', { name: 'Sync Astarion to Cloud' }));
      expect(onSyncCharacter).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Click again to sync Astarion to Cloud' }));
      expect(onSyncCharacter).toHaveBeenCalledWith('c2');
    });
  });

  it('requires confirmation before calling onDeleteProfile', () => {
    const handleDelete = vi.fn();

    render(
      <CharacterManagerModal
        isOpen={true}
        onClose={vi.fn()}
        profiles={mockProfiles}
        activeId="c1"
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onDeleteProfile={handleDelete}
      />
    );

    const deleteBtn = screen.getByRole('button', { name: /Delete Astarion/i });
    fireEvent.click(deleteBtn);

    const armedBtn = screen.getByRole('button', { name: /Click again to delete Astarion/i });
    expect(armedBtn).toHaveClass('text-red-500', 'bg-red-950/70');

    fireEvent.click(armedBtn);
    expect(handleDelete).toHaveBeenCalledWith('c2');
  });

  it('creates character and closes modal on single click', () => {
    const handleCreate = vi.fn();
    const handleClose = vi.fn();
    render(
      <CharacterManagerModal
        isOpen={true}
        onClose={handleClose}
        profiles={mockProfiles}
        activeId="c1"
        onSelectProfile={vi.fn()}
        onCreateProfile={handleCreate}
        onDeleteProfile={vi.fn()}
      />
    );

    const createBtn = screen.getByRole('button', { name: /New Character/i });
    fireEvent.click(createBtn);
    expect(handleCreate).toHaveBeenCalledOnce();
    expect(handleClose).toHaveBeenCalledOnce();
  });

  it('gives New Character the way back to this modal', () => {
    const handleCreate = vi.fn();
    const reopen = vi.fn();
    render(
      <CharacterManagerModal
        isOpen={true}
        onClose={vi.fn()}
        onReopen={reopen}
        profiles={mockProfiles}
        activeId="c1"
        onSelectProfile={vi.fn()}
        onCreateProfile={handleCreate}
        onDeleteProfile={vi.fn()}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /New Character/i }));
    expect(handleCreate).toHaveBeenCalledWith({ onBack: reopen });
  });

  it('allows deleting character when only one profile exists and closes modal', () => {
    const handleDelete = vi.fn();
    const handleClose = vi.fn();
    const singleProfile = [{ id: 'c1', name: 'Lone Adventurer', className: 'Wizard', level: 1 }];

    render(
      <CharacterManagerModal
        isOpen={true}
        onClose={handleClose}
        profiles={singleProfile}
        activeId="c1"
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onDeleteProfile={handleDelete}
      />
    );

    const deleteBtn = screen.getByRole('button', { name: /Delete Lone Adventurer/i });
    expect(deleteBtn).toBeInTheDocument();

    fireEvent.click(deleteBtn);
    const armedBtn = screen.getByRole('button', { name: /Click again to delete Lone Adventurer/i });
    fireEvent.click(armedBtn);

    expect(handleDelete).toHaveBeenCalledWith('c1');
    expect(handleClose).toHaveBeenCalled();
  });

  it('triggers onExport when export button clicked for a character', () => {
    const handleExport = vi.fn();
    render(
      <CharacterManagerModal
        isOpen={true}
        onClose={vi.fn()}
        profiles={mockProfiles}
        activeId="c1"
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onDeleteProfile={vi.fn()}
        onExport={handleExport}
        onImport={vi.fn()}
      />
    );

    const exportBtn = screen.getByRole('button', { name: 'Export Mordenkainen' });
    fireEvent.click(exportBtn);

    expect(handleExport).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'c1', name: 'Mordenkainen' })
    );
  });

  it('triggers onImport when a JSON file is selected via Import button', () => {
    const handleImport = vi.fn();
    render(
      <CharacterManagerModal
        isOpen={true}
        onClose={vi.fn()}
        profiles={mockProfiles}
        activeId="c1"
        onSelectProfile={vi.fn()}
        onCreateProfile={vi.fn()}
        onDeleteProfile={vi.fn()}
        onExport={vi.fn()}
        onImport={handleImport}
      />
    );

    const fileInput = document.body.querySelector('input[type="file"]');
    expect(fileInput).toBeInTheDocument();

    const jsonContent = JSON.stringify({ name: 'Imported Mage', className: 'Wizard', level: 5 });
    const file = new File([jsonContent], 'mage.json', { type: 'application/json' });

    fireEvent.change(fileInput, { target: { files: [file] } });

    // FileReader is async; mock or wait
    return new Promise((resolve) => {
      setTimeout(() => {
        expect(handleImport).toHaveBeenCalledWith(jsonContent);
        resolve();
      }, 50);
    });
  });
});
