import { Children, Fragment, type ReactNode } from "react";
import { View } from "react-native";
import { AppText } from "@/components/common/AppText";
import { useTheme } from "@/theme/ThemeProvider";

interface SettingsSectionProps {
  title?: string;
  description?: string;
  children: ReactNode;
}

/** Stitch grouped list: label-lg section title above one 24dp card with full-width hairlines. */
export function SettingsSection({ title, description, children }: SettingsSectionProps) {
  const { theme } = useTheme();
  const rows = Children.toArray(children).filter(Boolean);

  return (
    <View className="gap-2">
      {title || description ? (
        <View className="gap-0.5 px-1">
          {title ? (
            <AppText variant="labelLg" className="text-on-surface-variant" accessibilityRole="header">
              {title}
            </AppText>
          ) : null}
          {description ? (
            <AppText variant="bodyMd" className="text-on-surface-variant">
              {description}
            </AppText>
          ) : null}
        </View>
      ) : null}
      <View className="overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest">
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 ? <View style={{ height: 1, backgroundColor: theme.outlineVariant }} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}
