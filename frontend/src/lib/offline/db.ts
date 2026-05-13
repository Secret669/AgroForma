import Dexie, { type Table } from "dexie";

export interface OfflineForm {
  id: string;
  formId: string;
  module: string;
  data: string; // encrypted JSON
  updatedAt: number;
  synced: boolean;
}

export interface SyncQueueItem {
  id?: number;
  formId: string;
  payload: string;
  createdAt: number;
  attempts: number;
}

class AgroFormaDB extends Dexie {
  forms!: Table<OfflineForm>;
  syncQueue!: Table<SyncQueueItem>;

  constructor() {
    super("agroforma");
    this.version(1).stores({
      forms: "id, formId, synced, updatedAt",
      syncQueue: "++id, formId, createdAt",
    });
  }
}

export const db = new AgroFormaDB();
