/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Contact, QueryState, Resume } from './public';
import { AdminGuard } from './auth';
import { useTheme } from './store';
import { ApiError } from './api';
import { Button } from './components/ui/button';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
function wrapper(children: React.ReactNode) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>,
  );
}
describe('Accessible UI and unavailable states', () => {
  it('labels required contact controls and consent', () => {
    wrapper(<Contact />);
    expect(screen.getByLabelText('Full name')).toBeTruthy();
    expect(screen.getByLabelText('Email address')).toBeTruthy();
    expect(screen.getByRole('checkbox')).toBeTruthy();
  });
  it('communicates loading and errors', () => {
    const view = render(
      <QueryState pending error={null}>
        <p>Content</p>
      </QueryState>,
    );
    expect(screen.getByRole('status').textContent).toContain('Loading');
    view.rerender(
      <QueryState pending={false} error={new Error('Offline')}>
        <p>Content</p>
      </QueryState>,
    );
    expect(screen.getByRole('alert').textContent).toContain('Offline');
  });
  it('persists theme preference', () => {
    useTheme.getState().setTheme('light');
    expect(localStorage.getItem('theme')).toBe('light');
    useTheme.getState().setTheme('dark');
    expect(localStorage.getItem('theme')).toBe('dark');
  });
  it('preserves native button semantics', () => {
    render(<Button disabled>Save</Button>);
    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(true);
  });
  it('hides the download action when no resume is published', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () =>
        new Response(JSON.stringify({ items: [], total: 0, page: 1, limit: 12 }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    );
    wrapper(<Resume />);
    expect(
      await screen.findByText('A downloadable PDF will appear when a resume is published.'),
    ).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Download PDF' })).toBeNull();
  });
  it('shows an authentication error during service failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new ApiError('Service unavailable', 503));
    wrapper(<AdminGuard />);
    expect(await screen.findByRole('alert')).toBeTruthy();
  });
});
