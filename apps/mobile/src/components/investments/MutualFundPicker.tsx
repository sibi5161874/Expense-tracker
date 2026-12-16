import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Search } from "lucide-react-native";
import { formatINR } from "@repo/shared/utils";
import type { AmfiSchemeMatch } from "@repo/shared/logic";
import { useAuth } from "@/contexts/AuthContext";
import { fetchWebApi } from "@/lib/webApi";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { TextField } from "@/components/common/TextField";
import { useTheme } from "@/theme/ThemeProvider";

interface MutualFundPickerProps {
  /** AMFI scheme code currently stored as the symbol ('' until a fund is picked). */
  value: string;
  onSelect: (scheme: AmfiSchemeMatch) => void;
  onClear: () => void;
}

function describe(scheme: AmfiSchemeMatch): string {
  return [scheme.plan, scheme.option].filter(Boolean).join(" · ");
}

/**
 * Mirrors apps/web's MutualFundPicker: picks a mutual fund from AMFI's cached list instead of
 * free-typing a symbol, so the price refresh (which matches by exact scheme code) actually
 * finds the fund later. Backed by the same /api/mf/search route web already has — reused as-is
 * via fetchWebApi, no new backend.
 */
export function MutualFundPicker({ value, onSelect, onClear }: MutualFundPickerProps) {
  const { theme } = useTheme();
  const { session } = useAuth();
  const accessToken = session?.access_token;
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AmfiSchemeMatch[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AmfiSchemeMatch | null>(null);

  useEffect(() => {
    if (value || !accessToken) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (query.trim().length < 3) {
        setResults([]);
        setSearching(false);
        return;
      }
      setSearching(true);
      try {
        const data = await fetchWebApi<{ results: AmfiSchemeMatch[] }>(`/api/mf/search?q=${encodeURIComponent(query)}`, accessToken);
        if (!cancelled) {
          setResults(data.results);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Search failed");
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, value, accessToken]);

  // Editing a saved fund: only its scheme code is stored, so recover the name by looking it up.
  useEffect(() => {
    if (!value || !accessToken || selected?.schemeCode === value) return;
    let cancelled = false;
    fetchWebApi<{ results: AmfiSchemeMatch[] }>(`/api/mf/search?q=${encodeURIComponent(value)}`, accessToken)
      .then((data) => {
        if (cancelled) return;
        const match = data.results.find((s) => s.schemeCode === value);
        if (match) setSelected(match);
      })
      .catch(() => {
        // The code alone is still shown below — a failed name lookup isn't worth an error.
      });
    return () => {
      cancelled = true;
    };
  }, [value, accessToken, selected?.schemeCode]);

  if (value) {
    const shown = selected?.schemeCode === value ? selected : null;
    return (
      <View className="flex-row items-start justify-between gap-3 rounded-nested border border-outline-variant bg-surface-container-low p-3">
        <View className="flex-1 gap-0.5">
          <AppText variant="labelLg" numberOfLines={2}>
            {shown?.name ?? `Scheme code ${value}`}
          </AppText>
          <AppText variant="labelMd" className="text-on-surface-variant">
            {shown && describe(shown) ? `${describe(shown)} · ` : ""}code {value}
            {shown ? ` · NAV ${formatINR(shown.nav)} (${shown.date})` : ""}
          </AppText>
        </View>
        <Button
          variant="ghost"
          size="sm"
          onPress={() => {
            setSelected(null);
            setQuery("");
            setResults([]);
            onClear();
          }}
        >
          Change
        </Button>
      </View>
    );
  }

  return (
    <View className="gap-2">
      <TextField
        label="Fund"
        value={query}
        onChangeText={setQuery}
        placeholder="Search a fund, e.g. Parag Parikh Flexi Cap"
        autoCapitalize="none"
        autoCorrect={false}
        leadingIcon={<Search size={18} color={theme.onSurfaceVariant} />}
      />

      {error ? (
        <AppText variant="labelMd" className="text-destructive">
          {error}
        </AppText>
      ) : null}
      {searching ? (
        <View className="flex-row items-center gap-2">
          <ActivityIndicator size="small" color={theme.onSurfaceVariant} />
          <AppText variant="labelMd" className="text-on-surface-variant">
            Searching…
          </AppText>
        </View>
      ) : null}
      {!searching && query.trim().length >= 3 && results.length === 0 && !error ? (
        <AppText variant="labelMd" className="text-on-surface-variant">
          No funds found. Try fewer or different words.
        </AppText>
      ) : null}

      {results.length > 0 ? (
        <View className="max-h-56 overflow-hidden rounded-nested border border-outline-variant">
          {results.map((scheme, index) => (
            <Pressable
              key={scheme.schemeCode}
              onPress={() => {
                setSelected(scheme);
                onSelect(scheme);
              }}
              accessibilityRole="button"
              className="px-3 py-2.5 active:opacity-70"
              style={{
                borderTopWidth: index === 0 ? 0 : 1,
                borderTopColor: theme.outlineVariant,
                backgroundColor: theme.surfaceContainerLowest,
              }}
            >
              <AppText variant="bodyMd" numberOfLines={1}>
                {scheme.name}
              </AppText>
              <AppText variant="labelMd" className="text-on-surface-variant" numberOfLines={1}>
                {describe(scheme)} · NAV {formatINR(scheme.nav)}
              </AppText>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
