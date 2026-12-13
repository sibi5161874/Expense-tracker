import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const MASK_BY_DEFAULT_KEY = "privacy-mask-by-default";

interface PrivacyContextValue {
  /** Amounts render as •••• while true. */
  masked: boolean;
  toggleMasked: () => void;
  /** "Incognito mode default": start every app launch masked. */
  maskByDefault: boolean;
  setMaskByDefault: (enabled: boolean) => Promise<void>;
}

const PrivacyContext = createContext<PrivacyContextValue>({
  masked: false,
  toggleMasked: () => undefined,
  maskByDefault: false,
  setMaskByDefault: async () => undefined,
});

export const MASKED_AMOUNT = "₹ ••••";

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [masked, setMasked] = useState(false);
  const [maskByDefault, setMaskByDefaultState] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(MASK_BY_DEFAULT_KEY).then((stored) => {
      const enabled = stored === "true";
      setMaskByDefaultState(enabled);
      if (enabled) setMasked(true);
    });
  }, []);

  const toggleMasked = useCallback(() => setMasked((current) => !current), []);

  const setMaskByDefault = useCallback(async (enabled: boolean) => {
    setMaskByDefaultState(enabled);
    await AsyncStorage.setItem(MASK_BY_DEFAULT_KEY, enabled ? "true" : "false");
  }, []);

  const value = useMemo(
    () => ({ masked, toggleMasked, maskByDefault, setMaskByDefault }),
    [masked, toggleMasked, maskByDefault, setMaskByDefault]
  );

  return <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>;
}

export function usePrivacy(): PrivacyContextValue {
  return useContext(PrivacyContext);
}
