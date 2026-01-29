
import React from 'react';
import { FilterState } from '../types.ts';
import { Search, Filter } from 'lucide-react';

interface Props {
  filters: FilterState;
  setFilters: (filters: FilterState) => void;
}

const Filters: React.FC<Props> = ({ filters, setFilters }) => {
  const filterInputClasses = "w-full bg-white pl-3 pr-2 pt-5 pb-2 rounded-lg border border-slate-300 text-sm text-slate-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none transition-all shadow-sm";
  const iconInputClasses = "w-full bg-white pl-9 pr-3 pt-5 pb-2 rounded-lg border border-slate-300 text-sm text-slate-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none transition-all shadow-sm";

  return (
    <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6">
      <div className="flex items-center gap-2 mb-4 text-slate-500 text-sm font-semibold uppercase tracking-wider">
        <Filter size={16} /> Filters
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="relative">
          <label className="block text-[10px] font-bold uppercase text-slate-400 absolute left-3 top-1 pointer-events-none z-10">Start Date</label>
          <input
            type="date"
            className={filterInputClasses}
            value={filters.startDate}
            onChange={e => setFilters({ ...filters, startDate: e.target.value })}
          />
        </div>
        <div className="relative">
          <label className="block text-[10px] font-bold uppercase text-slate-400 absolute left-3 top-1 pointer-events-none z-10">End Date</label>
          <input
            type="date"
            className={filterInputClasses}
            value={filters.endDate}
            onChange={e => setFilters({ ...filters, endDate: e.target.value })}
          />
        </div>
        <div className="relative">
          <label className="block text-[10px] font-bold uppercase text-slate-400 absolute left-9 top-1 pointer-events-none z-10">Branch</label>
          <Search size={14} className="absolute left-3 top-[calc(50%+4px)] -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search branch..."
            className={iconInputClasses}
            value={filters.branch}
            onChange={e => setFilters({ ...filters, branch: e.target.value })}
          />
        </div>
        <div className="relative">
          <label className="block text-[10px] font-bold uppercase text-slate-400 absolute left-9 top-1 pointer-events-none z-10">Cashier</label>
          <Search size={14} className="absolute left-3 top-[calc(50%+4px)] -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search cashier..."
            className={iconInputClasses}
            value={filters.cashier}
            onChange={e => setFilters({ ...filters, cashier: e.target.value })}
          />
        </div>
        <div className="relative">
          <label className="block text-[10px] font-bold uppercase text-slate-400 absolute left-3 top-1 pointer-events-none z-10">Payment</label>
          <select
            className={`${filterInputClasses} appearance-none`}
            value={filters.paymentType}
            onChange={e => setFilters({ ...filters, paymentType: e.target.value as any })}
          >
            <option value="All">All Types</option>
            <option value="Cash">Cash Only</option>
            <option value="Bank">Bank Only</option>
            <option value="POS">POS Only</option>
          </select>
        </div>
      </div>
    </div>
  );
};

export default Filters;
