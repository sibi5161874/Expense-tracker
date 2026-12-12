import { useState } from "react";
import { View, ScrollView, Alert, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Plus, Shield } from "lucide-react-native";
import { useInsurancePolicies } from "@/hooks/useInsurancePolicies";
import type { InsurancePolicy } from "@repo/shared/types";

import { AppText } from "@/components/common/AppText";
import { AppHeader } from "@/components/common/AppHeader";
import { Fab } from "@/components/common/Fab";
import { InsuranceCard } from "@/components/insurance/InsuranceCard";
import { useTheme } from "@/theme/ThemeProvider";

export default function InsuranceScreen() {
  const { theme } = useTheme();
  const { data: policies, isLoading, error, deleteInsurancePolicy } = useInsurancePolicies();

  const policyList = policies ?? [];

  const handleDelete = (id: string) => {
    Alert.alert("Delete this policy?", "The policy is removed from your records. You cannot undo this.", [
      { text: "Keep it", style: "cancel" },
      {
        text: "Delete policy",
        style: "destructive",
        onPress: () => deleteInsurancePolicy(id),
      },
    ]);
  };

  return (
    <SafeAreaView
      className="flex-1"
      style={{ backgroundColor: theme.background }}
      edges={["top"]}
    >
      <AppHeader showBack />
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: 96,
          gap: 20,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center justify-between">
          <AppText className="text-2xl font-semibold tracking-tight text-foreground">Insurance</AppText>
          <View className="rounded-full px-3 py-1" style={{ backgroundColor: theme.surfaceContainer }}>
            <AppText className="text-xs font-medium text-muted-foreground">
              {policyList.length} {policyList.length === 1 ? "policy" : "policies"}
            </AppText>
          </View>
        </View>

        {isLoading && (
          <View className="py-4 items-center">
            <ActivityIndicator size="small" color={theme.primary} />
          </View>
        )}

        {error && (
          <View
            className="rounded-2xl border p-4"
            style={{
              backgroundColor: theme.destructiveSubtle || "#fee2e2",
              borderColor: theme.destructive,
            }}
          >
            <AppText className="text-xs text-destructive">{error.message}</AppText>
          </View>
        )}

        {policyList.length === 0 && !isLoading ? (
          <View className="items-center justify-center p-8 gap-3">
            <View
              className="size-12 items-center justify-center rounded-xl"
              style={{ backgroundColor: theme.primaryContainer }}
            >
              <Shield size={22} color={theme.primary} />
            </View>
            <AppText className="text-base font-semibold text-foreground">
              No policies yet
            </AppText>
            <AppText className="text-center text-xs text-muted-foreground">
              Add a term, health, or motor policy on the web app to track premiums here.
            </AppText>
          </View>
        ) : (
          <View className="gap-3">
            {policyList.map((p) => (
              <InsuranceCard
                key={p.id}
                policy={p}
                onEdit={() => {}}
                onDelete={handleDelete}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
