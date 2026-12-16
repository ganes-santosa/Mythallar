import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React, { useState } from 'react';
import SuggestionInput from './SuggestionInput';

describe('SuggestionInput', () => {
  const sampleSuggestions = [
    {
      name: 'Enduring Spellbook',
      typeLine: 'Wondrous Item, Common',
      category: 'magic',
      rarity: 'common',
      source: 'XDMG',
    },
    {
      name: 'Bag of Holding',
      typeLine: 'Wondrous Item, Uncommon',
      category: 'magic',
      rarity: 'uncommon',
      source: 'DMG',
      requiresAttunement: true,
    },
  ];

  it('renders input with value and handles change', () => {
    const handleChange = vi.fn();
    render(
      <SuggestionInput
        id="test-input"
        aria-label="Item Name"
        value="Bag"
        onChange={handleChange}
        suggestions={[]}
      />
    );

    const input = screen.getByLabelText('Item Name');
    expect(input.value).toBe('Bag');
    fireEvent.change(input, { target: { value: 'Bags' } });
    expect(handleChange).toHaveBeenCalled();
  });

  it('does not display suggestions on focus alone, only when typing', () => {
    render(
      <SuggestionInput
        id="test-input"
        aria-label="Item Name"
        value="Bag"
        onChange={() => {}}
        suggestions={sampleSuggestions}
      />
    );

    const input = screen.getByLabelText('Item Name');
    fireEvent.focus(input);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'Bags' } });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('displays suggestions dropdown on typing and selects via click', () => {
    const handleSelect = vi.fn();
    function Wrapper() {
      const [val, setVal] = useState('');
      return (
        <SuggestionInput
          id="test-input"
          aria-label="Item Name"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          suggestions={sampleSuggestions}
          onSelectSuggestion={handleSelect}
        />
      );
    }

    render(<Wrapper />);
    const input = screen.getByLabelText('Item Name');
    fireEvent.change(input, { target: { value: 'Enduring' } });

    const option = screen.getByText('Enduring Spellbook');
    expect(option).toBeInTheDocument();
    expect(screen.getByText('Attune')).toBeInTheDocument();

    fireEvent.mouseDown(option);
    expect(handleSelect).toHaveBeenCalledWith(sampleSuggestions[0]);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('renders the dropdown in a floating layer so panel overflow cannot clip it', () => {
    const { container } = render(
      <div style={{ overflow: 'hidden' }}>
        <SuggestionInput aria-label="Item Name" value="" onChange={() => {}} suggestions={sampleSuggestions} />
      </div>
    );
    fireEvent.change(screen.getByLabelText('Item Name'), { target: { value: 'Bag' } });
    const listbox = screen.getByRole('listbox');
    expect(container.contains(listbox)).toBe(false);
    expect(listbox).toHaveAttribute('data-floating-layer');
    expect(listbox.style.position).toBe('fixed');
    expect(listbox).toHaveClass('shadow-2xl', 'bg-dnd-card');
    expect(listbox).not.toHaveClass('ring-1');
  });

  it('closes suggestions dropdown on blur or click away', () => {
    render(
      <div>
        <SuggestionInput
          id="test-input"
          aria-label="Item Name"
          value=""
          onChange={() => {}}
          suggestions={sampleSuggestions}
        />
        <button type="button">Outside Button</button>
      </div>
    );

    const input = screen.getByLabelText('Item Name');
    fireEvent.change(input, { target: { value: 'Bags' } });
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    fireEvent.blur(input);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('does not select suggestion on Enter, closes dropdown, and blurs input', () => {
    const handleSelect = vi.fn();
    render(
      <SuggestionInput
        id="test-input"
        aria-label="Item Name"
        value=""
        onChange={() => {}}
        suggestions={sampleSuggestions}
        onSelectSuggestion={handleSelect}
      />
    );

    const input = screen.getByLabelText('Item Name');
    fireEvent.change(input, { target: { value: 'Bag' } });
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(handleSelect).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('passes Escape to onEscape on the first press when no suggestions are showing', () => {
    const handleEscape = vi.fn();
    render(
      <SuggestionInput
        aria-label="Item Name"
        value="zzz"
        onChange={() => {}}
        suggestions={[]}
        onEscape={handleEscape}
      />
    );
    const input = screen.getByLabelText('Item Name');
    fireEvent.change(input, { target: { value: 'zzzz' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(handleEscape).toHaveBeenCalledTimes(1);
  });

  it('calls onBlur when focus leaves the field', () => {
    const handleBlur = vi.fn();
    render(<SuggestionInput aria-label="Item Name" value="a" onChange={() => {}} onBlur={handleBlur} />);
    fireEvent.blur(screen.getByLabelText('Item Name'));
    expect(handleBlur).toHaveBeenCalledTimes(1);
  });

  it('keeps same-name suggestions apart and drops them all when the list changes', () => {
    const sameName = [
      { name: 'Extra Attack', typeLine: 'Fighter 5 · Class Feature', source: 'XPHB' },
      { name: 'Extra Attack', typeLine: 'Paladin 5 · Class Feature', source: 'XPHB' },
      { name: 'Extra Attack', typeLine: 'Monk 5 · Class Feature', source: 'XPHB' },
    ];
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(<SuggestionInput aria-label="Feature Name" value="extra" onChange={() => {}} suggestions={sameName} />);
    fireEvent.change(screen.getByLabelText('Feature Name'), { target: { value: 'extra a' } });
    expect(screen.getAllByRole('option')).toHaveLength(3);
    // A type line written in Title Case is shown as written ("of" stays lower case)
    expect(screen.getAllByRole('option')[0].querySelector('.truncate + div, div.text-\\[10px\\]').className).not.toMatch(/\bcapitalize\b/);

    rerender(
      <SuggestionInput
        aria-label="Feature Name"
        value="dark"
        onChange={() => {}}
        suggestions={[{ name: 'Darkvision', typeLine: 'Elf · Species Feature', source: 'XPHB' }]}
      />
    );
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['DarkvisionElf · Species Feature · XPHB']);
    expect(errorSpy.mock.calls.filter((call) => /same key/.test(String(call[0])))).toHaveLength(0);
    errorSpy.mockRestore();
  });
});
