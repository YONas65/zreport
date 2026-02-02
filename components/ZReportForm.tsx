
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { ZReport, ZReportItem, BankName, AppSettings, BankPayment, Product } from '../types.ts';
import { storageService } from '../services/storageService.ts';
import { Plus, Trash2, Save, X, Calculator, Building2, User, AlertCircle, Lock, Split, Hash, Loader2 } from 'lucide-react';

interface Props {
  catalog: Product[];
  existingReports: ZReport[];
  onSuccess: () => void;
  onCancel: () => void;
  editReport?: ZReport;
}

const ZReportForm: React.FC<Props> = ({ catalog, existingReports, onSuccess, onCancel, editReport }) => {
  const settings = useMemo(() => storageService.getSettings(), []);
  
  const urlParams = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return {
      branch: params.get('b'),
      cashiers: params.get('c')?.split(',').map(s => s.trim()).filter(Boolean) || []
    };
  }, []);

  const [formData, setFormData] = useState<Omit<ZReport, 'id' | 'items' | 'grandTotal' | 'createdAt' | 'cashAmount' | 'bankAmount' | 'posAmount' | 'bankName'>>({
    date: new Date().toISOString().split('T')[0],
    branch: urlParams.branch || (settings.lockBranch ? settings.defaultBranch : (settings.defaultBranch || '')),
    cashier: '',
    zNumber: '', 
    notes: ''
  });

  const [items, setItems] = useState<ZReportItem[]>([]);
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [activeRowCode, setActiveRowCode] = useState<string | null>(null);
  const itemInputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});

  const history = useMemo(() => {
    return {
      branches: Array.from(new Set(existingReports.map(r => String(r.branch)))).sort(),
      cashiers: urlParams.cashiers.length > 0 ? urlParams.cashiers : Array.from(new Set(existingReports.map(r => String(r.cashier)))).sort(),
      bankNames: Object.values(BankName).sort(),
      codes: Array.from(new Set(catalog.map(p => String(p.code).trim()))).sort()
    };
  }, [urlParams.cashiers, catalog, existingReports]);

  // Check for duplicates
  const getZNumberStatus = (zNo: string, currentItemId: string) => {
    if (!zNo) return null;
    const cleanZ = String(zNo).trim();
    
    // Check internal batch duplicates
    const internalDup = items.find(item => String(item.zNumber).trim() === cleanZ && item.id !== currentItemId);
    if (internalDup) return { type: 'error', message: 'Duplicate in current batch' };

    // Check cloud duplicates
    const cloudDup = existingReports.find(r => 
      (String(r.zNumber).trim() === cleanZ || r.items?.some(i => String(i.zNumber).trim() === cleanZ)) && 
      r.id !== editReport?.id
    );
    if (cloudDup) return { type: 'error', message: `Used on ${cloudDup.date} by ${cloudDup.cashier}` };

    return null;
  };

  const hasErrors = useMemo(() => {
    return items.some(item => !!getZNumberStatus(item.zNumber, item.id));
  }, [items, existingReports, editReport]);

  const filteredCatalogNames = useMemo(() => {
    let names: string[] = [];
    const searchCode = (activeRowCode || '').trim().toLowerCase();
    
    if (!searchCode) {
      names = catalog.map(p => p.name);
    } else {
      names = catalog
        .filter(p => String(p.code).trim().toLowerCase() === searchCode)
        .map(p => p.name);
    }
    // Force uniqueness in the dropdown list
    return Array.from(new Set(names)).sort();
  }, [catalog, activeRowCode]);

  useEffect(() => {
    if (editReport) {
      setFormData({
        date: editReport.date,
        branch: editReport.branch,
        cashier: editReport.cashier,
        zNumber: editReport.zNumber,
        notes: editReport.notes,
      });
      setItems(editReport.items);
    } else {
      const effectiveBranch = urlParams.branch || (settings.lockBranch ? settings.defaultBranch : formData.branch);
      if (effectiveBranch !== formData.branch) {
        setFormData(prev => ({ ...prev, branch: effectiveBranch }));
      }
      if (items.length === 0) addItem();
    }
  }, [editReport, settings, urlParams.branch]);

  useEffect(() => {
    if (pendingFocusId && itemInputRefs.current[pendingFocusId]) {
      itemInputRefs.current[pendingFocusId]?.focus();
      setPendingFocusId(null);
    }
  }, [items, pendingFocusId]);

  const addItem = () => {
    const id = Math.random().toString(36).substr(2, 9);
    setItems(prev => [...prev, {
      id, 
      zNumber: formData.zNumber,
      code: '', 
      name: '', 
      quantity: 1, 
      unitPrice: 0, 
      total: 0,
      cashAmount: 0, 
      bankAmount: 0, 
      posAmount: 0, 
      bankPayments: [{ id: Math.random().toString(36).substr(2, 9), amount: 0, name: 'CBE' }]
    }]);
    setPendingFocusId(id);
  };

  const removeItem = (id: string) => {
    setItems(items.filter(i => i.id !== id));
    delete itemInputRefs.current[id];
  };

  const updateItem = useCallback((id: string, field: keyof ZReportItem, value: any) => {
    setItems(prevItems => prevItems.map(item => {
      if (item.id === id) {
        let updatedItem = { ...item, [field]: value };
        
        if (field === 'code') {
          const stringCode = String(value).trim();
          setActiveRowCode(stringCode);
          
          const matches = catalog.filter(p => String(p.code).trim().toLowerCase() === stringCode.toLowerCase());
          // Auto-fill logic for unique products
          if (matches.length === 1) {
            updatedItem.name = matches[0].name;
            updatedItem.unitPrice = matches[0].unitPrice;
          } else if (matches.length > 1) {
            // Keep existing name if it still matches one of the options
            const stillMatches = matches.some(m => m.name.toLowerCase() === String(item.name).toLowerCase());
            if (!stillMatches) {
               updatedItem.name = '';
               updatedItem.unitPrice = 0;
            }
          }
        }

        if (field === 'name' && updatedItem.code) {
          const product = catalog.find(p => 
            String(p.code).trim().toLowerCase() === String(updatedItem.code).trim().toLowerCase() && 
            p.name.trim().toLowerCase() === String(value).trim().toLowerCase()
          );
          if (product) {
            updatedItem.unitPrice = product.unitPrice;
          }
        }

        if (field === 'quantity' || field === 'unitPrice' || field === 'code' || field === 'name') {
          updatedItem.total = Number(updatedItem.quantity) * Number(updatedItem.unitPrice);
          if (Number(updatedItem.cashAmount) === 0 && Number(updatedItem.bankAmount) === 0 && Number(updatedItem.posAmount) === 0) {
            updatedItem.cashAmount = updatedItem.total;
          }
        }
        return updatedItem;
      }
      return item;
    }));
  }, [catalog]);

  const updateBankPayment = (itemId: string, paymentId: string, field: keyof BankPayment, value: any) => {
    setItems(prev => prev.map(item => {
      if (item.id === itemId) {
        const updatedPayments = item.bankPayments.map(p => 
          p.id === paymentId ? { ...p, [field]: value } : p
        );
        const sumBank = updatedPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
        return { ...item, bankPayments: updatedPayments, bankAmount: sumBank };
      }
      return item;
    }));
  };

  const addBankSplit = (itemId: string) => {
    setItems(prev => prev.map(item => {
      if (item.id === itemId) {
        return {
          ...item,
          bankPayments: [...item.bankPayments, { id: Math.random().toString(36).substr(2, 9), amount: 0, name: 'CBE' }]
        };
      }
      return item;
    }));
  };

  const removeBankSplit = (itemId: string, paymentId: string) => {
    setItems(prev => prev.map(item => {
      if (item.id === itemId) {
        const updatedPayments = item.bankPayments.filter(p => p.id !== paymentId);
        if (updatedPayments.length === 0) {
          updatedPayments.push({ id: Math.random().toString(36).substr(2, 9), amount: 0, name: 'CBE' });
        }
        const sumBank = updatedPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
        return { ...item, bankPayments: updatedPayments, bankAmount: sumBank };
      }
      return item;
    }));
  };

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'Enter' && index === items.length - 1) {
      e.preventDefault();
      addItem();
    }
  };

  const reportTotals = useMemo(() => {
    return items.reduce((acc, item) => {
      const bankSum = item.bankPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
      return {
        cash: acc.cash + (Number(item.cashAmount) || 0),
        bank: acc.bank + bankSum,
        pos: acc.pos + (Number(item.posAmount) || 0),
        grand: acc.grand + (Number(item.total) || 0)
      };
    }, { cash: 0, bank: 0, pos: 0, grand: 0 });
  }, [items]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasErrors) {
      alert("Please fix the duplicate Z-Number errors before submitting.");
      return;
    }
    setIsSending(true);

    const primaryZ = items[0]?.zNumber || formData.zNumber;

    const finalReport: ZReport = {
      ...formData,
      zNumber: String(primaryZ),
      id: String(editReport?.id || Math.random().toString(36).substr(2, 9)),
      cashAmount: reportTotals.cash,
      bankAmount: reportTotals.bank,
      posAmount: reportTotals.pos,
      grandTotal: reportTotals.cash + reportTotals.bank + reportTotals.pos,
      bankName: '', 
      items: items.map(i => ({...i, zNumber: String(i.zNumber).trim(), code: String(i.code).trim()})),
      createdAt: editReport?.createdAt || new Date().toISOString()
    };

    try {
      await storageService.saveReport(finalReport);
      setTimeout(onSuccess, 800);
    } catch (err) {
      alert("Error saving to cloud. Please check your connection.");
      setIsSending(false);
    }
  };

  const inputClasses = "w-full bg-white rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all shadow-sm";
  const tableInputClasses = "w-full bg-white rounded border border-slate-300 px-2 py-1 text-sm text-slate-700 focus:ring-1 focus:ring-blue-500/30 focus:border-blue-500 outline-none transition-all";
  const disabledClasses = "bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed select-none shadow-none ring-0 focus:ring-0 focus:border-slate-200";

  const isBranchLocked = !!urlParams.branch || (settings.lockBranch && !!settings.defaultBranch);

  return (
    <div className="bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden max-w-7xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="bg-slate-50 p-4 flex justify-between items-center border-b border-slate-200">
        <h2 className="text-lg font-bold flex items-center gap-2 text-slate-800">
          <Calculator size={20} className="text-blue-600" />
          {editReport ? 'Edit Z-Report Batch' : 'Log New Z-Report Entry'}
        </h2>
        <button onClick={onCancel} className="text-slate-400 hover:text-slate-600 transition-colors p-1 hover:bg-white rounded-lg border border-transparent hover:border-slate-200">
          <X size={20} />
        </button>
      </div>

      {hasErrors && (
        <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3 text-red-700 text-xs font-bold animate-in fade-in duration-300">
          <AlertCircle size={16} className="shrink-0" />
          One or more Z-Numbers are already used in the database. Please use unique identifiers only.
        </div>
      )}

      <form onSubmit={handleSubmit} className="p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-slate-400">Date</label>
            <input type="date" required className={inputClasses} 
              value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
              Branch {isBranchLocked && <Lock size={8} className="text-blue-500" />}
            </label>
            <div className="relative">
              <Building2 size={14} className={`absolute left-3 top-3 ${isBranchLocked ? 'text-blue-300' : 'text-slate-400'}`} />
              <input 
                type="text" 
                list="branches" 
                required 
                disabled={isBranchLocked}
                placeholder="Branch name..." 
                className={`${inputClasses} pl-9 ${isBranchLocked ? disabledClasses : ''}`}
                value={formData.branch} 
                onChange={e => setFormData({ ...formData, branch: e.target.value })} 
              />
              <datalist id="branches">{history.branches.map(b => <option key={b} value={b} />)}</datalist>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-slate-400">Cashier</label>
            <div className="relative">
              <User size={14} className="absolute left-3 top-3 text-slate-400" />
              <input type="text" list="cashiers" required placeholder="Select or type name..." className={`${inputClasses} pl-9`}
                value={formData.cashier} onChange={e => setFormData({ ...formData, cashier: e.target.value })} />
              <datalist id="cashiers">{history.cashiers.map(c => <option key={c} value={c} />)}</datalist>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1"><Hash size={10} /> Default Z-Report # (Optional)</label>
            <input type="text" placeholder="Auto-fills new items" className={`${inputClasses} font-mono`}
              value={formData.zNumber} onChange={e => setFormData({ ...formData, zNumber: e.target.value })} />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-end">
            <h3 className="text-sm font-bold text-slate-800">Sales Itemization (Cloud Ledger)</h3>
            <button type="button" onClick={addItem} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all text-xs font-bold shadow-sm">
              <Plus size={14} /> Add Item
            </button>
          </div>
          
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left table-fixed min-w-[1200px]">
              <thead className="bg-slate-50 text-slate-500 text-[9px] uppercase font-black border-b border-slate-200">
                <tr>
                  <th className="px-2 py-3 w-40">Z-Report #</th>
                  <th className="px-2 py-3 w-28">Code</th>
                  <th className="px-4 py-3 w-44">Cloth Name</th>
                  <th className="px-2 py-3 w-16 text-center">Qty</th>
                  <th className="px-2 py-3 w-20 text-center">Price</th>
                  <th className="px-2 py-3 w-24 text-center bg-green-50/50">Cash</th>
                  <th className="px-2 py-3 w-64 text-center bg-blue-50/50">Bank Payments</th>
                  <th className="px-2 py-3 w-24 text-center bg-purple-50/50">POS</th>
                  <th className="px-4 py-3 w-28 text-right">Line Total</th>
                  <th className="px-2 py-3 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item, idx) => {
                  const cashVal = Number(item.cashAmount) || 0;
                  const bankVal = item.bankPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
                  const posVal = Number(item.posAmount) || 0;
                  const itemPaymentSum = cashVal + bankVal + posVal;
                  const itemTotal = Number(item.total) || 0;
                  const isMisaligned = Math.abs(itemPaymentSum - itemTotal) > 0.01;
                  const zStatus = getZNumberStatus(item.zNumber, item.id);

                  return (
                    <tr key={item.id} className={isMisaligned || zStatus ? 'bg-amber-50/20' : ''}>
                      <td className="px-2 py-2 align-top">
                         <input 
                            type="text" 
                            placeholder="Z-No..." 
                            required
                            className={`${tableInputClasses} font-mono font-bold ${zStatus ? 'border-red-500 ring-red-500/20 text-red-600' : 'text-blue-600'}`}
                            value={item.zNumber} 
                            onChange={e => updateItem(item.id, 'zNumber', e.target.value)} 
                          />
                          {zStatus && <div className="text-[8px] text-red-600 font-bold mt-1 leading-tight">{zStatus.message}</div>}
                      </td>
                      <td className="px-2 py-2 align-top">
                        <div className="relative">
                          <input 
                            type="text" 
                            list="catalog-codes" 
                            placeholder="Code..." 
                            className={`${tableInputClasses} font-mono uppercase text-[11px]`}
                            ref={el => { itemInputRefs.current[item.id] = el; }} 
                            value={item.code} 
                            onFocus={() => setActiveRowCode(String(item.code).trim() || null)}
                            onTouchStart={() => setActiveRowCode(String(item.code).trim() || null)}
                            onChange={e => updateItem(item.id, 'code', e.target.value)} 
                          />
                        </div>
                      </td>
                      <td className="px-4 py-2 align-top">
                        <input 
                          type="text" 
                          list="item-names" 
                          placeholder="Cloth name..." 
                          className={tableInputClasses}
                          value={item.name} 
                          onFocus={() => setActiveRowCode(String(item.code).trim() || null)}
                          onTouchStart={() => setActiveRowCode(String(item.code).trim() || null)}
                          onClick={() => setActiveRowCode(String(item.code).trim() || null)}
                          onChange={e => updateItem(item.id, 'name', e.target.value)} 
                        />
                      </td>
                      <td className="px-1 py-2 align-top"><input type="number" className={`${tableInputClasses} text-center`} value={item.quantity} onChange={e => updateItem(item.id, 'quantity', e.target.value)} /></td>
                      <td className="px-1 py-2 align-top"><input type="number" step="0.01" className={`${tableInputClasses} text-center`} value={item.unitPrice || ''} onChange={e => updateItem(item.id, 'unitPrice', e.target.value)} /></td>
                      <td className="px-1 py-2 align-top bg-green-50/10"><input type="number" step="0.01" className={`${tableInputClasses} text-center font-bold text-green-700`} value={item.cashAmount || ''} onChange={e => updateItem(item.id, 'cashAmount', e.target.value)} /></td>
                      
                      <td className="px-2 py-2 bg-blue-50/10 align-top">
                        <div className="space-y-1.5">
                          {item.bankPayments.map((payment) => (
                            <div key={payment.id} className="flex items-center gap-1 group/split">
                              <input type="number" step="0.01" placeholder="Amt" className={`${tableInputClasses} w-24 text-center font-bold text-blue-700`} 
                                value={payment.amount || ''} onChange={e => updateBankPayment(item.id, payment.id, 'amount', e.target.value)} />
                              <input type="text" list="bank-names" placeholder="Bank..." className={`${tableInputClasses} text-[10px] flex-1`} 
                                value={payment.name} onChange={e => updateBankPayment(item.id, payment.id, 'name', e.target.value)} />
                              <button type="button" tabIndex={-1} onClick={() => removeBankSplit(item.id, payment.id)} className={`p-1 text-slate-300 hover:text-red-500 ${item.bankPayments.length === 1 ? 'invisible' : ''}`}><X size={12} /></button>
                            </div>
                          ))}
                          <button type="button" onClick={() => addBankSplit(item.id)} className="flex items-center gap-1 text-[9px] font-bold text-blue-600 hover:text-blue-800 transition-colors px-1"><Split size={10} /> Split Payment</button>
                        </div>
                      </td>

                      <td className="px-1 py-2 align-top bg-purple-50/10"><input type="number" step="0.01" onKeyDown={(e) => handleKeyDown(e, idx)} className={`${tableInputClasses} text-center font-bold text-purple-700`} value={item.posAmount || ''} onChange={e => updateItem(item.id, 'posAmount', e.target.value)} /></td>
                      <td className="px-4 py-2 text-right align-top">
                        <div className={`text-sm font-mono font-bold ${isMisaligned ? 'text-amber-600' : 'text-slate-800'}`}>{itemTotal.toFixed(2)}</div>
                        {isMisaligned && <div className="text-[9px] text-amber-600 font-bold">Sum: {itemPaymentSum.toFixed(2)}</div>}
                      </td>
                      <td className="px-2 py-2 text-center align-top">
                        <button type="button" onClick={() => removeItem(item.id)} className="text-slate-200 hover:text-red-500 transition-colors"><Trash2 size={14} /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-slate-50 font-bold border-t border-slate-200">
                <tr className="text-sm">
                  <td colSpan={5} className="px-4 py-3 text-right text-slate-400 text-[10px] uppercase">Totals</td>
                  <td className="text-center text-green-600 font-mono">{reportTotals.cash.toFixed(2)}</td>
                  <td className="text-center text-blue-600 font-mono px-4">{reportTotals.bank.toFixed(2)}</td>
                  <td className="text-center text-purple-600 font-mono">{reportTotals.pos.toFixed(2)}</td>
                  <td className="px-4 py-3 text-right text-blue-700 font-mono">{(reportTotals.cash + reportTotals.bank + reportTotals.pos).toFixed(2)}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Notes</label>
          <textarea rows={2} className={inputClasses} placeholder="Explain discrepancies or specific split details..." value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} />
        </div>

        <div className="flex justify-end gap-3 pt-4">
          <button type="button" onClick={onCancel} className="px-6 py-2 text-slate-500 font-bold text-sm hover:bg-slate-100 rounded-lg transition-colors">Cancel</button>
          <button type="submit" disabled={isSending || hasErrors} className="px-8 py-2 bg-blue-600 text-white rounded-lg font-bold text-sm hover:bg-blue-700 shadow-md shadow-blue-500/20 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50 disabled:scale-100">
            {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save size={18} />}
            {editReport ? 'Update Z-Report' : 'Commit to Cloud'}
          </button>
        </div>
      </form>
      <datalist id="catalog-codes">{history.codes.map(c => <option key={`code-${c}`} value={c} />)}</datalist>
      <datalist id="item-names">{filteredCatalogNames.map(n => <option key={`name-${n}`} value={n} />)}</datalist>
      <datalist id="bank-names">{history.bankNames.map(n => <option key={`bank-${n}`} value={n} />)}</datalist>
    </div>
  );
};

export default ZReportForm;
