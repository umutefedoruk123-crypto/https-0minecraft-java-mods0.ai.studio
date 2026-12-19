import { useState } from 'react';
import { Bookmark, Box, Download, Layers, Palette, Sparkles } from 'lucide-react';
import type { ProjectType, SearchHit } from '../types/minecraft';
import {
  formatDateTr,
  formatNumberTr,
  getCategoryLabel,
  getProjectTypeLabel,
} from '../services/modrinth';

interface ProjectCardProps {
  project: Pick<
    SearchHit,
    | 'project_id'
    | 'project_type'
    | 'slug'
    | 'author'
    | 'title'
    | 'description'
    | 'categories'
    | 'versions'
    | 'downloads'
    | 'icon_url'
    | 'date_modified'
  >;
  isSaved: boolean;
  activeVersion: string | null;
  onOpen: (projectId: string, initialTab?: 'versions' | 'overview') => void;
  onToggleSave: (project: ProjectCardProps['project']) => void;
}

function TypeFallbackIcon({ type }: { type: ProjectType }) {
  switch (type) {
    case 'mod':
      return <Box className="h-6 w-6 text-emerald-400/80" aria-hidden="true" />;
    case 'shader':
      return <Sparkles className="h-6 w-6 text-amber-300/80" aria-hidden="true" />;
    case 'resourcepack':
      return <Palette className="h-6 w-6 text-sky-300/80" aria-hidden="true" />;
    case 'modpack':
      return <Layers className="h-6 w-6 text-violet-300/80" aria-hidden="true" />;
  }
}

export default function ProjectCard({
  project,
  isSaved,
  activeVersion,
  onOpen,
  onToggleSave,
}: ProjectCardProps) {
  const [imgError, setImgError] = useState(false);

  const supportsActiveVersion = Boolean(
    activeVersion && project.versions?.includes(activeVersion)
  );

  // Pick up to 2 concise non-loader category labels as unboxed metadata text
  const loaderSet = new Set(['fabric', 'forge', 'neoforge', 'quilt', 'iris', 'optifine', 'canvas', 'vanilla', 'minecraft']);
  const primaryCategories = (project.categories || [])
    .filter((c) => !loaderSet.has(c.toLowerCase()))
    .slice(0, 2)
    .map(getCategoryLabel);

  return (
    <article
      className="group relative flex flex-col justify-between rounded-xl border border-white/8 bg-[#12171F] p-4 transition-colors duration-150 hover:border-white/16 hover:bg-[#161C26]"
    >
      <div>
        {/* Top row: Icon + Title/Meta + Bookmark */}
        <div className="flex items-start gap-3.5">
          <button
            type="button"
            onClick={() => onOpen(project.project_id, 'versions')}
            className="flex h-13 w-13 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-[#0B0E13] focus-visible:outline-2 focus-visible:outline-emerald-400"
            aria-label={`${project.title} ayrıntılarını aç`}
          >
            {project.icon_url && !imgError ? (
              <img
                src={project.icon_url}
                alt={project.title}
                referrerPolicy="no-referrer"
                loading="lazy"
                onError={() => setImgError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <TypeFallbackIcon type={project.project_type} />
            )}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={() => onOpen(project.project_id, 'versions')}
                className="truncate text-left text-[15px] font-semibold text-white transition-colors group-hover:text-emerald-300 focus-visible:outline-2 focus-visible:outline-emerald-400"
              >
                {project.title}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSave(project);
                }}
                aria-label={isSaved ? 'Kaydedilenlerden çıkar' : 'Kaydet'}
                title={isSaved ? 'Kaydedilenlerden çıkar' : 'Kaydet'}
                className={`-mt-0.5 -mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors ${
                  isSaved
                    ? 'text-emerald-400 hover:bg-emerald-500/10'
                    : 'text-slate-500 hover:bg-white/6 hover:text-slate-200'
                }`}
              >
                <Bookmark
                  className="h-4 w-4"
                  fill={isSaved ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
              </button>
            </div>

            {/* Clean unboxed inline metadata — no pill soup */}
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-400">
              <span>{getProjectTypeLabel(project.project_type)}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{project.author}</span>
              {primaryCategories.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate text-slate-500">
                    {primaryCategories.join(', ')}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Description */}
        <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-slate-300">
          {project.description}
        </p>
      </div>

      {/* Bottom hairline + tabular stats + direct version action */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/6 pt-3">
        <div className="flex min-w-0 items-center gap-x-2 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-300">
            <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            {formatNumberTr(project.downloads)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="hidden truncate sm:inline">
            {formatDateTr(project.date_modified)}
          </span>
          {supportsActiveVersion && activeVersion && (
            <>
              <span className="hidden sm:inline" aria-hidden="true">·</span>
              <span className="font-mono text-emerald-400">{activeVersion}</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpen(project.project_id, 'versions')}
          className="shrink-0 whitespace-nowrap rounded-md bg-white/6 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-500 hover:text-[#06110D] focus-visible:outline-2 focus-visible:outline-emerald-400"
        >
          Sürümler & İndir
        </button>
      </div>
    </article>
  );
}
