
export enum BankName {
  CBE = 'CBE',
  AWASH = 'Awash',
  ADDIS = 'Addis',
  OTHER = 'Other'
}

export interface BankPayment {
  id: string;
  amount: number;
  name: string;
}

export interface Product {
  code: string;
  name: string;
  unitPrice: number;
}

export interface ZReportItem {
  id: string;
  zNumber: string; // Moved from global report to per-item
  code?: string;
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
  cashAmount: number;
  bankAmount: number;
  posAmount: number;
  bankName?: string;
  bankPayments: BankPayment[];
}

export interface ZReport {
  id: string;
  date: string;
  branch: string;
  cashier: string;
  zNumber: string; // Kept as primary/summary Z-number
  cashAmount: number;
  bankAmount: number;
  bankName: string; 
  posAmount: number;
  grandTotal: number;
  notes: string;
  items: ZReportItem[];
  createdAt: string;
}

export interface AppSettings {
  managerEmail: string;
  webhookUrl: string;
  autoSendWebhook: boolean;
  promptEmailOnSave: boolean;
  defaultBranch: string;
  lockBranch: boolean;
}

export interface FilterState {
  startDate: string;
  endDate: string;
  branch: string;
  cashier: string;
  paymentType: 'All' | 'Cash' | 'Bank' | 'POS';
}
