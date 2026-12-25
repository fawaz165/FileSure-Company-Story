import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App foundation shell', () => {
  it('renders company name and raw filing count from filings.json', () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { name: 'Tarangini Packaging Private Limited' }),
    ).toBeInTheDocument();
    expect(screen.getByText('19')).toBeInTheDocument();
  });
});
