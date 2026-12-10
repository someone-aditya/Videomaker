import { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, PauseCircle, PlayCircle, Trash2 } from 'lucide-react';
import type { ScheduledPost } from '../types/studio';

interface SchedulerAnalyticsViewProps {
  schedules: ScheduledPost[];
  onTogglePostStatus: (
    post: ScheduledPost,
    nextStatus: 'scheduled' | 'published' | 'paused'
  ) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
}

export function SchedulerAnalyticsView({
  schedules,
  onTogglePostStatus,
  onDeletePost,
}: SchedulerAnalyticsViewProps) {
  const [platformFilter, setPlatformFilter] = useState<'all' | 'youtube' | 'tiktok' | 'instagram'>(
    'all'
  );

  const filtered = useMemo(
    () =>
      schedules.filter(
        (s) => platformFilter === 'all' || s.platform === platformFilter
      ),
    [schedules, platformFilter]
  );

  const totals = useMemo(() => {
    const published = schedules.filter((s) => s.status === 'published');
    const views = schedules.reduce((acc, s) => acc + (s.metrics?.views || 0), 0);
    const shares = schedules.reduce((acc, s) => acc + (s.metrics?.shares || 0), 0);
    const avgRet =
      published.length > 0
        ? Math.round(
            published.reduce((acc, s) => acc + (s.metrics?.avgRetentionPct || 0), 0) /
              published.length
          )
        : 0;
    return {
      totalScheduled: schedules.filter((s) => s.status === 'scheduled').length,
      totalPublished: published.length,
      views,
      shares,
      avgRet,
    };
  }, [schedules]);

  const platformBreakdown = useMemo(() => {
    const platforms = ['youtube', 'tiktok', 'instagram'] as const;
    return platforms.map((p) => {
      const items = schedules.filter((s) => s.platform === p);
      const views = items.reduce((acc, s) => acc + (s.metrics?.views || 0), 0);
      return { platform: p, count: items.length, views };
    });
  }, [schedules]);

  const maxPlatformViews = Math.max(1, ...platformBreakdown.map((p) => p.views));

  return (
    <div className="space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-50">
            Automated Schedule & Performance Analytics
          </h2>
          <p className="text-sm text-zinc-400 max-w-2xl">
            Manage upcoming drops across YouTube, TikTok, and Instagram Reels, trigger instant publishes, and inspect cross-platform retention.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-xl w-fit">
          {(
            [
              ['all', 'All Feeds'],
              ['youtube', 'YouTube'],
              ['tiktok', 'TikTok'],
              ['instagram', 'Instagram'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPlatformFilter(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                platformFilter === id
                  ? 'bg-zinc-800 text-amber-300'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip (Tabular Numerals) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-zinc-800 rounded-2xl divide-y lg:divide-y-0 lg:divide-x divide-zinc-800 bg-zinc-900/40">
        <div className="p-6 space-y-1">
          <p className="text-xs text-zinc-400">Queued Drops</p>
          <p className="font-mono text-2xl font-semibold text-zinc-50 tabular-nums">
            {totals.totalScheduled}
          </p>
        </div>
        <div className="p-6 space-y-1">
          <p className="text-xs text-zinc-400">Published Episodes</p>
          <p className="font-mono text-2xl font-semibold text-zinc-50 tabular-nums">
            {totals.totalPublished}
          </p>
        </div>
        <div className="p-6 space-y-1">
          <p className="text-xs text-zinc-400">Cumulative Views</p>
          <p className="font-mono text-2xl font-semibold text-amber-400 tabular-nums">
            {totals.views.toLocaleString()}
          </p>
        </div>
        <div className="p-6 space-y-1">
          <p className="text-xs text-zinc-400">Average Retention</p>
          <p className="font-mono text-2xl font-semibold text-zinc-50 tabular-nums">
            {totals.avgRet}%
          </p>
        </div>
      </div>

      {/* Platform Breakdown Chart */}
      <div className="border border-zinc-800 bg-zinc-900/40 rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-zinc-100">
            Reach by Social Platform
          </h3>
          <span className="text-xs font-mono text-zinc-400">
            {totals.shares.toLocaleString()} total shares
          </span>
        </div>

        <div className="space-y-4">
          {platformBreakdown.map((item) => {
            const pct = Math.round((item.views / maxPlatformViews) * 100);
            return (
              <div key={item.platform} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="capitalize font-medium text-zinc-200">
                    {item.platform} · {item.count} posts
                  </span>
                  <span className="font-mono text-zinc-400 tabular-nums">
                    {item.views.toLocaleString()} views
                  </span>
                </div>
                <div className="h-2.5 bg-zinc-950 border border-zinc-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400 rounded-full transition-all duration-300"
                    style={{ width: `${Math.max(item.count > 0 ? 6 : 0, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Publishing Queue Table */}
      <div className="border border-zinc-800 bg-zinc-900/40 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-zinc-100">
            Publishing Queue
          </h3>
          <span className="text-xs font-mono text-zinc-400">{filtered.length} entries</span>
        </div>

        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Calendar className="w-8 h-8 text-zinc-600 mx-auto" />
            <p className="text-sm text-zinc-300">No scheduled posts in this feed yet.</p>
            <p className="text-xs text-zinc-500">
              Queue a video from the Video Studio or auto-schedule a multi-episode series in AI Director Chat.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-800 text-zinc-400 font-mono">
                <tr>
                  <th className="py-3 px-6 font-medium">Video</th>
                  <th className="py-3 px-4 font-medium">Feed</th>
                  <th className="py-3 px-4 font-medium">Scheduled Time</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Views</th>
                  <th className="py-3 px-4 font-medium text-right">Retention</th>
                  <th className="py-3 px-6 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {filtered.map((post) => (
                  <tr key={post.id} className="hover:bg-zinc-900/60 transition-colors">
                    <td className="py-3.5 px-6 font-medium text-zinc-100 max-w-[240px] truncate">
                      {post.videoTitle}
                    </td>
                    <td className="py-3.5 px-4 text-zinc-300 capitalize">
                      {post.platform} · {post.format}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-zinc-400 tabular-nums whitespace-nowrap">
                      {new Date(post.scheduledFor).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 font-medium capitalize ${
                          post.status === 'published'
                            ? 'text-emerald-400'
                            : post.status === 'scheduled'
                              ? 'text-amber-300'
                              : 'text-zinc-400'
                        }`}
                      >
                        {post.status === 'published' && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {post.status === 'scheduled' && <PlayCircle className="w-3.5 h-3.5" />}
                        {post.status === 'paused' && <PauseCircle className="w-3.5 h-3.5" />}
                        {post.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-right text-zinc-200 tabular-nums">
                      {(post.metrics?.views || 0).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-right text-zinc-200 tabular-nums">
                      {post.metrics?.avgRetentionPct || 0}%
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {post.status !== 'published' && (
                          <button
                            type="button"
                            onClick={() => onTogglePostStatus(post, 'published')}
                            className="px-2.5 py-1 text-[11px] font-semibold bg-amber-400 text-zinc-950 rounded hover:bg-amber-300 cursor-pointer"
                          >
                            Publish Now
                          </button>
                        )}
                        {post.status === 'scheduled' && (
                          <button
                            type="button"
                            onClick={() => onTogglePostStatus(post, 'paused')}
                            className="px-2.5 py-1 text-[11px] border border-zinc-700 text-zinc-300 rounded hover:border-zinc-500 cursor-pointer"
                          >
                            Pause
                          </button>
                        )}
                        {post.status === 'paused' && (
                          <button
                            type="button"
                            onClick={() => onTogglePostStatus(post, 'scheduled')}
                            className="px-2.5 py-1 text-[11px] border border-zinc-700 text-zinc-300 rounded hover:border-zinc-500 cursor-pointer"
                          >
                            Resume
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeletePost(post.id)}
                          aria-label={`Delete ${post.videoTitle}`}
                          className="text-zinc-500 hover:text-red-400 ml-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
