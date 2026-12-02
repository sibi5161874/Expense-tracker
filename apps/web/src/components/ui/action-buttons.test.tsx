import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  AsyncButton,
  CopyButton,
  PaymentButton,
  SplitButton,
} from "./action-buttons";
import { ToggleGroup, ToggleGroupItem } from "./toggle-group";

describe("Avara ActionButtons & ToggleGroup", () => {
  it("AsyncButton transitions through loading to success", async () => {
    const action = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(
      <AsyncButton action={action} successLabel="Saved!">
        Save changes
      </AsyncButton>
    );

    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(action).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.getByText("Saved!")).toBeInTheDocument();
    });
  });

  it("PaymentButton handles idle -> paid state", async () => {
    const action = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(
      <PaymentButton amount="₹850" label="Pay" paidLabel="Unlocked" action={action} />
    );

    await user.click(screen.getByRole("button", { name: "Pay ₹850" }));

    expect(action).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.getByText("Unlocked")).toBeInTheDocument();
    });
  });

  it("SplitButton switches option and triggers primary action", async () => {
    const onAction = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(
      <SplitButton
        options={[
          { value: "pdf", label: "Export PDF" },
          { value: "xlsx", label: "Export Excel" },
        ]}
        onAction={onAction}
        menuLabel="Export formats"
      />
    );

    await user.click(screen.getByRole("button", { name: "Export formats" }));
    await user.click(screen.getByRole("menuitemradio", { name: "Export Excel" }));
    await user.click(screen.getByRole("button", { name: "Export Excel" }));

    expect(onAction).toHaveBeenCalledWith("xlsx");
  });

  it("CopyButton copies text and updates label", async () => {
    const user = userEvent.setup();
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);
    render(<CopyButton value="kashmap-ref-01" />);

    await user.click(screen.getByRole("button", { name: "Copy" }));

    expect(writeText).toHaveBeenCalledWith("kashmap-ref-01");
    await waitFor(() => {
      expect(screen.getByText("Copied!")).toBeInTheDocument();
    });
  });

  it("ToggleGroup switches selected option", async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ToggleGroup defaultValue="table" onValueChange={onValueChange}>
        <ToggleGroupItem value="table">Table</ToggleGroupItem>
        <ToggleGroupItem value="calendar">Calendar</ToggleGroupItem>
      </ToggleGroup>
    );

    await user.click(screen.getByRole("radio", { name: "Calendar" }));
    expect(onValueChange).toHaveBeenCalledWith("calendar");
  });
});
