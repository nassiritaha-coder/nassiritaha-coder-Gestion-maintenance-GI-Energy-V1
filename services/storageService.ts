
import { Site, MaintenanceJob, MonitoringLink, ChecklistItem, AppUser } from '../types';
import { STORAGE_KEYS, DEFAULT_CHECKLIST } from '../constants';
import { logger } from './loggingService';

export const storageService = {
  getSites: (): Site[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SITES);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      logger.error("Échec du chargement des sites", e);
      return [];
    }
  },

  saveSites: (sites: Site[]) => {
    localStorage.setItem(STORAGE_KEYS.SITES, JSON.stringify(sites));
  },

  getJobs: (): MaintenanceJob[] => {
    const data = localStorage.getItem(STORAGE_KEYS.JOBS);
    return data ? JSON.parse(data) : [];
  },

  saveJobs: (jobs: MaintenanceJob[]) => {
    localStorage.setItem(STORAGE_KEYS.JOBS, JSON.stringify(jobs));
  },

  getChecklist: (): ChecklistItem[] => {
    const data = localStorage.getItem('solarmaintain_custom_checklist');
    return data ? JSON.parse(data) : DEFAULT_CHECKLIST;
  },

  saveChecklist: (items: ChecklistItem[]) => {
    localStorage.setItem('solarmaintain_custom_checklist', JSON.stringify(items));
  },

  getMonitoringLinks: (): MonitoringLink[] => {
    const data = localStorage.getItem(STORAGE_KEYS.MONITORING);
    return data ? JSON.parse(data) : [];
  },

  saveMonitoringLinks: (links: MonitoringLink[]) => {
    localStorage.setItem(STORAGE_KEYS.MONITORING, JSON.stringify(links));
  },

  getPassword: (): string | null => {
    return localStorage.getItem(STORAGE_KEYS.PASSWORD);
  },

  setPassword: (pwd: string) => {
    localStorage.setItem(STORAGE_KEYS.PASSWORD, pwd);
  },

  getLogo: (): string | null => {
    return localStorage.getItem(STORAGE_KEYS.LOGO);
  },

  setLogo: (logoBase64: string) => {
    localStorage.setItem(STORAGE_KEYS.LOGO, logoBase64);
  },

  updateJob: (updatedJob: MaintenanceJob) => {
    const jobs = storageService.getJobs();
    storageService.saveJobs(jobs.map(j => j.id === updatedJob.id ? updatedJob : j));
  },

  getUsers: (): AppUser[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.USERS);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  },

  saveUsers: (users: AppUser[]) => {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  }
};
