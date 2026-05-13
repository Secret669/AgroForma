import apiClient from "../../api/client";
import { db } from "./db";

export async function flushSyncQueue(): Promise<void> {
  const items = await db.syncQueue.toArray();
  for (const item of items) {
    try {
      await apiClient.patch(`/forms/${item.formId}/data`, JSON.parse(item.payload));
      await db.syncQueue.delete(item.id!);
    } catch {
      await db.syncQueue.update(item.id!, { attempts: item.attempts + 1 });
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
