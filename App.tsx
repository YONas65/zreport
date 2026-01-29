
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ZReport, FilterState, AppSettings, Product } from './types.ts';
import { storageService } from './services/storageService.ts';
import { getAIInsights } from './services/geminiService.ts';
import ZReportForm from './components/ZReportForm.tsx';
import ZReportList from './components/ZReportList.tsx';
import Filters from './components/Filters.tsx';
import { LayoutDashboard, PlusCircle, Plus, RefreshCw, Sparkles, Database, Download, Upload, Settings, X, Package, Trash2 } from 'lucide-react';

const App: React.FC = () => {
  const [view, setView] = useState<'list' | 'form'>('list');
  const [reports, setReports] = useState<ZReport[]>([]);
  const [editingReport, setEditingReport] = useState<ZReport | undefined>(undefined);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(storageService.getSettings());
  const [catalog, setCatalog] = useState<Product[]>(storageService.getProducts());
  const [filters, setFilters] = useState<FilterState>({
    startDate: '', endDate: '', branch: '', cashier: '', paymentType: 'All'
  });
  const [aiInsight, setAiInsight] = useState<string>('');
  const [isInsightLoading, setIsInsightLoading] = useState(false);

  // Catalog Edit State
  const [newProduct, setNewProduct] = useState<Product>({ code: '', name: '', unitPrice: 0 });

  const loadReports = useCallback(() => {
    const data = storageService.getReports();
    setReports(data.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
  }, []);

  useEffect(() => { 
    loadReports(); 
    const params = new URLSearchParams(window.location.search);
    if (params.get('b') || params.get('c')) setView('form');
  }, [loadReports]);

  const filteredReports = useMemo(() => {
    return reports.filter(report => {
      const reportDate = new Date(report.date);
      const start = filters.startDate ? new Date(filters.startDate) : null;
      const end = filters.endDate ? new Date(filters.endDate) : null;
      const dateMatch = (!start || reportDate >= start) && (!end || reportDate <= end);
      const branchMatch = !filters.branch || report.branch.toLowerCase().includes(filters.branch.toLowerCase());
      const cashierMatch = !filters.cashier || report.cashier.toLowerCase().includes(filters.cashier.toLowerCase());
      let typeMatch = true;
      if (filters.paymentType === 'Cash') typeMatch = Number(report.cashAmount) > 0;
      else if (filters.paymentType === 'Bank') typeMatch = Number(report.bankAmount) > 0;
      else if (filters.paymentType === 'POS') typeMatch = Number(report.posAmount) > 0;
      return dateMatch && branchMatch && cashierMatch && typeMatch;
    });
  }, [reports, filters]);

  const addProductToCatalog = () => {
    if (!newProduct.code || !newProduct.name) return;
    const updated = [...catalog, newProduct];
    setCatalog(updated);
    storageService.saveProducts(updated);
    setNewProduct({ code: '', name: '', unitPrice: 0 });
  };

  const removeProductFromCatalog = (code: string, name: string) => {
    const updated = catalog.filter(p => !(p.code === code && p.name === name));
    setCatalog(updated);
    storageService.saveProducts(updated);
  };

  const backupData = () => {
    const data = JSON.stringify({ reports, catalog, settings });
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `z_manager_full_backup_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
  };

  const restoreData = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e: any) => {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (re) => {
        try {
          const data = JSON.parse(re.target?.result as string);
          if (data.reports) {
            storageService.saveReports(data.reports); // Use a new helper or manual set
            if (data.catalog) {
              storageService.saveProducts(data.catalog);
              setCatalog(data.catalog);
            }
            if (data.settings) {
              storageService.saveSettings(data.settings);
              setSettings(data.settings);
            }
            loadReports();
            alert('Full system restore successful!');
          }
        } catch (err) { alert('Invalid backup file.'); }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  const catalogInputClasses = "px-3 py-2 bg-white rounded-lg border border-slate-300 text-sm text-slate-700 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all shadow-sm";

  return (
    <div className="min-h-screen pb-12 bg-slate-50 text-slate-900">
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-50 print:hidden">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 p-1.5 rounded-lg text-white shadow-lg shadow-blue-500/20"><LayoutDashboard size={20} /></div>
            <span className="text-lg font-black tracking-tight text-slate-800 uppercase">Z-Manager <span className="text-blue-600 italic">Pro</span></span>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => setShowSettings(true)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all" title="Settings">
              <Settings size={20} />
            </button>
            <button onClick={() => { setEditingReport(undefined); setView(view === 'list' ? 'form' : 'list'); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-sm transition-all shadow-sm ${view === 'list' ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-white text-slate-600 border border-slate-200'}`}>
              {view === 'list' ? <><PlusCircle size={18} /> New Entry</> : 'Dashboard'}
            </button>
          </div>
        </div>
      </nav>

      {showSettings && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2"><Settings size={20} className="text-blue-500" /> System Control Center</h3>
              <button onClick={() => setShowSettings(false)} className="text-slate-400 hover:text-slate-600 transition-colors"><X size={20} /></button>
            </div>
            
            <div className="p-6 space-y-8 max-h-[85vh] overflow-y-auto">
              <div className="space-y-4">
                <div className="pb-2 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-blue-600 flex items-center gap-1.5"><Package size={14} /> Product Catalog (Code Mappings)</span>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Code</label>
                    <input type="text" placeholder="e.g. S1" className={`${catalogInputClasses} w-full font-mono uppercase`}
                      value={newProduct.code} onChange={e => setNewProduct({...newProduct, code: e.target.value.toUpperCase()})} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Cloth Name</label>
                    <input type="text" placeholder="Item Name" className={`${catalogInputClasses} w-full`}
                      value={newProduct.name} onChange={e => setNewProduct({...newProduct, name: e.target.value})} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Price</label>
                    <div className="flex gap-2">
                      <input type="number" placeholder="0.00" className={`${catalogInputClasses} flex-1`}
                        value={newProduct.unitPrice || ''} onChange={e => setNewProduct({...newProduct, unitPrice: Number(e.target.value)})} />
                      <button type="button" onClick={addProductToCatalog} className="px-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all shadow-md active:scale-95">
                        <Plus size={18} />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="max-h-60 overflow-y-auto border border-slate-100 rounded-xl divide-y divide-slate-50 shadow-inner">
                  {catalog.length === 0 ? (
                    <p className="p-8 text-center text-slate-400 text-xs italic">No items in catalog. Add codes above to enable auto-fill in forms.</p>
                  ) : (
                    catalog.map((p, idx) => (
                      <div key={`${p.code}-${p.name}-${idx}`} className="flex items-center justify-between p-3 hover:bg-slate-50 group transition-colors">
                        <div className="flex items-center gap-4">
                          <span className="font-mono font-black text-blue-600 text-xs bg-blue-50 px-2 py-1 rounded border border-blue-100 min-w-[40px] text-center">{p.code}</span>
                          <span className="text-slate-700 text-sm font-medium">{p.name}</span>
                          <span className="text-slate-400 text-[10px] font-mono bg-slate-100 px-1.5 py-0.5 rounded">${p.unitPrice.toFixed(2)}</span>
                        </div>
                        <button onClick={() => removeProductFromCatalog(p.code, p.name)} className="opacity-0 group-hover:opacity-100 p-2 text-slate-300 hover:text-red-500 transition-all">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
              
              <div className="pt-4 flex justify-end">
                 <button onClick={() => setShowSettings(false)} className="px-8 py-2 bg-slate-900 text-white rounded-lg font-bold text-sm hover:bg-slate-800 transition-all shadow-lg active:scale-95">Done</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <main className="container mx-auto px-4 pt-6 max-w-7xl">
        {view === 'list' ? (
          <div className="space-y-6">
            <Filters filters={filters} setFilters={setFilters} />

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm print:hidden">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2 font-black text-xs uppercase text-slate-500"><Sparkles size={16} className="text-blue-500" /> AI Insights</div>
                <button onClick={() => { setIsInsightLoading(true); getAIInsights(filteredReports).then(setAiInsight).finally(() => setIsInsightLoading(false)); }}
                  disabled={isInsightLoading} className="p-2 hover:bg-slate-50 rounded-lg transition-all text-slate-400 disabled:opacity-50">
                  <RefreshCw size={16} className={isInsightLoading ? 'animate-spin' : ''} />
                </button>
              </div>
              {aiInsight ? (
                <div className="text-xs text-slate-600 bg-slate-50 rounded-xl p-4 leading-relaxed whitespace-pre-line border border-slate-100">{aiInsight}</div>
              ) : (
                <div className="text-xs text-slate-400 italic text-center py-4">Click the refresh icon for automated analysis of these filtered records.</div>
              )}
            </div>

            <ZReportList 
              reports={filteredReports} 
              filters={filters} 
              onEdit={(r) => { /* Feature disabled to prevent tampering */ }} 
              onDuplicate={(r) => { 
                setEditingReport({...r, id: '', zNumber: '', createdAt: new Date().toISOString()}); 
                setView('form'); 
              }} 
              onRefresh={loadReports} 
            />
            
            <div className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-center gap-4 print:hidden">
              <div className="flex items-center gap-2 text-slate-400 text-[10px] font-bold uppercase"><Database size={14} /> System Continuity</div>
              <div className="flex gap-2">
                <button onClick={backupData} className="flex items-center gap-2 px-3 py-1.5 text-[10px] font-bold text-slate-500 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-all"><Download size={12} /> Backup System</button>
                <button onClick={restoreData} className="flex items-center gap-2 px-3 py-1.5 text-[10px] font-bold text-slate-500 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-all"><Upload size={12} /> Restore System</button>
              </div>
            </div>
          </div>
        ) : (
          <ZReportForm 
            catalog={catalog}
            onSuccess={() => { loadReports(); setView('list'); setEditingReport(undefined); }} 
            onCancel={() => { setView('list'); setEditingReport(undefined); }} 
            editReport={editingReport} 
          />
        )}
      </main>
      
      <footer className="mt-12 text-center text-slate-300 text-[10px] font-bold uppercase tracking-[0.2em] print:hidden">
        &copy; {new Date().getFullYear()} Z-Manager Pro System
      </footer>
    </div>
  );
};

export default App;
