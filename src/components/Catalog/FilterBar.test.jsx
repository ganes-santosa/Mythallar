import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import FilterBar from './FilterBar';

describe('FilterBar', () => {
  const defaultFilters = {
    search: '',
    level: 'all',
    className: 'all',
    school: 'all',
    castingTime: 'all',
    legacyMode: 'all',
    source: 'all',
    isHomebrewOnly: false,
    concentration: false,
    ritual: false,
    compV: false,
    compS: false,
    compM: false,
  };

  it('renders collapsed by default when opened or loaded', () => {
    render(<FilterBar filters={defaultFilters} onChange={vi.fn()} />);
    const toggleButton = screen.getByRole('button', { name: /expand filters/i });
    expect(toggleButton).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /collapse filters/i })).not.toBeInTheDocument();
  });

  it('toggles filter visibility when clicking the filters accordion trigger', () => {
    render(<FilterBar filters={defaultFilters} onChange={vi.fn()} />);
    const toggleButton = screen.getByRole('button', { name: /expand filters/i });
    fireEvent.click(toggleButton);

    expect(screen.getByRole('button', { name: /collapse filters/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /collapse filters/i }));
    expect(screen.getByRole('button', { name: /expand filters/i })).toBeInTheDocument();
  });

  it('renders homebrew filter button and triggers onChange when toggled', () => {
    const handleChange = vi.fn();
    render(<FilterBar filters={defaultFilters} onChange={handleChange} />);
    const toggleButton = screen.getByRole('button', { name: /expand filters/i });
    fireEvent.click(toggleButton);

    const homebrewBtn = screen.getByRole('button', { name: /Homebrew/i });
    expect(homebrewBtn).toBeInTheDocument();
    fireEvent.click(homebrewBtn);
    expect(handleChange).toHaveBeenCalledWith(expect.objectContaining({ isHomebrewOnly: true }));
  });

  it('renders casting time dropdown, updates filter on change, and shows Reset when active', () => {
    const handleChange = vi.fn();
    render(<FilterBar filters={{ ...defaultFilters, castingTime: 'reaction' }} onChange={handleChange} />);
    fireEvent.click(screen.getByRole('button', { name: /expand filters/i }));

    const select = screen.getByLabelText('Filter by Casting Time');
    expect(select).toHaveValue('reaction');
    expect(screen.getByRole('option', { name: 'All Casting Times' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Action' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Bonus Action' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Reaction' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Other' })).toBeInTheDocument();

    fireEvent.change(select, { target: { value: 'bonus' } });
    expect(handleChange).toHaveBeenCalledWith(expect.objectContaining({ castingTime: 'bonus' }));

    const resetBtn = screen.getByRole('button', { name: 'Reset' });
    fireEvent.click(resetBtn);
    expect(handleChange).toHaveBeenCalledWith(expect.objectContaining({ castingTime: 'all' }));
  });
});
