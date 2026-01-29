
import React from 'react';
import { ZReport, FilterState } from '../types.ts';
import { storageService } from '../services/storageService.ts';
import { Trash2, FileText, Download, Copy, CheckCircle2, AlertTriangle, CopyPlus } from 'lucide-react';

interface Props {
  reports: ZReport[];
  filters: FilterState;
  onEdit: (report: ZReport) => void;
  onDuplicate: (report: ZReport) => void;
  onRefresh: () => void;
}

const ZReportList: React.FC<Props> = ({ reports, filters, onEdit, onDuplicate, onRefresh }) => {
  const handleDelete = (id: string) => {
    if (confirm('Delete this Z-Report entry? This action cannot be undone.')) {
      storageService.deleteReport(id);
      onRefresh();
    }
  };

  const getDetailedReportText = (report: ZReport) => {
    const uniqueZs = Array.from(new Set(report.items.map(i => i.zNumber).filter(Boolean)));
    const zDisplay = uniqueZs.length > 0 ? uniqueZs.join(', ') : report.zNumber;

    let text = `*Z-REPORT SUMMARY*\n`;
    text += `Date: ${report.date}\n`;
    text += `Branch: ${report.branch}\n`;
    text += `Cashier: ${report.cashier}\n`;
    text += `Z-Numbers: ${zDisplay}\n`;
    text += `--------------------------\n`;
    text += `Cash: ${report.cashAmount.toFixed(2)}\n`;
    text += `Bank: ${report.bankAmount.toFixed(2)} (${report.bankName})\n`;
    text += `POS: ${report.posAmount.toFixed(2)}\n`;
    text += `TOTAL: ${report.grandTotal.toFixed(2)}\n`;
    return text;
  };

  const copySummary = (report: ZReport) => {
    const text = getDetailedReportText(report);
    navigator.clipboard.writeText(text).then(() => alert('Summary copied!'));
  };

  const handleExportCSV = (specificReport?: ZReport) => {
    const headers = ['Date', 'Branch', 'Cashier', 'Z-Numbers', 'Cash', 'Bank', 'Bank Name', 'POS', 'Grand Total', 'Balanced'];
    
    const reportsToExport = specificReport ? [specificReport] : reports;
    
    if (reportsToExport.length === 0) return;

    const rows = reportsToExport.map(r => {
      const uniqueZs = Array.from(new Set(r.items.map(i => i.zNumber).filter(Boolean)));
      const zDisplay = uniqueZs.length > 0 ? uniqueZs.join('; ') : r.zNumber;
      
      const itemTotal = r.items.reduce((s, i) => s + (Number(i.total) || 0), 0);
      const isBalanced = Math.abs(itemTotal - r.grandTotal) < 0.01 ? 'Yes' : 'No';
      return [
        r.date,
        `"${r.branch.replace(/"/g, '""')}"`,
        `"${r.cashier.replace(/"/g, '""')}"`,
        `"${zDisplay.replace(/"/g, '""')}"`,
        r.cashAmount.toFixed(2),
        r.bankAmount.toFixed(2),
        `"${r.bankName.replace(/"/g, '""')}"`,
        r.posAmount.toFixed(2),
        r.grandTotal.toFixed(2),
        isBalanced
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    
    const filename = specificReport 
      ? `z_batch_${specificReport.date}.csv`
      : `z_summary_batch_${new Date().toISOString().split('T')[0]}.csv`;
      
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center print:hidden">
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          Z-Report Summary Ledger 
          <span className="text-xs font-medium px-2 py-0.5 bg-slate-100 text-slate-500 rounded-full">{reports.length} Records</span>
        </h2>
        <button
          onClick={() => handleExportCSV()}
          disabled={reports.length === 0}
          className="flex items-center gap-2 px-4 py-2 bg-white text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-all shadow-sm font-semibold text-sm disabled:opacity-50"
        >
          <Download size={16} className="text-blue-600" /> Export All (CSV)
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 text-slate-500 text-[10px] uppercase font-bold tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-4 w-12 text-center">Stat</th>
                <th className="px-4 py-4">Date</th>
                <th className="px-4 py-4">Branch / Shop Name</th>
                <th className="px-4 py-4">Cashier Name</th>
                <th className="px-4 py-4">Z-Report Number(s)</th>
                <th className="px-4 py-4 text-right">Cash</th>
                <th className="px-4 py-4 text-right">Bank / POS</th>
                <th className="px-4 py-4 text-right bg-slate-100/50">Grand Total</th>
                <th className="px-4 py-4 text-center print:hidden">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reports.map((report) => {
                const itemTotal = report.items.reduce((s, i) => s + (Number(i.total) || 0), 0);
                const isBalanced = Math.abs(itemTotal - report.grandTotal) < 0.01;
                const uniqueZs = Array.from(new Set(report.items.map(i => i.zNumber).filter(Boolean)));

                return (
                  <tr key={report.id} className="hover:bg-slate-50/80 transition-colors group">
                    <td className="px-4 py-4 text-center">
                      {isBalanced ? (
                        <CheckCircle2 size={16} className="text-green-500 mx-auto" />
                      ) : (
                        <AlertTriangle size={16} className="text-amber-500 mx-auto" />
                      )}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm font-medium text-slate-600">{report.date}</td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm font-bold text-slate-800">{report.branch}</td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-slate-600">{report.cashier}</td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-1">
                        {uniqueZs.length > 0 ? (
                          uniqueZs.map(z => (
                            <span key={z} className="font-mono text-[10px] bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded border border-blue-100">{z}</span>
                          ))
                        ) : (
                          <span className="font-mono text-[10px] bg-slate-50 text-slate-400 px-1.5 py-0.5 rounded border border-slate-100 italic">None</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right font-mono text-sm text-green-700 font-semibold">{report.cashAmount.toFixed(2)}</td>
                    <td className="px-4 py-4 text-right whitespace-nowrap">
                      <div className="text-xs font-mono text-slate-600">B: {report.bankAmount.toFixed(2)}</div>
                      <div className="text-xs font-mono text-slate-400">P: {report.posAmount.toFixed(2)}</div>
                    </td>
                    <td className="px-4 py-4 text-right bg-slate-50 group-hover:bg-blue-50/30 transition-colors">
                      <div className="text-sm font-bold text-slate-900 font-mono">{report.grandTotal.toFixed(2)}</div>
                    </td>
                    <td className="px-4 py-4 text-center print:hidden">
                      <div className="flex justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => handleExportCSV(report)} className="p-1.5 text-slate-400 hover:text-green-600 rounded" title="Download CSV"><Download size={14} /></button>
                        <button onClick={() => copySummary(report)} className="p-1.5 text-slate-400 hover:text-blue-600 rounded" title="Copy Text"><Copy size={14} /></button>
                        <button onClick={() => onDuplicate(report)} className="p-1.5 text-slate-400 hover:text-blue-600 rounded" title="Duplicate as Template"><CopyPlus size={14} /></button>
                        <button onClick={() => handleDelete(report.id)} className="p-1.5 text-slate-400 hover:text-red-600 rounded" title="Delete Entry"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {reports.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-6 py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-2">
                      <FileText size={48} strokeWidth={1} className="opacity-20" />
                      <p className="text-sm font-medium uppercase tracking-widest">No Records Found</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ZReportList;
