
import { MaintenancePhoto } from '../types';
import { logger } from './loggingService';

const DB_NAME = 'GI_ENERGY_DB';
const STORE_NAME = 'photos';
const DB_VERSION = 1;
const MAX_PHOTOS = 100;

export const dbService = {
  async init(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('timestamp', 'timestamp', { unique: false });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  async savePhoto(photo: MaintenancePhoto): Promise<void> {
    const db = await this.init();
    
    // Avant de sauvegarder, on vérifie si on dépasse la limite des 100
    await this.cleanupPhotos(db);

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(photo);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },

  async cleanupPhotos(db: IDBDatabase): Promise<void> {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const index = store.index('timestamp');
      const countRequest = store.count();

      countRequest.onsuccess = () => {
        if (countRequest.result >= MAX_PHOTOS) {
          // Supprimer la plus ancienne photo (curseur ascendant sur timestamp)
          const cursorRequest = index.openCursor();
          cursorRequest.onsuccess = () => {
            const cursor = cursorRequest.result;
            if (cursor) {
              store.delete(cursor.primaryKey);
              logger.info(`Mémoire optimisée : Suppression d'une ancienne photo (Limite ${MAX_PHOTOS} atteinte)`);
            }
            resolve();
          };
        } else {
          resolve();
        }
      };
      countRequest.onerror = () => reject();
    });
  },

  async getPhoto(id: string): Promise<MaintenancePhoto | null> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  },

  async deletePhoto(id: string): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },

  async getPhotosByJob(jobId: string): Promise<MaintenancePhoto[]> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();
      request.onsuccess = () => {
        const all = request.result as (MaintenancePhoto & { jobId?: string })[];
        resolve(all.filter(p => p.jobId === jobId));
      };
      request.onerror = () => reject(request.error);
    });
  }
};
