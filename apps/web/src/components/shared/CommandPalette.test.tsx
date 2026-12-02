import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CommandPalette, CommandPaletteTrigger } from "./CommandPalette";
import { AccountMenu } from "./AccountMenu";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn() }),
}));

describe("CommandPalette & AccountMenu", () => {
  it("CommandPaletteTrigger opens dialog and navigates on selection", async () => {
    pushMock.mockReset();
    const user = userEvent.setup();
    render(
      <>
        <CommandPaletteTrigger />
        <CommandPalette />
      </>
    );

    await user.click(screen.getByRole("button", { name: /Quick jump/i }));
    const input = screen.getByPlaceholderText(/Jump to a page/i);
    await user.type(input, "Crypto");
    await user.click(screen.getByRole("button", { name: /Assets · Crypto/i }));

    expect(pushMock).toHaveBeenCalledWith("/assets?tab=crypto");
  });

  it("AccountMenu opens popover and supports two-step sign out", async () => {
    const onSignOut = vi.fn();
    const user = userEvent.setup();
    render(<AccountMenu email="investor@kashmap.in" onSignOut={onSignOut} />);

    await user.click(
      screen.getByRole("button", { name: /Account menu for investor@kashmap.in/i })
    );
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(onSignOut).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });
});
