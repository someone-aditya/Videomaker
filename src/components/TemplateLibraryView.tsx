import { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { TEMPLATES, type TemplateItem } from '../types/studio';

interface TemplateLibraryViewProps {
  onUseTemplate: (template: TemplateItem) => void;
}

export function TemplateLibraryView({ onUseTemplate }: TemplateLibraryViewProps) {
  const [filter, setFilter] = useState<string>('all');
  const [queryText, setQueryText] = useState('');

  const filtered = useMemo(() => {
    return TEMPLATES.filter((t) => {
      const matchesFilter =
        filter === 'all' ||
        (filter === 'shorts' && t.aspectRatio === '9:16') ||
        (filter === 'landscape' && t.aspectRatio === '16:9') ||
        t.style === filter;
      const matchesSearch =
        !queryText.trim() ||
        t.title.toLowerCase().includes(queryText.toLowerCase()) ||
        t.category.toLowerCase().includes(queryText.toLowerCase()) ||
        t.prompt.toLowerCase().includes(queryText.toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [filter, queryText]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-50">
            Template Library
          </h2>
          <p className="text-sm text-zinc-400 max-w-2xl">
            Start with proven hooks and pacing structures for Shorts, stickman explainers, animated stories, and documentary essays.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search templates..."
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
          />
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-xl w-fit">
        {[
          ['all', 'All Formats'],
          ['3d', '3D Cinema'],
          ['shorts', 'Shorts 9:16'],
          ['landscape', '16:9 Widescreen'],
          ['stickman', 'Stickman'],
          ['animated', 'Animated'],
          ['realistic', 'Realistic'],
          ['motion', 'Motion'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === id
                ? 'bg-zinc-800 text-amber-300'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="border border-zinc-800 rounded-2xl p-12 text-center space-y-3">
          <p className="text-sm text-zinc-300">No templates match your current filter.</p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setQueryText('');
            }}
            className="px-4 py-2 text-xs font-semibold bg-amber-400 text-zinc-950 rounded-lg cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((tpl) => (
            <div
              key={tpl.id}
              className="border border-zinc-800 bg-zinc-900/50 rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[16/9] bg-zinc-950 relative overflow-hidden">
                  {tpl.previewImage ? (
                    <img
                      src={tpl.previewImage}
                      alt={tpl.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-zinc-900 to-zinc-950" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                </div>

                <div className="p-5 space-y-3">
                  <p className="text-xs font-mono text-zinc-400">
                    {tpl.category} · {tpl.aspectRatio} · {tpl.durationSec}s ·{' '}
                    {tpl.resolution.toUpperCase()}
                  </p>
                  <h3 className="font-display text-lg font-bold text-zinc-100">
                    {tpl.title}
                  </h3>
                  <p className="text-xs text-zinc-400 leading-relaxed line-clamp-3">
                    {tpl.prompt}
                  </p>
                  <p className="text-xs italic text-amber-300/90">
                    Hook: “{tpl.hookExample}”
                  </p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-2">
                <button
                  type="button"
                  onClick={() => onUseTemplate(tpl)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-amber-400 text-zinc-950 rounded-lg hover:bg-amber-300 transition-colors cursor-pointer"
                >
                  Use Template in Studio
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
