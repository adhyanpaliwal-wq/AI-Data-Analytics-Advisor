import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { DatasetProfile } from '../types/analytics';

interface DataExplorerSectionProps {
  profile: DatasetProfile;
}

const PAGE_SIZE = 20;

export function DataExplorerSection({ profile }: DataExplorerSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return profile.previewRows;
    return profile.previewRows.filter((row) =>
      Object.values(row).some((val) => val.toLowerCase().includes(q))
    );
  }, [profile.previewRows, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="p-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Dataset Records Preview</h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Showing {pageRows.length} of {filteredRows.length} previewed rows (total dataset:{' '}
            {profile.totalRows.toLocaleString()} rows × {profile.totalColumns} columns)
          </p>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search rows..."
            aria-label="Search rows"
            className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none w-56"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <th className="py-2.5 px-3 font-mono text-slate-400 w-12 text-right">#</th>
              {profile.columns.map((col) => (
                <th key={col.name} className="py-2.5 px-3 whitespace-nowrap">
                  {col.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pageRows.length === 0 ? (
              <tr>
                <td
                  colSpan={profile.columns.length + 1}
                  className="py-8 text-center text-slate-500"
                >
                  No records match "{searchQuery}".
                </td>
              </tr>
            ) : (
              pageRows.map((row, rIdx) => {
                const rowNum = (safePage - 1) * PAGE_SIZE + rIdx + 1;
                return (
                  <tr key={rowNum} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-400 text-right">
                      {rowNum}
                    </td>
                    {profile.columns.map((col) => {
                      const val = row[col.name] ?? '';
                      const isEmpty = val.trim() === '';
                      const isNum = col.category === 'numerical';
                      return (
                        <td
                          key={col.name}
                          className={`py-2 px-3 whitespace-nowrap max-w-[220px] truncate ${
                            isNum ? 'font-mono tabular-nums' : ''
                          } ${isEmpty ? 'text-red-500 italic' : 'text-slate-700'}`}
                          title={val}
                        >
                          {isEmpty ? 'missing' : val}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="px-6 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span className="tabular-nums">
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage === 1}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Prev
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage === totalPages}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
