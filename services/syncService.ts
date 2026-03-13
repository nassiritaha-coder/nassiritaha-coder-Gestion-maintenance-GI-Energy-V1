
import { Site, MaintenanceJob } from '../types';
import { logger } from './loggingService';

// Clé de stockage pour simuler la base de données cloud (Remote Storage)
const REMOTE_MOCK_STORAGE_KEY = 'solarmaintain_cloud_mock';

export interface SyncResult {
  sites: Site[];
  jobs: MaintenanceJob[];
  lastSync: number;
}

/**
 * Service de synchronisation GI Cloud (Expérimental)
 * Gère la réconciliation des données locales avec un "cloud" simulé.
 */
export const syncService = {
  /**
   * Simule un appel API pour récupérer les données distantes
   */
  async getRemoteData(): Promise<SyncResult> {
    return new Promise((resolve) => {
      setTimeout(() => {
        const cloudData = localStorage.getItem(REMOTE_MOCK_STORAGE_KEY);
        if (cloudData) {
          resolve(JSON.parse(cloudData));
        } else {
          resolve({ sites: [], jobs: [], lastSync: 0 });
        }
      }, 1500); // Simulation latence réseau
    });
  },

  /**
   * Pousse les données fusionnées vers le cloud simulé
   */
  async pushRemoteData(data: SyncResult): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(() => {
        localStorage.setItem(REMOTE_MOCK_STORAGE_KEY, JSON.stringify(data));
        resolve();
      }, 800);
    });
  },

  /**
   * Algorithme de fusion (Merge Logic)
   * Priorise le timestamp le plus élevé (Last Write Wins)
   */
  reconcile<T extends { id: string; updatedAt?: number }>(local: T[], remote: T[]): T[] {
    const map = new Map<string, T>();
    
    // Charger le remote
    remote.forEach(item => map.set(item.id, item));
    
    // Comparer avec le local
    local.forEach(item => {
      const existing = map.get(item.id);
      if (!existing || (item.updatedAt || 0) > (existing.updatedAt || 0)) {
        map.set(item.id, item);
      }
    });
    
    return Array.from(map.values());
  },

  /**
   * Orchestre la synchronisation complète
   */
  async performSync(localSites: Site[], localJobs: MaintenanceJob[]): Promise<SyncResult> {
    logger.info('Démarrage de la synchronisation cloud...');
    
    try {
      const remoteData = await this.getRemoteData();
      
      const mergedSites = this.reconcile(localSites, remoteData.sites);
      const mergedJobs = this.reconcile(localJobs, remoteData.jobs);
      
      const syncTime = Date.now();
      const finalResult = {
        sites: mergedSites,
        jobs: mergedJobs,
        lastSync: syncTime
      };

      // Mettre à jour le cloud
      await this.pushRemoteData(finalResult);
      
      logger.info('Synchronisation réussie', { syncTime });
      return finalResult;
    } catch (error) {
      logger.error('Erreur lors de la synchronisation', error);
      throw error;
    }
  }
};
