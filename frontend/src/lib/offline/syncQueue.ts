import apiClient from "../../api/client";
import { db } from "./db";

const MAX_ATTEMPTS = 5;

export async function flushSyncQueue(): Promise<void> {
  const items = await db.syncQueue.toArray();
  for (const item of items) {
    if (item.attempts >= MAX_ATTEMPTS) {
      await db.syncQueue.delete(item.id!);
      continue;
    }
    try {
      await apiClient.patch(`/api/v1/forms/${item.formId}/data`, JSON.parse(item.payload));
      await db.syncQueue.delete(item.id!);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      // Permanent errors: discard immediately instead of retrying forever
      if (status && status >= 400 && status < 500) {
        await db.syncQueue.delete(item.id!);
      } else {
        await db.syncQueue.update(item.id!, { attempts: item.attempts + 1 });
      }
    }
  }
}

export async function enqueue(formId: string, payload: object): Promise<void> {
  await db.syncQueue.add({
    formId,
    payload: JSON.stringify(payload),
    createdAt: Date.now(),
    attempts: 0,
  });
}

export function startSyncOnOnline(): () => void {
  const handler = () => flushSyncQueue();
  window.addEventListener("online", handler);
  if (navigator.onLine) void flushSyncQueue();
  return () => window.removeEventListener("online", handler);
}
