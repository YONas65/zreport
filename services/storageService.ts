
import { ZReport, AppSettings, Product, ZReportItem } from '../types.ts';

/**
 * ⚠️ ACTION REQUIRED:
 * 1. Deploy your Google Apps Script as a "Web App".
 * 2. Set "Execute as: Me" and "Who has access: Anyone".
 * 3. Copy the "Web App URL" and paste it below.
 */
const API_URL: string = 'https://script.google.com/macros/s/AKfycbyndf7jKp65I3_iguZ3oobTaNCb3-gMdyjk5Z7mIfE4eEXOcdWDcw5XaSvu0kvX7RkW/exec';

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
      
      // Auto-Deduplicate Catalog using a Map for unique Code-Name pairs
      const rawCatalog = Array.isArray(data.catalog) ? data.catalog : [];
      const uniqueCatalogMap = new Map<string, Product>();

      rawCatalog.forEach((p: any) => {
        const code = String(p.Code || p.code || '').trim();
        const name = String(p.Name || p.name || '').trim();
        const price = Number(p.Price || p.unitPrice) || 0;
        
        // Key by code to ensure one identity per code
        if (code && !uniqueCatalogMap.has(code.toLowerCase())) {
          uniqueCatalogMap.set(code.toLowerCase(), {
            code,
            name,
            unitPrice: price
          });
        }
      });

      const catalogItems = Array.from(uniqueCatalogMap.values());

      reportRows.forEach((row: any) => {
        const rowId = String(row.ID || '').trim();
        if (!rowId) return;
        
        if (!groupedReports[rowId]) {
          groupedReports[rowId] = {
            id: rowId,
            date: String(row.Date || ''),
            branch: String(row.Branch || ''),
            cashier: String(row.Cashier || ''),
            zNumber: String(row['Z-Number'] || '').trim(),
            notes: String(row.Notes || ''),
            createdAt: String(row.CreatedAt || ''),
            items: [],
            cashAmount: 0,
            bankAmount: 0,
            posAmount: 0,
            grandTotal: 0,
            bankName: ''
          };
        }
        
        let bankPayments = [];
        const rawJson = row.BankJSON || '';
        const details = row['Bank Details'] || '';

        try {
          if (rawJson && typeof rawJson === 'string' && rawJson.startsWith('[')) {
            bankPayments = JSON.parse(rawJson);
          } else if (details && typeof details === 'string') {
            const amountMatch = details.match(/\d+(\.\d+)?/);
            const amount = amountMatch ? Number(amountMatch[0]) : 0;
            const name = details.split(':')[0] || 'Bank';
            if (amount > 0) {
              bankPayments = [{ id: Math.random().toString(36).substr(2, 9), amount, name }];
            }
          }
        } catch (e) {
          console.warn("Bank data parsing issue for ID:", rowId, e);
        }

        const itemTotal = Number(row.Total) || 0;
        const itemBankAmount = Array.isArray(bankPayments) 
          ? bankPayments.reduce((s: number, p: any) => s + (Number(p.amount) || 0), 0) 
          : 0;

        const item: ZReportItem = {
          id: Math.random().toString(36).substr(2, 9),
          zNumber: String(row['Z-Number'] || '').trim(),
          code: String(row.ItemCode || '').trim(),
          name: String(row.ItemName || 'Item'),
          quantity: Number(row.Quantity) || 0,
          unitPrice: Number(row.UnitPrice) || 0,
          total: itemTotal,
          cashAmount: Number(row.Cash) || 0,
          bankAmount: itemBankAmount,
          posAmount: Number(row.POS) || 0,
          bankPayments: bankPayments
        };
        
        groupedReports[rowId].items.push(item);
        groupedReports[rowId].cashAmount += item.cashAmount;
        groupedReports[rowId].bankAmount += item.bankAmount;
        groupedReports[rowId].posAmount += item.posAmount;
        groupedReports[rowId].grandTotal += item.total;
        
        if (Array.isArray(bankPayments)) {
          const names = bankPayments.map((p: any) => p.name).filter(Boolean);
          if (names.length > 0) {
            const currentNames = groupedReports[rowId].bankName ? groupedReports[rowId].bankName.split(', ') : [];
            groupedReports[rowId].bankName = Array.from(new Set([...currentNames, ...names])).join(', ');
          }
        }
      });

      return {
        reports: Object.values(groupedReports),
        catalog: catalogItems
      };
    } catch (e: any) {
      console.error("Sync Failure:", e);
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
