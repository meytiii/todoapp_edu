"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Marks the task as seen for the signed-in member, once, when the page really opens. */
export function SeenTracker({ taskId }: { taskId: string }) {
  const router = useRouter();

  useEffect(() => {
    void fetch(`/api/tasks/${taskId}/seen`, { method: "POST" })
      // Re-render so the person who opened it sees their own row filled in.
      .then(() => router.refresh())
      .catch(() => {
        // Ignore offline errors; the next visit records it.
      });
  }, [taskId, router]);

  return null;
}
