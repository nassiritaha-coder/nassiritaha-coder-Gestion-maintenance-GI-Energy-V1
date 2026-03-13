
export interface Intervenant {
  id: string;
  firstName: string;
  lastName: string;
}

export type UserRole = 'admin' | 'technician' | 'viewer';

export interface AppUser {
  id: string;
  name: string;
  role: UserRole;
  pin: string;
  createdAt: number;
}

export interface Site {
  id: string;
  name: string;
  address: string;
  capacitykWp: number;
  installDate: string;
  panelsCount: number;
  panelBrand: string;
  inverterModel: string;
  dataloggerBrand: string;
  intervenants: Intervenant[];
  clientLogo?: string;
  updatedAt?: number;
  defaultChecklist?: ChecklistItem[];
}

export interface MonitoringLink {
  id: string;
  title: string;
  url: string;
  siteId?: string;
}

export interface MaintenancePhoto {
  id: string;
  type: 'before' | 'after' | 'observation';
  context: 'general' | 'cleaning' | 'observation';
  url: string;
  timestamp: number;
  category?: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  status: 'pending' | 'ok' | 'issue' | 'na';
  category: string;
  comment?: string;
}

export interface StringMeasurement {
  id: string;
  name: string;
  voc?: string;
  riso?: string;
}

export interface ExpertData {
  strings?: StringMeasurement[];
  ambientTemp?: string;
  inverterTemp?: string;
  gridVoltage?: string;
}

export interface MaintenanceJob {
  id: string;
  siteId: string;
  date: string;
  technicians: Intervenant[];
  techniciansNames?: string;
  checklist: ChecklistItem[];
  photos: MaintenancePhoto[];
  remarks?: string;
  technicalObservations?: string;
  categoryComments?: Record<string, string>;
  expertData?: ExpertData;
  aiSummary?: string;
  nextMaintenanceDate?: string;
  status: 'planned' | 'in_progress' | 'completed';
  updatedAt?: number;
  hasAlarm?: boolean;
}

export type View = 'dashboard' | 'sites' | 'planning' | 'job' | 'site-detail' | 'login' | 'edit-site' | 'settings' | 'reports' | 'monitoring' | 'developer';
