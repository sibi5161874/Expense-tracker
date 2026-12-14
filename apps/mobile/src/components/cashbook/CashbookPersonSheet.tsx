import { Pressable, ScrollView, View } from "react-native";
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, X } from "lucide-react-native";
import type { CashbookEntry } from "@repo/shared/types";
import { AppText } from "@/components/common/AppText";
import { AmountText, useMoneyFormatter } from "@/components/common/AmountText";
import { BottomSheet } from "@/components/common/BottomSheet";
import { Button } from "@/components/common/Button";
import { IconButton } from "@/components/common/IconButton";
import { initials, type CashbookPerson } from "@/lib/cashbookPeople";
import { useTheme } from "@/theme/ThemeProvider";

interface CashbookPersonSheetProps {
  person: CashbookPerson | null;
  entries: CashbookEntry[];
  onClose: () => void;
  onSettle: (person: CashbookPerson) => void;
  onAddEntry: (person: CashbookPerson) => void;
  onEditEntry: (entry: CashbookEntry) => void;
}

export function balanceClass(net: number): string {
  if (net > 0) return "text-success";
  if (net < 0) return "text-destructive";
  return "text-on-surface-variant";
}

function formatDay(iso: string): string {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

/** One person's running balance and history, with the settle action. */
export function CashbookPersonSheet({ person, entries, onClose, onSettle, onAddEntry, onEditEntry }: CashbookPersonSheetProps) {
  const { theme } = useTheme();
  const money = useMoneyFormatter();
  const net = person?.net ?? 0;
  const owesYou = net > 0;

  return (
    <BottomSheet visible={person !== null} onClose={onClose} accessibilityLabel={person ? `${person.name} history` : "Person"}>
      {person ? (
        <View>
          <View className="flex-row items-center gap-3 border-b border-outline-variant px-5 pb-4">
            <View
              className="size-12 items-center justify-center rounded-full"
              style={{ backgroundColor: owesYou || net === 0 ? theme.primaryContainer : theme.destructiveSubtle }}
            >
              <AppText variant="labelLg" style={{ color: owesYou || net === 0 ? theme.onPrimaryContainer : theme.destructive }}>
                {initials(person.name)}
              </AppText>
            </View>
            <View className="flex-1 gap-0.5">
              <AppText variant="titleLg" numberOfLines={1} accessibilityRole="header">
                {person.name}
              </AppText>
              <AppText variant="bodyMd" className={balanceClass(net)}>
                {net === 0 ? "All settled" : `${owesYou ? "Owes you" : "You owe"} ${money(Math.abs(net))}`}
              </AppText>
            </View>
            <IconButton onPress={onClose} accessibilityLabel="Close" icon={<X size={22} color={theme.foreground} />} />
          </View>

          {person.overdue && person.dueDate ? (
            <View className="flex-row items-center gap-2 rounded-nested px-4 py-3" style={{ backgroundColor: theme.warningSubtle, marginHorizontal: 20, marginTop: 16 }}>
              <AlertTriangle size={16} color={theme.warning} />
              <AppText variant="bodyMd" style={{ color: theme.warning }}>{`Was due back on ${formatDay(person.dueDate)}`}</AppText>
            </View>
          ) : null}

          <ScrollView style={{ flexShrink: 1 }} bounces={false} overScrollMode="never" contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 12 }}>
            {entries.map((entry, index) => {
              const gave = entry.flow === "Gave";
              const Icon = gave ? ArrowUpRight : ArrowDownLeft;
              return (
                <Pressable
                  key={entry.id}
                  onPress={() => onEditEntry(entry)}
                  accessibilityRole="button"
                  accessibilityLabel={`${gave ? "Gave" : "Received"} ${money(entry.amount)} on ${formatDay(entry.date)}. Edit`}
                  className="min-h-[60px] flex-row items-center gap-3 py-3 active:opacity-70"
                  style={{ borderTopWidth: index === 0 ? 0 : 1, borderTopColor: theme.outlineVariant }}
                >
                  <View className="size-9 items-center justify-center rounded-icon-badge" style={{ backgroundColor: theme.surfaceContainer }}>
                    <Icon size={16} color={theme.onSurfaceVariant} />
                  </View>
                  <View className="flex-1 gap-0.5">
                    <AppText variant="labelLg">{gave ? "You gave" : "You received"}</AppText>
                    <AppText variant="monoSm" className="text-on-surface-variant" numberOfLines={1}>
                      {entry.notes ? `${formatDay(entry.date)} · ${entry.notes}` : formatDay(entry.date)}
                    </AppText>
                  </View>
                  <AmountText value={entry.amount} colorBySign={false} variant="monoMd" className="text-on-surface" />
                </Pressable>
              );
            })}
          </ScrollView>

          <View className="flex-row gap-3 border-t border-outline-variant px-5 pb-1 pt-4">
            <Button variant="outline" size="lg" className="flex-1" onPress={() => onAddEntry(person)}>
              Add entry
            </Button>
            {net !== 0 ? (
              <Button size="lg" className="flex-1" onPress={() => onSettle(person)}>
                Settle up
              </Button>
            ) : null}
          </View>
        </View>
      ) : null}
    </BottomSheet>
  );
}
