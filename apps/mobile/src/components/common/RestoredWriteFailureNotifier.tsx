import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/contexts/ToastContext";
import { describeRestoredWriteFailure, isRestoredWrite } from "@/lib/restoredWriteFailure";

const FAILURE_TOAST_MS = 8000;

/**
 * A write queued offline in an earlier app run is replayed after relaunch with no screen
 * mounted to show its error, so a server rejection would otherwise drop the entry silently.
 * Writes made during this run are left to the screen that made them.
 */
export function RestoredWriteFailureNotifier() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  useEffect(() => {
    return queryClient.getMutationCache().subscribe((event) => {
      if (event.type !== "updated" || event.action.type !== "error") return;
      const { mutation } = event;
      if (!isRestoredWrite(mutation.state.submittedAt)) return;
      showToast(describeRestoredWriteFailure(mutation.options.mutationKey, event.action.error), {
        tone: "error",
        durationMs: FAILURE_TOAST_MS,
      });
    });
  }, [queryClient, showToast]);

  return null;
}
