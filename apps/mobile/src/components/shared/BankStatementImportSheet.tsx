import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { X, Upload } from "lucide-react-native";
import { parseCsv } from "@repo/shared";
import {
  resolveBankMapping,
  buildBankStatementImportPlan,
  checkBalanceReconciliation,
  rowsToRecords,
  buildNameIndex,
  findBank,
  BANKS,
  type BankColumnMapping,
} from "@repo/shared/logic";
import { getTransactionsForDedup, createTransactionsBulk } from "@repo/shared/queries/transactions";
import { useAuth } from "@/contexts/AuthContext";
import { useSupabaseClient } from "@/hooks/useSupabaseClient";
import { useAccounts } from "@/hooks/useAccounts";
import { useCategories } from "@/hooks/useCategories";
import { AppText } from "@/components/common/AppText";
import { Button } from "@/components/common/Button";
import { PickerField } from "@/components/common/PickerField";
import { ColumnMapper, BANK_MAPPABLE_FIELDS } from "@/components/shared/ColumnMapper";
import { ImportResultSummary, type ImportResult } from "@/components/shared/ImportResultSummary";
import { useTheme } from "@/theme/ThemeProvider";

interface BankStatementImportSheetProps {
  visible: boolean;
  onClose: () => void;
  onImported: () => void;
}

type Step = "options" | "previewing" | "mapping" | "preview" | "committing" | "done";

/** A client-supplied mapping is trusted only after checking every column it names exists in the file. */
function validateManualMapping(mapping: Record<string, string> | undefined, headers: string[]): BankColumnMapping | null {
  if (!mapping) return null;
  const has = (v: string | undefined) => !!v && headers.includes(v);
  if (!has(mapping.date) || !has(mapping.description)) return null;
  if (!has(mapping.debit) && !has(mapping.credit) && !has(mapping.amount)) return null;
  return {
    date: mapping.date!,
    description: mapping.description!,
    debit: has(mapping.debit) ? mapping.debit : undefined,
    credit: has(mapping.credit) ? mapping.credit : undefined,
    amount: has(mapping.amount) ? mapping.amount : undefined,
    drCrIndicator: has(mapping.drCrIndicator) ? mapping.drCrIndicator : undefined,
    balance: has(mapping.balance) ? mapping.balance : undefined,
  };
}

/**
 * Mobile equivalent of BankStatementImportDialog.tsx — same options → mapping → preview →
 * commit flow, but runs the shared pure functions client-side (same as ImportSheet.tsx)
 * instead of POSTing to apps/web's /api/import/bank-statement route, since there's no
 * Next.js server here to call.
 */
export function BankStatementImportSheet({ visible, onClose, onImported }: BankStatementImportSheetProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const supabase = useSupabaseClient();
  const { data: accounts } = useAccounts(true);
  const { data: categories } = useCategories();

  const [step, setStep] = useState<Step>("options");
  const [bank, setBank] = useState("HDFC");
  const [accountId, setAccountId] = useState("");
  const [csvText, setCsvText] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});

  function reset() {
    setStep("options");
    setCsvText(null);
    setResult(null);
    setErrorMessage(null);
    setHeaders([]);
    setMapping({});
  }

  async function runImport(csv: string, commit: boolean, overrideMapping?: Record<string, string>): Promise<ImportResult | null> {
    if (!user) throw new Error("Not authenticated");
    const rows = parseCsv(csv);
    if (rows.length === 0) throw new Error("File is empty.");
    const fileHeaders = rows[0]!.map((h) => h.trim());

    const manual = validateManualMapping(overrideMapping, fileHeaders);
    const auto = manual ? null : resolveBankMapping(fileHeaders, bank);
    const resolvedMapping = manual ?? auto?.mapping ?? null;

    if (!resolvedMapping) {
      setHeaders(fileHeaders);
      setErrorMessage("Couldn't work out which columns to use — please map them below.");
      setStep("mapping");
      return null;
    }

    if (!(accounts ?? []).some((a) => a.id === accountId)) {
      throw new Error("Selected account not found.");
    }

    const [existing] = await Promise.all([getTransactionsForDedup(supabase, user.id)]);
    const existingKeys = (existing ?? []).map((t) => `${t.date}|${t.category_id ?? ""}|${Number(t.amount)}`);
    const categoryIndex = buildNameIndex(categories ?? []);
    const records = rowsToRecords(rows, fileHeaders);
    const { errors, validRows, duplicateCount } = buildBankStatementImportPlan(
      resolvedMapping,
      records,
      accountId,
      categoryIndex,
      existingKeys
    );
    const reconciliation = checkBalanceReconciliation(resolvedMapping, records);

    let committed = 0;
    if (commit && validRows.length > 0) {
      const inserted = await createTransactionsBulk(supabase, user.id, validRows);
      committed = inserted.length;
    }

    const matchedBank = findBank(bank);
    return {
      totalDataRows: records.length,
      validCount: validRows.length,
      duplicateCount,
      errors,
      preview: validRows.slice(0, 10),
      committed,
      reconciliation,
      mappingSource: manual ? "manual" : (auto?.source ?? "heuristic"),
      institutionConfidence: matchedBank?.confidence ?? null,
    };
  }

  async function handlePickFile() {
    if (!accountId) return;
    const picked = await DocumentPicker.getDocumentAsync({ type: ["text/csv", "text/comma-separated-values", "*/*"] });
    if (picked.canceled || !picked.assets[0]) return;

    setErrorMessage(null);
    setStep("previewing");
    try {
      const text = await FileSystem.readAsStringAsync(picked.assets[0].uri, { encoding: "utf8" as FileSystem.EncodingType });
      setCsvText(text);
      const preview = await runImport(text, false);
      if (preview) {
        setResult(preview);
        setStep("preview");
      }
    } catch (e) {
      setErrorMessage(e instanceof Error ? e.message : "Failed to parse file");
      setStep("options");
    }
  }

  async function handleApplyMapping() {
    if (!csvText) return;
    setErrorMessage(null);
    setStep("previewing");
    try {
      const preview = await runImport(csvText, false, mapping);
      if (preview) {
        setResult(preview);
        setStep("preview");
      }
    } catch (e) {
      setErrorMessage(e instanceof Error ? e.message : "Failed to parse file");
      setStep("mapping");
    }
  }

  async function handleConfirm() {
    if (!csvText) return;
    setStep("committing");
    try {
      const committed = await runImport(csvText, true, Object.keys(mapping).length ? mapping : undefined);
      if (!committed) return;
      setResult(committed);
      setStep("done");
      Alert.alert("Import complete", `Imported ${committed.committed} transaction${committed.committed === 1 ? "" : "s"}.`);
      onImported();
    } catch (e) {
      setErrorMessage(e instanceof Error ? e.message : "Import failed");
      setStep("preview");
    }
  }

  const mappingComplete = !!mapping.date && !!mapping.description && (!!mapping.debit || !!mapping.credit || !!mapping.amount);
  const canConfirm = !!result && result.validCount > 0;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => {
        reset();
        onClose();
      }}
    >
      <View
        className="flex-1"
        style={{ backgroundColor: theme.background, paddingTop: insets.top }}
      >
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
          <View
            className="flex-row items-center justify-between border-b px-4 py-3.5"
            style={{
              backgroundColor: theme.surfaceContainer || theme.card,
              borderBottomColor: theme.outlineVariant ? `${theme.outlineVariant}33` : theme.border,
            }}
          >
            <AppText className="text-base font-semibold text-foreground">Import bank statement</AppText>
            <Pressable
              onPress={() => {
                reset();
                onClose();
              }}
              hitSlop={14}
              className="rounded-full bg-muted/60 p-1.5 active:bg-muted"
            >
              <X size={18} color={theme.foreground} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" bounces={false} overScrollMode="never" contentContainerClassName="gap-4 p-4 pb-8">
          <AppText className="text-sm text-muted-foreground">
            Upload your bank&apos;s own CSV export as-is — no template needed. Columns are detected
            automatically; if anything is unclear you&apos;ll be asked to map them.
          </AppText>

          {errorMessage && <AppText className="rounded-2xl bg-destructive-subtle p-3 text-sm text-destructive">{errorMessage}</AppText>}

          {step === "options" && (
            <View className="gap-4">
              <PickerField
                label="Bank"
                value={bank}
                options={BANKS.map((b) => ({
                  label: b.region ? `${b.region} · ${b.label}` : b.label,
                  value: b.id,
                  domain: b.domain,
                }))}
                onChange={setBank}
              />
              <PickerField
                label="Account this statement is for"
                value={accountId}
                options={(accounts ?? []).map((a) => ({ label: `${a.name} (${a.type})`, value: a.id }))}
                onChange={setAccountId}
                placeholder="Select account"
              />
              <Pressable
                onPress={handlePickFile}
                disabled={!accountId}
                className="flex-row items-center justify-center gap-2 rounded-2xl border border-border py-4"
                style={{ opacity: accountId ? 1 : 0.5 }}
              >
                <Upload size={16} color={theme.primary} />
                <AppText className="text-sm font-medium">
                  {accountId ? "Choose statement file" : "Select an account first"}
                </AppText>
              </Pressable>
            </View>
          )}

          {step === "previewing" && <AppText className="py-8 text-center text-sm text-muted-foreground">Reading file…</AppText>}

          {step === "mapping" && <ColumnMapper headers={headers} fields={BANK_MAPPABLE_FIELDS} value={mapping} onChange={setMapping} />}

          {(step === "preview" || step === "committing" || step === "done") && result && (
            <ImportResultSummary result={result} step={step} />
          )}
        </ScrollView>

          <View
            className="flex-row items-center gap-3 border-t px-4 pt-4"
            style={{
              backgroundColor: theme.surfaceContainer || theme.card,
              borderTopColor: theme.outlineVariant ? `${theme.outlineVariant}33` : theme.border,
              paddingBottom: Math.max(insets.bottom, 16),
            }}
          >
            {(step === "options" || step === "mapping" || step === "preview") && (
              <Button
                variant="outline"
                size="lg"
                className="flex-1 h-12 rounded-2xl"
                onPress={() => {
                  reset();
                  onClose();
                }}
              >
                Cancel
              </Button>
            )}
            {step === "mapping" && (
              <Button
                variant="default"
                size="lg"
                className="flex-1 h-12 rounded-2xl"
                onPress={handleApplyMapping}
                disabled={!mappingComplete}
              >
                Preview with these columns
              </Button>
            )}
            {step === "preview" && (
              <Button
                variant="default"
                size="lg"
                className="flex-1 h-12 rounded-2xl"
                onPress={handleConfirm}
                disabled={!canConfirm}
              >
                Confirm Import ({result?.validCount ?? 0})
              </Button>
            )}
            {step === "committing" && (
              <Button size="lg" className="flex-1 h-12 rounded-2xl" disabled>
                Importing…
              </Button>
            )}
            {step === "done" && (
              <Button
                variant="default"
                size="lg"
                className="flex-1 h-12 rounded-2xl"
                onPress={() => {
                  reset();
                  onClose();
                }}
              >
                Close
              </Button>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
