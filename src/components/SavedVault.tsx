import { useMemo, useState } from 'react';
import { Bookmark, Check, Copy, Download, Search, Trash2 } from 'lucide-react';
import type { SavedVaultItem, ToolId, VaultCategory } from '../types';
import { copyTextSafely } from '../utils/clipboard';

interface SavedVaultProps {
  items: SavedVaultItem[];
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onNavigateTool: (tool: ToolId) => void;
}

const CATEGORIES: ('All' | VaultCategory)[] = [
  'All',
  'Social Media',
  'Review Replies',
  'Lead Follow-Up',
  'Ads & Offers',
  'Staff SOPs',
  'AI Prompts',
  'Pricing & Profit',
];

export function SavedVault({
  items,
  onDelete,
  onClearAll,
  onNavigateTool,
}: SavedVaultProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | VaultCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchesCat = selectedCategory === 'All' || item.category === selectedCategory;
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [items, selectedCategory, searchQuery]);

  const handleCopy = async (item: SavedVaultItem) => {
    const ok = await copyTextSafely(item.content);
    if (ok) {
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1600);
    }
  };

  const handleExportMarkdown = () => {
    const markdown = filteredItems
      .map(
        (item) =>
          `## ${item.title}\nCategory: ${item.category} · Business: ${item.businessName} · Saved: ${new Date(item.createdAt).toLocaleDateString()}\n\n${item.content}\n\n---`
      )
      .join('\n\n');

    const blob = new Blob([`# BizPilot AI Saved Vault Export\n\n${markdown}`], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bizpilot-vault-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">Saved Vault</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Your bookmarked posts, customer review replies, outreach scripts, SOPs, and prompts stored locally.
          </p>
        </div>

        {items.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportMarkdown}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Markdown ({filteredItems.length})
            </button>
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-300 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 hover:border-red-400/50 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear Vault
            </button>
          </div>
        )}
      </div>

      {items.length > 0 && (
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#040b18]/80 border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto">
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved items..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition-all duration-200 ease-out"
            />
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="glass-card rounded-xl p-10 text-center max-w-2xl mx-auto">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-4">
            <Bookmark className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Your Saved Vault is empty
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-md mx-auto">
            Generate content in any of the AI tools and click Save on your favorite hooks, review replies, SOPs, or prompts to store them here.
          </p>
          <button
            type="button"
            onClick={() => onNavigateTool('social')}
            className="mt-5 inline-flex items-center px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Video-to-Viral Reels Engine
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="glass-card rounded-xl p-8 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            No saved items match your current filter. Try clearing the search box or choosing All.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map((item) => {
            const isCopied = copiedId === item.id;
            return (
              <article
                key={item.id}
                className="glass-card rounded-xl p-5 flex flex-col justify-between gap-4 animate-enter"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">
                          {item.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.businessName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {new Date(item.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50 mt-1">
                        {item.title}
                      </h3>
                      {item.subtitle && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                  </div>

                  <pre className="mt-3 text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap font-sans leading-relaxed max-h-60 overflow-y-auto border-t border-slate-200 dark:border-slate-800/80 pt-3">
                    {item.content}
                  </pre>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => handleCopy(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700/80 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Text
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label={`Delete ${item.title}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-300 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
