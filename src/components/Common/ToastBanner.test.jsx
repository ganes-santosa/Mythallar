import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import ToastBanner from './ToastBanner';

function dispatchPointer(element, type, { clientX = 0, pointerId = 1 } = {}) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(event, { clientX, pointerId });
  element.dispatchEvent(event);
}

describe('ToastBanner', () => {
  it('renders message and appropriate icon', () => {
    const { rerender } = render(
      <ToastBanner toast={{ message: 'Long Rest completed!', type: 'success' }} onDismiss={() => {}} />
    );
    expect(screen.getByText('Long Rest completed!')).toBeInTheDocument();
    expect(screen.getByTestId('toast-icon-success')).toBeInTheDocument();

    rerender(
      <ToastBanner toast={{ message: 'Sync failed', type: 'error' }} onDismiss={() => {}} />
    );
    expect(screen.getByText('Sync failed')).toBeInTheDocument();
    expect(screen.getByTestId('toast-icon-error')).toBeInTheDocument();

    rerender(
      <ToastBanner toast={{ message: 'Over the attunement limit: 4 of 3', type: 'warning' }} onDismiss={() => {}} />
    );
    expect(screen.getByText('Over the attunement limit: 4 of 3')).toBeInTheDocument();
    expect(screen.getByTestId('toast-icon-warning')).toBeInTheDocument();
  });

  it('only ever shows a green check, a yellow exclamation or a red x', () => {
    const { rerender, container } = render(<ToastBanner toast={{ message: 'Done', type: 'success' }} onDismiss={() => {}} />);
    const icon = () => container.querySelector('svg');
    expect(icon()).toHaveClass('lucide-circle-check', 'text-emerald-400');

    rerender(<ToastBanner toast={{ message: 'Careful', type: 'warning' }} onDismiss={() => {}} />);
    expect(icon()).toHaveClass('lucide-triangle-alert', 'text-amber-400');

    rerender(<ToastBanner toast={{ message: 'Failed', type: 'error' }} onDismiss={() => {}} />);
    expect(icon()).toHaveClass('lucide-circle-x', 'text-red-400');

    // An old or missing type falls back to the check, never to another icon
    for (const type of ['info', undefined, 'something-else']) {
      rerender(<ToastBanner toast={{ message: 'Note', type }} onDismiss={() => {}} />);
      expect(container.querySelectorAll('svg')).toHaveLength(1);
      expect(screen.getByTestId('toast-icon-success')).toBeInTheDocument();
    }
  });

  it('calls onDismiss when swiped horizontally to the right beyond threshold', () => {
    const handleDismiss = vi.fn();
    render(
      <ToastBanner
        toast={{ message: 'Swipe me right', type: 'success' }}
        onDismiss={handleDismiss}
      />
    );

    const banner = screen.getByRole('status');
    act(() => {
      dispatchPointer(banner, 'pointerdown', { clientX: 100, pointerId: 1 });
      dispatchPointer(banner, 'pointermove', { clientX: 180, pointerId: 1 }); // +80px
      dispatchPointer(banner, 'pointerup', { clientX: 180, pointerId: 1 });
    });

    expect(handleDismiss).toHaveBeenCalledTimes(1);
  });

  it('calls onDismiss when swiped horizontally to the left beyond threshold', () => {
    const handleDismiss = vi.fn();
    render(
      <ToastBanner
        toast={{ message: 'Swipe me left', type: 'info' }}
        onDismiss={handleDismiss}
      />
    );

    const banner = screen.getByRole('status');
    act(() => {
      dispatchPointer(banner, 'pointerdown', { clientX: 200, pointerId: 1 });
      dispatchPointer(banner, 'pointermove', { clientX: 120, pointerId: 1 }); // -80px
      dispatchPointer(banner, 'pointerup', { clientX: 120, pointerId: 1 });
    });

    expect(handleDismiss).toHaveBeenCalledTimes(1);
  });

  it('snaps back and does not call onDismiss when horizontal drag is below threshold', () => {
    const handleDismiss = vi.fn();
    render(
      <ToastBanner
        toast={{ message: 'Short drag', type: 'info' }}
        onDismiss={handleDismiss}
      />
    );

    const banner = screen.getByRole('status');
    act(() => {
      dispatchPointer(banner, 'pointerdown', { clientX: 100, pointerId: 1 });
      dispatchPointer(banner, 'pointermove', { clientX: 130, pointerId: 1 }); // +30px (< 60px)
      dispatchPointer(banner, 'pointerup', { clientX: 130, pointerId: 1 });
    });

    expect(handleDismiss).not.toHaveBeenCalled();
    expect(banner.style.transform).toBe('translateX(0px)');
  });

  it('resets position on pointerCancel without dismissing', () => {
    const handleDismiss = vi.fn();
    render(
      <ToastBanner
        toast={{ message: 'Cancel test', type: 'info' }}
        onDismiss={handleDismiss}
      />
    );

    const banner = screen.getByRole('status');
    act(() => {
      dispatchPointer(banner, 'pointerdown', { clientX: 100, pointerId: 1 });
      dispatchPointer(banner, 'pointermove', { clientX: 180, pointerId: 1 });
      dispatchPointer(banner, 'pointercancel', { pointerId: 1 });
    });

    expect(handleDismiss).not.toHaveBeenCalled();
    expect(banner.style.transform).toBe('translateX(0px)');
  });

  it('renders an action button that runs and dismisses', () => {
    const onClick = vi.fn();
    const onDismiss = vi.fn();
    render(
      <ToastBanner toast={{ message: 'Long Rest completed.', type: 'success', action: { label: 'Undo', onClick } }} onDismiss={onDismiss} />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onClick).toHaveBeenCalled();
    expect(onDismiss).toHaveBeenCalled();
  });
});
