import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import AuthStatus from './AuthStatus';

describe('AuthStatus component', () => {
  it('renders Google sign in button when user is null with compact styling matching profile actions', () => {
    const handleSignIn = vi.fn();
    render(<AuthStatus user={null} syncStatus="idle" onSignIn={handleSignIn} onSignOut={vi.fn()} />);

    const signInBtn = screen.getByRole('button', { name: /sign in/i });
    expect(signInBtn).toBeInTheDocument();
    expect(signInBtn).toHaveClass('px-1.5', 'py-0.5', 'text-xs');
    fireEvent.click(signInBtn);
    expect(handleSignIn).toHaveBeenCalled();
  });

  it('renders user email and sync indicator when logged in', () => {
    const mockUser = {
      id: 'u1',
      email: 'mordenkainen@faerun.org',
      user_metadata: { full_name: 'Mordenkainen' },
    };

    render(
      <AuthStatus
        user={mockUser}
        syncStatus="saved"
        onSignIn={vi.fn()}
        onSignOut={vi.fn()}
        onSyncNow={vi.fn()}
      />
    );

    expect(screen.getByText(/mordenkainen/i)).toBeInTheDocument();
  });

  it('allows user to sign out via dropdown', () => {
    const mockUser = {
      id: 'u1',
      email: 'mordenkainen@faerun.org',
    };
    const handleSignOut = vi.fn();

    render(
      <AuthStatus
        user={mockUser}
        syncStatus="saved"
        onSignIn={vi.fn()}
        onSignOut={handleSignOut}
      />
    );

    const userTrigger = screen.getByRole('button', { name: /mordenkainen@faerun.org/i });
    fireEvent.click(userTrigger);

    const signOutBtn = screen.getByRole('button', { name: /sign out/i });
    fireEvent.click(signOutBtn);

    expect(handleSignOut).toHaveBeenCalled();
  });

  it('has no outline on the sign in or account buttons', () => {
    const { rerender } = render(<AuthStatus user={null} onSignIn={vi.fn()} />);
    expect(screen.getByRole('button', { name: /sign in/i }).className).not.toMatch(/\bborder\b|\bring-/);

    const mockUser = { id: 'u1', email: 'test@example.com', user_metadata: { full_name: 'Hero' } };
    rerender(<AuthStatus user={mockUser} onSignIn={vi.fn()} onSignOut={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'test@example.com' }).className).not.toMatch(/\bborder\b|\bring-/);
  });

  it('exposes long and short sign-in labels for container-based swapping', () => {
    render(<AuthStatus user={null} syncStatus="idle" onSignIn={vi.fn()} onSignOut={vi.fn()} />);

    expect(screen.getByText('Sign in with Google')).toHaveClass('auth-label-long');
    expect(screen.getByText('Sign in')).toHaveClass('auth-label-short');
  });

  it('collapses text to icon-only state when isCompact is true', () => {
    const { rerender } = render(<AuthStatus user={null} isCompact={true} onSignIn={vi.fn()} />);
    const textSpan = screen.getByText('Sign in with Google').closest('span.transition-all');
    expect(textSpan).toHaveClass('max-w-0', 'opacity-0');

    const mockUser = { id: 'u1', email: 'test@example.com', user_metadata: { full_name: 'Hero' } };
    rerender(<AuthStatus user={mockUser} isCompact={true} onSignIn={vi.fn()} onSignOut={vi.fn()} />);
    const userSpan = screen.getByText('Hero');
    expect(userSpan).toHaveClass('max-w-0', 'opacity-0');
  });
});
