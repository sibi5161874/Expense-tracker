import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AiOpenUiRenderer } from './AiOpenUiRenderer';

describe('AiOpenUiRenderer', () => {
  it('renders a Metric component from a valid OpenUI DSL string', () => {
    render(<AiOpenUiRenderer content={'root = Metric("Monthly Spend", "₹1,23,456", "+12%", "up")'} />);
    expect(screen.getByText('Monthly Spend')).toBeInTheDocument();
    expect(screen.getByText('₹1,23,456')).toBeInTheDocument();
  });

  it('falls back to Markdown without crashing on malformed DSL', () => {
    render(<AiOpenUiRenderer content={'root = Metric("Broken"'} />);
    expect(screen.getByText(/Metric\("Broken"/)).toBeInTheDocument();
  });

  it('falls back to Markdown without crashing on an empty string', () => {
    const { container } = render(<AiOpenUiRenderer content="" />);
    expect(container).toBeTruthy();
  });

  it('fires onQuickReply callback when a QuickReplies option is clicked', () => {
    const onQuickReply = vi.fn();
    render(
      <AiOpenUiRenderer
        content={'root = QuickReplies(["Show top categories", "Check net worth"])'}
        onQuickReply={onQuickReply}
      />
    );
    const btn = screen.getByRole('button', { name: 'Show top categories' });
    fireEvent.click(btn);
    expect(onQuickReply).toHaveBeenCalledWith('Show top categories');
  });
});
