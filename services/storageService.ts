
import { ZReport, AppSettings, Product, ZReportItem } from '../types.ts';

/**
 * ⚠️ ACTION REQUIRED:
 * 1. Deploy your Google Apps Script as a "Web App".
 * 2. Set "Execute as: Me" and "Who has access: Anyone".
 * 3. Copy the "Web App URL" and paste it below.
 */
const API_URL: string = 'https://script.google.com/macros/s/AKfycbxqU8GQrI1kMeThdOgKaCvipMPmU46T9L21oLdHwlf8L2i4Gz0ihPHVs4lzo80eIiFa/exec';

const PLACEHOLDER_URL = 'https://script.google.com/macros/s/YOUR_SCRIPT_ID_HERE/exec';
const SETTINGS_KEY = 'z_manager_settings';

const defaultSettings: AppSettings = {
  managerEmail: '',
  webhookUrl: '',
  autoSendWebhook: false,
  promptEmailOnSave: false,
  defaultBranch: '',
  lockBranch: false
};

export const storageService = {
  isConfigured: (): boolean => {
    return API_URL !== PLACEHOLDER_URL && 
           API_URL.includes('/macros/s/') && 
           API_URL.endsWith('/exec');
  },

  syncData: async (): Promise<{ reports: ZReport[], catalog: Product[] }> => {
    if (!storageService.isConfigured()) {
      throw new Error("Cloud API URL not configured.");
    }

    try {
      const response = await fetch(API_URL, {
        method: 'GET',
        mode: 'cors',
        cache: 'no-store',
        redirect: 'follow'
      });

      if (!response.ok) {
        throw new Error(`Cloud Error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      
      if (data.status === 'error') {
        throw new Error(data.message || "Unknown script error");
      }

      const groupedReports: { [key: string]: ZReport } = {};
      const reportRows = Array.isArray(data.reports) ? data.reports : [];
      const catalogItems = Array.isArray(data.catalog) ? data.catalog : [];

      reportRows.forEach((row: any) => {
        if (!row.ID) return;
        
        if (!groupedReports[row.ID]) {
          groupedReports[row.ID] = {
            id: row.ID,
            date: row.Date || '',
            branch: row.Branch || '',
            cashier: row.Cashier || '',
            zNumber: row['Z-Number'] || '',
            notes: row.Notes || '',
            createdAt: row.CreatedAt || '',
            items: [],
            cashAmount: 0,
            bankAmount: 0,
            posAmount: 0,
            grandTotal: 0,
            bankName: ''
          };
        }
        
        // Attempt to get bank payments from JSON column first, then fallback to Details
        let bankPayments = [];
        const rawJson = row.BankJSON || '';
        const details = row['Bank Details'] || '';

        try {
          if (rawJson && typeof rawJson === 'string' && rawJson.startsWith('[')) {
            bankPayments = JSON.parse(rawJson);
          } else if (details && typeof details === 'string') {
            // Fallback: If JSON is missing, we try to create a single entry from the details string
            // This happens if someone manually edited the sheet
            const amountMatch = details.match(/\d+(\.\d+)?/);
            const amount = amountMatch ? Number(amountMatch[0]) : 0;
            const name = details.split(':')[0] || 'Bank';
            if (amount > 0) {
              bankPayments = [{ id: Math.random().toString(36).substr(2, 9), amount, name }];
            }
          }
        } catch (e) {
          console.warn("Bank data parsing issue for ID:", row.ID, e);
        }

        const itemTotal = Number(row.Total) || 0;
        const itemBankAmount = Array.isArray(bankPayments) 
          ? bankPayments.reduce((s: number, p: any) => s + (Number(p.amount) || 0), 0) 
          : 0;

        const item: ZReportItem = {
          id: Math.random().toString(36).substr(2, 9),
          zNumber: row['Z-Number'] || '',
          code: row.ItemCode || '',
          name: row.ItemName || 'Item',
          quantity: Number(row.Quantity) || 0,
          unitPrice: Number(row.UnitPrice) || 0,
          total: itemTotal,
          cashAmount: Number(row.Cash) || 0,
          bankAmount: itemBankAmount,
          posAmount: Number(row.POS) || 0,
          bankPayments: bankPayments
        };
        
        groupedReports[row.ID].items.push(item);
        groupedReports[row.ID].cashAmount += item.cashAmount;
        groupedReports[row.ID].bankAmount += item.bankAmount;
        groupedReports[row.ID].posAmount += item.posAmount;
        groupedReports[row.ID].grandTotal += item.total;
        
        if (Array.isArray(bankPayments)) {
          const names = bankPayments.map((p: any) => p.name).filter(Boolean);
          if (names.length > 0) {
            const currentNames = groupedReports[row.ID].bankName ? groupedReports[row.ID].bankName.split(', ') : [];
            groupedReports[row.ID].bankName = Array.from(new Set([...currentNames, ...names])).join(', ');
          }
        }
      });

      return {
        reports: Object.values(groupedReports),
        catalog: catalogItems
      };
    } catch (e: any) {
      console.error("Sync Failure:", e);
      if (e.message === 'Failed to fetch') {
        throw new Error("Connection Refused. Ensure your Apps Script is deployed as 'Anyone'.");
      }
      throw e;
    }
  },

  saveReport: async (report: ZReport): Promise<void> => {
    if (!storageService.isConfigured()) return;
    await fetch(API_URL, {
      method: 'POST',
      mode: 'no-cors', 
      body: JSON.stringify({ action: 'saveReport', payload: report })
    });
  },

  saveProducts: async (products: Product[]): Promise<void> => {
    if (!storageService.isConfigured()) return;
    await fetch(API_URL, {
      method: 'POST',
      mode: 'no-cors',
      body: JSON.stringify({ action: 'saveCatalog', payload: products })
    });
  },

  getSettings: (): AppSettings => {
    const data = localStorage.getItem(SETTINGS_KEY);
    return data ? { ...defaultSettings, ...JSON.parse(data) } : defaultSettings;
  },

  saveSettings: (settings: AppSettings): void => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  },
  
  getReports: (): ZReport[] => [],
  getProducts: (): Product[] => [],
  deleteReport: (id: string): void => {
    alert("Delete restricted on Cloud Ledger. Please contact your manager to modify the Spreadsheet directly.");
  }
};
