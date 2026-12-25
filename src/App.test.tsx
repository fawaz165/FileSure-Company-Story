import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it } from 'vitest';
import App from './App';

describe('Company Story Dashboard', () => {
  beforeAll(async () => {
    await import('./components/FinancialCharts');
    await import('./components/FilingExplorer');
  }, 15_000);

  it('renders Tarangini Packaging overview, KPIs, ledger, journey, diagnostics, and explorer from engine', async () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { name: 'Tarangini Packaging Private Limited' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/This company and every figure are made up\./i)).toBeInTheDocument();

    // KPI values derived from engine (never hardcoded)
    const kpiSection = screen.getByRole('region', { name: 'Key financial metrics' });
    expect(within(kpiSection).getByText('₹11.25 Cr')).toBeInTheDocument();
    expect(within(kpiSection).getByText('₹1.02 Cr')).toBeInTheDocument();
    expect(within(kpiSection).getByText('9.10%')).toBeInTheDocument();
    expect(within(kpiSection).getByText('8 / 9 FYs')).toBeInTheDocument();

    // Accessible financial table contains source IDs and missing FY 2020–21 (lazy-loaded chunk)
    const table = await screen.findByRole(
      'table',
      { name: 'Normalized Financial Ledger' },
      { timeout: 5000 },
    );
    expect(screen.getByText(/Year-over-Year Growth Distortion Warning/i)).toBeInTheDocument();
    expect(within(table).getByText('S1171')).toBeInTheDocument();
    expect(within(table).getByText('FY 2020–21')).toBeInTheDocument();
  }, 15_000);

  it('toggles unverified FY 2023-24 hypothetical crores comparison without replacing reported figures', async () => {
    const user = userEvent.setup();
    render(<App />);

    const toggleBtn = await screen.findByRole(
      'button',
      {
        name: /Compare Unverified FY 2023–24 Crores Hypothesis/i,
      },
      { timeout: 5000 },
    );
    await user.click(toggleBtn);

    expect(screen.getByText(/UNVERIFIED · REPORTED DATA PRESERVED/i)).toBeInTheDocument();
    expect(screen.getByText(/Rev: ₹8,91,00,000/)).toBeInTheDocument();
  });

  it('expands year-by-year journey chapters and data quality issues progressively', async () => {
    const user = userEvent.setup();
    render(<App />);

    const journeySection = screen.getByRole('region', { name: 'Year-by-Year Company Journey' });
    const fy21Button = within(journeySection).getByRole('button', { name: /FY 2021–22/i });
    await user.click(fy21Button);
    expect(
      within(journeySection).getByText(/Original accounts \(FY 2021–22\) — superseded/i),
    ).toBeInTheDocument();
    expect(
      within(journeySection).getByText(/Revised accounts \(FY 2021–22\)/i),
    ).toBeInTheDocument();

    const qualitySection = screen.getByRole('region', {
      name: /Data Quality & Transparency Register/i,
    });
    const loanIssueBtn = within(qualitySection).getByRole('button', {
      name: /Potential loan chronology conflict/i,
    });
    await user.click(loanIssueBtn);
    expect(
      within(qualitySection).getByText(/No explicit loan or charge ID links them/i),
    ).toBeInTheDocument();
  });

  it('handles malformed JSON, empty datasets, partial recovery, and reset to sample', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Load Custom JSON/i }));
    const textarea = screen.getByLabelText(/Or paste raw JSON/i);

    fireEvent.change(textarea, { target: { value: '{broken json' } });
    await user.click(screen.getByRole('button', { name: /Analyze Pasted JSON/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Unable to Parse Company Dataset/i);

    await user.click(screen.getByRole('button', { name: /Reset to Sample Dataset/i }));
    expect(
      screen.getByRole('heading', { name: 'Tarangini Packaging Private Limited' }),
    ).toBeInTheDocument();

    // Empty dataset with long company name
    await user.click(screen.getByRole('button', { name: /Load Custom JSON/i }));
    fireEvent.change(screen.getByLabelText(/Or paste raw JSON/i), {
      target: {
        value: JSON.stringify({
          company: 'Very Long Synthetic Packaging And Manufacturing Enterprise Private Limited',
          filings: [],
        }),
      },
    });
    await user.click(screen.getByRole('button', { name: /Analyze Pasted JSON/i }));
    expect(
      screen.getByRole('heading', {
        name: /No Filing Records Available for Very Long Synthetic Packaging/i,
      }),
    ).toBeInTheDocument();

    // Partial recovery dataset
    await user.click(screen.getByRole('button', { name: /Load Custom JSON/i }));
    fireEvent.change(screen.getByLabelText(/Or paste raw JSON/i), {
      target: {
        value: JSON.stringify({
          company: 'Partial Recovery Demo Pvt Ltd',
          filings: [
            { invalid: true },
            {
              id: 'OK1',
              form: 'Accounts',
              filed: '2024-10-01',
              financial_year: '2023-24',
              unit: 'lakhs',
              revenue: 80,
              profit: 8,
            },
          ],
        }),
      },
    });
    await user.click(screen.getByRole('button', { name: /Analyze Pasted JSON/i }));
    expect(screen.getByText(/Partial Record Recovery: 1 malformed record/i)).toBeInTheDocument();
  });

  it('filters filings inside FilingExplorer', async () => {
    const user = userEvent.setup();
    render(<App />);

    const explorerSection = await screen.findByRole(
      'region',
      { name: 'Source Filing Explorer' },
      { timeout: 5000 },
    );
    const searchInput = within(explorerSection).getByLabelText(/Search filing ID or details/i);
    await user.type(searchInput, 'S1190');

    expect(
      within(explorerSection).getByText(/Showing 1 of 18 canonical records/i),
    ).toBeInTheDocument();
    const explorerTable = within(explorerSection).getByRole('table');
    expect(within(explorerTable).getByText('Loan repaid')).toBeInTheDocument();
  });
});
