import { useState } from "react";
import { Platform } from "react-native";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { WEB_APP_URL, postWebApi } from "@/lib/webApi";
import { isoDaysAgo } from "@/lib/transactionSheet";

type Busy = "idle" | "exporting" | "seeding" | "deleting";

async function readError(res: Response): Promise<string> {
  try {
    const data: unknown = await res.json();
    if (data && typeof data === "object" && "error" in data && typeof data.error === "string") return data.error;
  } catch (parseError) {
    return `HTTP ${res.status} (${parseError instanceof Error ? parseError.message : "unreadable body"})`;
  }
  return `HTTP ${res.status}`;
}

/** Account-level actions backed by apps/web's /api/account/* routes, which accept the
 * mobile session as a Bearer token (apps/web/src/lib/supabase/bearer.ts). Deletion needs the
 * service_role key, which must never ship in the app bundle, so it stays server-side. */
export function useAccountData() {
  const { session, signOut } = useAuth();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<Busy>("idle");

  function requireSession(): string {
    if (!session) throw new Error("You are signed out. Sign in again and retry.");
    return session.access_token;
  }

  /** Saves the JSON export and opens the share sheet. Returns the file name. */
  async function exportJson(): Promise<string> {
    const token = requireSession();
    setBusy("exporting");
    try {
      const res = await fetch(`${WEB_APP_URL}/api/account/export`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(await readError(res));
      const body = await res.text();
      const filename = `kashmap-export-${isoDaysAgo(0)}.json`;

      if (Platform.OS === "web") {
        const url = URL.createObjectURL(new Blob([body], { type: "application/json" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();
        URL.revokeObjectURL(url);
        return filename;
      }

      const uri = `${FileSystem.cacheDirectory}${filename}`;
      await FileSystem.writeAsStringAsync(uri, body, { encoding: FileSystem.EncodingType.UTF8 });
      if (!(await Sharing.isAvailableAsync())) throw new Error("This device has no share sheet to save the file with.");
      await Sharing.shareAsync(uri, { mimeType: "application/json", dialogTitle: filename });
      return filename;
    } finally {
      setBusy("idle");
    }
  }

  async function seedDemoData(): Promise<void> {
    const token = requireSession();
    setBusy("seeding");
    try {
      await postWebApi<{ ok: boolean }>("/api/account/seed-demo", {}, token);
      await queryClient.invalidateQueries();
    } finally {
      setBusy("idle");
    }
  }

  async function deleteAccount(confirmEmail: string): Promise<void> {
    const token = requireSession();
    setBusy("deleting");
    try {
      await postWebApi<{ ok: boolean }>("/api/account/delete", { confirm_email: confirmEmail }, token);
      await signOut();
    } finally {
      setBusy("idle");
    }
  }

  return { busy, exportJson, seedDemoData, deleteAccount };
}
