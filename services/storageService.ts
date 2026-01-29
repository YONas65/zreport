
import { ZReport, AppSettings, Product } from '../types.ts';

const STORAGE_KEY = 'z_manager_reports';
const SETTINGS_KEY = 'z_manager_settings';
const PRODUCTS_KEY = 'z_manager_products';

const defaultSettings: AppSettings = {
  managerEmail: '',
  webhookUrl: '',
  autoSendWebhook: false,
  promptEmailOnSave: false,
  defaultBranch: '',
  lockBranch: false
};

export const storageService = {
  getReports: (): ZReport[] => {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  },

  saveReport: (report: ZReport): void => {
    const reports = storageService.getReports();
    const index = reports.findIndex(r => r.id === report.id || (r.zNumber === report.zNumber && r.zNumber !== ''));
    if (index > -1) {
      reports[index] = report;
    } else {
      reports.push(report);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
  },

  saveReports: (reports: ZReport[]): void => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
  },

  deleteReport: (id: string): void => {
    const reports = storageService.getReports();
    const filtered = reports.filter(r => r.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  },

  getSettings: (): AppSettings => {
    const data = localStorage.getItem(SETTINGS_KEY);
    return data ? { ...defaultSettings, ...JSON.parse(data) } : defaultSettings;
  },

  saveSettings: (settings: AppSettings): void => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  },

  getProducts: (): Product[] => {
    const data = localStorage.getItem(PRODUCTS_KEY);
    try {
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error("Failed to parse catalog products:", e);
      return [];
    }
  },

  saveProducts: (products: Product[]): void => {
    localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
    console.debug("Catalog persisted to storage:", products.length, "items.");
  }
};
