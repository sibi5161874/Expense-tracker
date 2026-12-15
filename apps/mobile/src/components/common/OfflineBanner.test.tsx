import type { ReactElement } from "react";
import { render, screen, act, fireEvent } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useIsMutating } from "@tanstack/react-query";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { OfflineBanner } from "./OfflineBanner";
import * as networkHooks from "@/hooks/useNetworkStatus";

jest.mock("@tanstack/react-query", () => ({
  ...jest.requireActual("@tanstack/react-query"),
  useIsMutating: jest.fn(),
}));

const mockUseIsMutating = useIsMutating as jest.Mock;

const mockInitialMetrics = {
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
  frame: { x: 0, y: 0, width: 375, height: 812 },
};

function renderWithTheme(ui: ReactElement) {
  return render(
    <SafeAreaProvider initialMetrics={mockInitialMetrics}>
      <ThemeProvider>{ui}</ThemeProvider>
    </SafeAreaProvider>
  );
}

function mockPendingMutations(count: number) {
  mockUseIsMutating.mockReturnValue(count);
}

describe("OfflineBanner", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPendingMutations(0);
  });

  it("renders nothing when device is online on cold launch with nothing queued", async () => {
    jest.spyOn(networkHooks, "useNetworkStatus").mockReturnValue(true);

    await renderWithTheme(<OfflineBanner />);

    expect(screen.queryByText(/Offline • Changes will sync automatically/i)).toBeNull();
    expect(screen.queryByText(/Connected • Synced/i)).toBeNull();
    expect(screen.queryByText(/Syncing/i)).toBeNull();
  });

  it("renders the offline notice when network is offline", async () => {
    jest.spyOn(networkHooks, "useNetworkStatus").mockReturnValue(false);

    await renderWithTheme(<OfflineBanner />);

    expect(
      screen.getByText("Offline • Changes will sync automatically")
    ).toBeOnTheScreen();
  });

  it("shows the queued count while offline with pending mutations", async () => {
    jest.spyOn(networkHooks, "useNetworkStatus").mockReturnValue(false);
    mockPendingMutations(3);

    await renderWithTheme(<OfflineBanner />);

    expect(screen.getByText("Offline • 3 changes queued")).toBeOnTheScreen();
  });

  it("shows a singular label for exactly one queued change", async () => {
    jest.spyOn(networkHooks, "useNetworkStatus").mockReturnValue(false);
    mockPendingMutations(1);

    await renderWithTheme(<OfflineBanner />);

    expect(screen.getByText("Offline • 1 change queued")).toBeOnTheScreen();
  });

  it("shows a 'Syncing N changes…' state while online and mutations are resuming", async () => {
    jest.spyOn(networkHooks, "useNetworkStatus").mockReturnValue(true);
    mockPendingMutations(2);

    await renderWithTheme(<OfflineBanner />);

    expect(screen.getByText("Syncing 2 changes…")).toBeOnTheScreen();
  });

  it("renders 'Connected • Synced' temporarily upon reconnecting", async () => {
    const networkSpy = jest.spyOn(networkHooks, "useNetworkStatus");
    networkSpy.mockReturnValue(false);
    mockPendingMutations(0);

    const { rerender } = await renderWithTheme(<OfflineBanner />);
    expect(
      screen.getByText("Offline • Changes will sync automatically")
    ).toBeOnTheScreen();

    // Transition back to online with nothing left to sync
    networkSpy.mockReturnValue(true);
    await act(async () => {
      rerender(
        <SafeAreaProvider initialMetrics={mockInitialMetrics}>
          <ThemeProvider>
            <OfflineBanner />
          </ThemeProvider>
        </SafeAreaProvider>
      );
    });

    expect(await screen.findByText("Connected • Synced")).toBeOnTheScreen();
  });

  it("shows 'Syncing' then 'Connected • Synced' as queued mutations drain after reconnecting", async () => {
    const networkSpy = jest.spyOn(networkHooks, "useNetworkStatus");
    networkSpy.mockReturnValue(false);
    mockPendingMutations(2);

    const { rerender } = await renderWithTheme(<OfflineBanner />);
    expect(screen.getByText("Offline • 2 changes queued")).toBeOnTheScreen();

    // Back online, mutations still resuming
    networkSpy.mockReturnValue(true);
    await act(async () => {
      rerender(
        <SafeAreaProvider initialMetrics={mockInitialMetrics}>
          <ThemeProvider>
            <OfflineBanner />
          </ThemeProvider>
        </SafeAreaProvider>
      );
    });
    expect(screen.getByText("Syncing 2 changes…")).toBeOnTheScreen();

    // All mutations have resolved
    mockPendingMutations(0);
    await act(async () => {
      rerender(
        <SafeAreaProvider initialMetrics={mockInitialMetrics}>
          <ThemeProvider>
            <OfflineBanner />
          </ThemeProvider>
        </SafeAreaProvider>
      );
    });

    expect(await screen.findByText("Connected • Synced")).toBeOnTheScreen();
  });

  it("allows dismissing the persistent offline banner without shifting layout", async () => {
    jest.spyOn(networkHooks, "useNetworkStatus").mockReturnValue(false);

    await renderWithTheme(<OfflineBanner />);

    expect(
      screen.getByText("Offline • Changes will sync automatically")
    ).toBeOnTheScreen();

    await act(async () => {
      fireEvent.press(screen.getByLabelText("Dismiss notice"));
    });
    expect(
      screen.queryByText("Offline • Changes will sync automatically")
    ).toBeNull();
  });
});
