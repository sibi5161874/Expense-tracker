import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AiRateLimitMeter } from './AiRateLimitMeter';

describe('AiRateLimitMeter', () => {
  it('renders both meters with em-dash placeholders when usage is unknown', () => {
    render(<AiRateLimitMeter usage={null} />);
    expect(screen.getByText('Requests')).toBeInTheDocument();
    expect(screen.getByText('Tokens')).toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(2);
  });

  it('renders Indian-grouped remaining/limit figures and a reset countdown', () => {
    render(
      <AiRateLimitMeter
        usage={{
          requests_limit: 1000,
          requests_remaining: 986,
          requests_reset_seconds: 42,
          tokens_limit: 8000,
          tokens_remaining: 4194,
          tokens_reset_seconds: 10,
        }}
      />
    );
    expect(screen.getByText('986 / 1,000 · 42s')).toBeInTheDocument();
    expect(screen.getByText('4,194 / 8,000 · 10s')).toBeInTheDocument();
  });

  it('shows critical-tone styling once remaining usage drops to 10% or below', () => {
    const { container } = render(
      <AiRateLimitMeter
        usage={{
          requests_limit: 1000,
          requests_remaining: 50,
          requests_reset_seconds: null,
          tokens_limit: 8000,
          tokens_remaining: 4000,
          tokens_reset_seconds: null,
        }}
      />
    );
    expect(container.querySelector('.bg-destructive')).toBeInTheDocument();
  });
});
