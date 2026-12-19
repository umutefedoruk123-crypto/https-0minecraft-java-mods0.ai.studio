import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Box,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Palette,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type {
  ProjectDetail,
  ProjectType,
  ProjectVersion,
  ReleaseChannel,
} from '../types/minecraft';
import {
  compareGameVersionsDesc,
  fetchProjectDetail,
  fetchProjectVersions,
  formatBytes,
  formatDateTr,
  formatNumberTr,
  getCategoryLabel,
  getChannelLabel,
  getCompatibilitySupport,
  getLoaderLabel,
  getProjectTypeLabel,
} from '../services/modrinth';
import MarkdownBody from './MarkdownBody';

interface ProjectDetailViewProps {
  projectId: string;
  initialTab: 'versions' | 'overview';
  preferredVersion: string | null;
  preferredLoader: string | null;
  isSaved: boolean;
  onToggleSave: (detail: ProjectDetail) => void;
  onBack: () => void;
  onNotifyDownload: (filename: string, gameVersions: string[]) => void;
}

function HeaderFallbackIcon({ type }: { type: ProjectType }) {
  switch (type) {
    case 'mod':
      return <Box className="h-8 w-8 text-emerald-400" aria-hidden="true" />;
    case 'shader':
      return <Sparkles className="h-8 w-8 text-amber-300" aria-hidden="true" />;
    case 'resourcepack':
      return <Palette className="h-8 w-8 text-sky-300" aria-hidden="true" />;
    case 'modpack':
      return <Layers className="h-8 w-8 text-violet-300" aria-hidden="true" />;
  }
}

export default function ProjectDetailView({
  projectId,
  initialTab,
  preferredVersion,
  preferredLoader,
  isSaved,
  onToggleSave,
  onBack,
  onNotifyDownload,
}: ProjectDetailViewProps) {
  const [detail, setDetail] = useState<ProjectDetail | null>(null);
  const [versions, setVersions] = useState<ProjectVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'versions' | 'overview' | 'gallery'>(initialTab);
  const [iconError, setIconError] = useState(false);

  // Version filtering states — users can freely select ANY supported version
  const [selectedGameVersion, setSelectedGameVersion] = useState<string>('all');
  const [selectedLoader, setSelectedLoader] = useState<string>('all');
  const [selectedChannel, setSelectedChannel] = useState<'all' | ReleaseChannel>('all');
  const [versionLimit, setVersionLimit] = useState(30);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setIconError(false);
    setVersionLimit(30);

    Promise.all([
      fetchProjectDetail(projectId, controller.signal),
      fetchProjectVersions(projectId, controller.signal),
    ])
      .then(([projData, versionData]) => {
        setDetail(projData);
        const sortedVersions = [...versionData].sort(
          (a, b) => new Date(b.date_published).getTime() - new Date(a.date_published).getTime()
        );
        setVersions(sortedVersions);

        // Auto-select user's preferred version if this project supports it
        const supportedGameVersions = new Set<string>();
        const supportedLoaders = new Set<string>();
        for (const v of sortedVersions) {
          v.game_versions.forEach((gv) => supportedGameVersions.add(gv));
          v.loaders.forEach((l) => supportedLoaders.add(l));
        }

        if (preferredVersion && supportedGameVersions.has(preferredVersion)) {
          setSelectedGameVersion(preferredVersion);
        } else {
          setSelectedGameVersion('all');
        }

        const isModOrPack = projData.project_type === 'mod' || projData.project_type === 'modpack';
        if (isModOrPack && preferredLoader && supportedLoaders.has(preferredLoader)) {
          setSelectedLoader(preferredLoader);
        } else {
          setSelectedLoader('all');
        }

        setSelectedChannel('all');
        setLoading(false);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'İçerik yüklenemedi.');
        setLoading(false);
      });

    return () => controller.abort();
  }, [projectId, preferredVersion, preferredLoader]);

  const allGameVersions = useMemo(() => {
    const set = new Set<string>();
    for (const v of versions) {
      v.game_versions.forEach((gv) => set.add(gv));
    }
    return Array.from(set).sort(compareGameVersionsDesc);
  }, [versions]);

  const allLoaders = useMemo(() => {
    const set = new Set<string>();
    for (const v of versions) {
      v.loaders.forEach((l) => set.add(l));
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [versions]);

  const filteredVersions = useMemo(() => {
    return versions.filter((v) => {
      if (selectedGameVersion !== 'all' && !v.game_versions.includes(selectedGameVersion)) {
        return false;
      }
      if (selectedLoader !== 'all' && !v.loaders.includes(selectedLoader)) {
        return false;
      }
      if (selectedChannel !== 'all' && v.version_type !== selectedChannel) {
        return false;
      }
      return true;
    });
  }, [versions, selectedGameVersion, selectedLoader, selectedChannel]);

  const recommendedVersion = filteredVersions[0] ?? versions[0] ?? null;
  const recommendedFile = recommendedVersion
    ? recommendedVersion.files.find((f) => f.primary) ?? recommendedVersion.files[0]
    : null;

  const preferredNotSupported = Boolean(
    preferredVersion &&
      allGameVersions.length > 0 &&
      !allGameVersions.includes(preferredVersion)
  );

  const resetFilters = () => {
    setSelectedGameVersion('all');
    setSelectedLoader('all');
    setSelectedChannel('all');
  };

  const hasFilters =
    selectedGameVersion !== 'all' || selectedLoader !== 'all' || selectedChannel !== 'all';

  if (loading) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Listeye dön
        </button>
        <div className="animate-pulse rounded-xl border border-white/8 bg-[#12171F] p-6">
          <div className="flex items-start gap-4">
            <div className="h-20 w-20 rounded-xl bg-white/8" />
            <div className="flex-1 space-y-3">
              <div className="h-6 w-1/3 rounded bg-white/8" />
              <div className="h-4 w-2/3 rounded bg-white/6" />
              <div className="h-4 w-1/4 rounded bg-white/6" />
            </div>
          </div>
        </div>
        <div className="h-64 animate-pulse rounded-xl border border-white/8 bg-[#12171F]" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Listeye dön
        </button>
        <div className="rounded-xl border border-red-500/20 bg-red-500/8 p-6 text-sm text-red-200">
          {error ?? 'Bu içerik bulunamadı.'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Back navigation */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[36px] items-center gap-2 text-sm font-medium text-slate-400 transition-colors hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Listeye dön
      </button>

      {/* Header card */}
      <header className="rounded-xl border border-white/8 bg-[#12171F] p-5 sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#0B0E13] sm:h-20 sm:w-20">
              {detail.icon_url && !iconError ? (
                <img
                  src={detail.icon_url}
                  alt={detail.title}
                  referrerPolicy="no-referrer"
                  onError={() => setIconError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <HeaderFallbackIcon type={detail.project_type} />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                <span className="text-emerald-400">{getProjectTypeLabel(detail.project_type)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formatNumberTr(detail.downloads)} indirme</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formatNumberTr(detail.followers)} takipçi</span>
                <span aria-hidden="true">·</span>
                <span>Güncellendi: {formatDateTr(detail.updated)}</span>
              </div>

              <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {detail.title}
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-300">
                {detail.description}
              </p>

              {/* Unboxed category metadata */}
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                <span>İstemci: {getCompatibilitySupport(detail.client_side)}</span>
                <span aria-hidden="true">·</span>
                <span>Sunucu: {getCompatibilitySupport(detail.server_side)}</span>
                {detail.categories.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {detail.categories
                        .slice(0, 4)
                        .map(getCategoryLabel)
                        .join(', ')}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Primary actions */}
          <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
            <button
              type="button"
              onClick={() => onToggleSave(detail)}
              className={`inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                isSaved
                  ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-300'
                  : 'border-white/12 bg-[#19202B] text-slate-200 hover:border-white/25 hover:text-white'
              }`}
            >
              <Bookmark
                className="h-4 w-4"
                fill={isSaved ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
              {isSaved ? 'Kaydedildi' : 'Kaydet'}
            </button>

            {recommendedFile && recommendedVersion && (
              <a
                href={recommendedFile.url}
                download={recommendedFile.filename}
                onClick={() =>
                  onNotifyDownload(recommendedFile.filename, recommendedVersion.game_versions)
                }
                className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-[#06110D] transition-colors hover:bg-emerald-400"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                {selectedGameVersion !== 'all'
                  ? `${selectedGameVersion} için İndir`
                  : 'Son Sürümü İndir'}
              </a>
            )}
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="mt-6 flex items-center gap-6 border-t border-white/8 pt-4">
          <button
            type="button"
            onClick={() => setActiveTab('versions')}
            className={`relative pb-1 text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === 'versions'
                ? 'text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Sürümler ({versions.length})
            {activeTab === 'versions' && (
              <span className="absolute right-0 -bottom-4 left-0 h-0.5 bg-emerald-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`relative pb-1 text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === 'overview'
                ? 'text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Genel Bakış
            {activeTab === 'overview' && (
              <span className="absolute right-0 -bottom-4 left-0 h-0.5 bg-emerald-400" />
            )}
          </button>

          {detail.gallery && detail.gallery.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('gallery')}
              className={`relative inline-flex items-center gap-1.5 pb-1 text-sm font-medium whitespace-nowrap transition-colors ${
                activeTab === 'gallery'
                  ? 'text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Galeri ({detail.gallery.length})
              {activeTab === 'gallery' && (
                <span className="absolute right-0 -bottom-4 left-0 h-0.5 bg-emerald-400" />
              )}
            </button>
          )}
        </div>
      </header>

      {/* VERSIONS TAB — full version selector & direct downloads */}
      {activeTab === 'versions' && (
        <section className="space-y-4">
          {preferredNotSupported && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/8 px-4 py-3 text-sm text-amber-100">
              <span>
                Seçili sürümün (<span className="font-mono font-semibold">{preferredVersion}</span>) bu içerikte henüz bulunmuyor. Desteklenen tüm sürümler aşağıda listelendi.
              </span>
            </div>
          )}

          {/* Filter controls */}
          <div className="flex flex-wrap items-end gap-3 rounded-xl border border-white/8 bg-[#12171F] p-4">
            <div className="min-w-[190px] flex-1 sm:flex-none">
              <label
                htmlFor="detail-game-version"
                className="mb-1.5 block text-xs font-medium text-slate-400"
              >
                Minecraft sürümü seç
              </label>
              <select
                id="detail-game-version"
                value={selectedGameVersion}
                onChange={(e) => {
                  setSelectedGameVersion(e.target.value);
                  setVersionLimit(30);
                }}
                className="w-full min-h-[40px] rounded-lg border border-white/12 bg-[#0B0E13] px-3 py-2 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="all">Tüm desteklenen sürümler ({allGameVersions.length})</option>
                {allGameVersions.map((gv) => (
                  <option key={gv} value={gv}>
                    {gv}
                  </option>
                ))}
              </select>
            </div>

            {allLoaders.length > 1 && (
              <div className="min-w-[160px] flex-1 sm:flex-none">
                <label
                  htmlFor="detail-loader"
                  className="mb-1.5 block text-xs font-medium text-slate-400"
                >
                  Mod loader
                </label>
                <select
                  id="detail-loader"
                  value={selectedLoader}
                  onChange={(e) => {
                    setSelectedLoader(e.target.value);
                    setVersionLimit(30);
                  }}
                  className="w-full min-h-[40px] rounded-lg border border-white/12 bg-[#0B0E13] px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="all">Tüm loaderlar</option>
                  {allLoaders.map((loader) => (
                    <option key={loader} value={loader}>
                      {getLoaderLabel(loader)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="min-w-[150px] flex-1 sm:flex-none">
              <label
                htmlFor="detail-channel"
                className="mb-1.5 block text-xs font-medium text-slate-400"
              >
                Yayın türü
              </label>
              <select
                id="detail-channel"
                value={selectedChannel}
                onChange={(e) => {
                  setSelectedChannel(e.target.value as 'all' | ReleaseChannel);
                  setVersionLimit(30);
                }}
                className="w-full min-h-[40px] rounded-lg border border-white/12 bg-[#0B0E13] px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="all">Tümü</option>
                <option value="release">Kararlı (Release)</option>
                <option value="beta">Beta</option>
                <option value="alpha">Alpha</option>
              </select>
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-[#19202B] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-white/20 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Filtreleri temizle
              </button>
            )}

            <div className="ml-auto self-center text-xs text-slate-400 font-mono tabular-nums">
              {filteredVersions.length} dosya listeleniyor
            </div>
          </div>

          {/* Versions Table */}
          {filteredVersions.length === 0 ? (
            <div className="rounded-xl border border-white/8 bg-[#12171F] px-6 py-12 text-center">
              <p className="text-sm font-medium text-white">
                Bu filtre kombinasyonuyla eşleşen sürüm bulunamadı.
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Loader veya yayın türü filtresini kaldırarak desteklenen diğer sürümlere bakabilirsin.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#06110D] hover:bg-emerald-400"
              >
                Tüm sürümleri göster
              </button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-white/8 bg-[#12171F]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/8 text-xs font-medium text-slate-400">
                      <th className="px-4 py-3">Sürüm</th>
                      <th className="px-4 py-3">Minecraft Sürümü</th>
                      <th className="px-4 py-3">Loader</th>
                      <th className="px-4 py-3">Tür</th>
                      <th className="px-4 py-3">Tarih</th>
                      <th className="px-4 py-3 text-right">Boyut</th>
                      <th className="px-4 py-3 text-right">İndirme</th>
                      <th className="px-4 py-3 text-right">İşlem</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {filteredVersions.slice(0, versionLimit).map((ver) => {
                      const primaryFile =
                        ver.files.find((f) => f.primary) ?? ver.files[0];
                      const channelColor =
                        ver.version_type === 'release'
                          ? 'text-emerald-400'
                          : ver.version_type === 'beta'
                            ? 'text-amber-300'
                            : 'text-rose-300';

                      const shownGameVersions =
                        ver.game_versions.length <= 3
                          ? ver.game_versions.join(', ')
                          : `${ver.game_versions[0]} – ${ver.game_versions[ver.game_versions.length - 1]} (${ver.game_versions.length})`;

                      return (
                        <tr
                          key={ver.id}
                          className="transition-colors hover:bg-white/[0.03]"
                        >
                          <td className="px-4 py-3">
                            <div className="font-medium text-white">{ver.version_number}</div>
                            {ver.name && ver.name !== ver.version_number && (
                              <div className="max-w-[200px] truncate text-xs text-slate-500">
                                {ver.name}
                              </div>
                            )}
                          </td>
                          <td
                            className="px-4 py-3 font-mono text-xs text-slate-200 tabular-nums"
                            title={ver.game_versions.join(', ')}
                          >
                            {shownGameVersions}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-300">
                            {ver.loaders.map(getLoaderLabel).join(', ')}
                          </td>
                          <td className={`px-4 py-3 text-xs font-medium ${channelColor}`}>
                            {getChannelLabel(ver.version_type)}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-400 tabular-nums">
                            {formatDateTr(ver.date_published)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-slate-300 tabular-nums">
                            {primaryFile ? formatBytes(primaryFile.size) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-slate-300 tabular-nums">
                            {formatNumberTr(ver.downloads)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {primaryFile ? (
                              <a
                                href={primaryFile.url}
                                download={primaryFile.filename}
                                onClick={() =>
                                  onNotifyDownload(
                                    primaryFile.filename,
                                    ver.game_versions
                                  )
                                }
                                className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500 hover:text-[#06110D]"
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                İndir
                              </a>
                            ) : (
                              <span className="text-xs text-slate-500">Yok</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {filteredVersions.length > versionLimit && (
                <div className="border-t border-white/8 px-4 py-3 text-center">
                  <button
                    type="button"
                    onClick={() => setVersionLimit((prev) => prev + 40)}
                    className="min-h-[36px] rounded-lg px-4 py-1.5 text-xs font-medium text-emerald-400 transition-colors hover:bg-white/5 hover:text-emerald-300"
                  >
                    Daha fazla sürüm göster ({filteredVersions.length - versionLimit} kaldı)
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-xl border border-white/8 bg-[#12171F] p-5 sm:p-7 lg:col-span-2">
            {detail.body ? (
              <MarkdownBody content={detail.body} />
            ) : (
              <p className="text-sm text-slate-400">Bu proje için detaylı açıklama eklenmemiş.</p>
            )}
          </div>

          <aside className="space-y-4">
            <div className="rounded-xl border border-white/8 bg-[#12171F] p-5">
              <h2 className="text-sm font-semibold text-white">Bağlantılar & Bilgiler</h2>
              <dl className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-400">Desteklenen Sürümler</dt>
                  <dd className="font-mono text-slate-200 tabular-nums">
                    {allGameVersions.length > 0
                      ? `${allGameVersions[allGameVersions.length - 1]} – ${allGameVersions[0]}`
                      : '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-400">Loaderlar</dt>
                  <dd className="text-right text-slate-200">
                    {allLoaders.map(getLoaderLabel).join(', ') || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-400">Lisans</dt>
                  <dd className="text-slate-200">{detail.license?.id || detail.license?.name || '—'}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-400">Yayınlandı</dt>
                  <dd className="text-slate-200 tabular-nums">{formatDateTr(detail.published)}</dd>
                </div>
              </dl>

              <div className="mt-4 space-y-2 border-t border-white/8 pt-4 text-xs">
                <a
                  href={`https://modrinth.com/${detail.project_type}/${detail.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-slate-200 transition-colors hover:bg-white/10"
                >
                  Modrinth Sayfası
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                </a>
                {detail.source_url && (
                  <a
                    href={detail.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-slate-200 transition-colors hover:bg-white/10"
                  >
                    Kaynak Kodu
                    <ExternalLink className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  </a>
                )}
                {detail.wiki_url && (
                  <a
                    href={detail.wiki_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-slate-200 transition-colors hover:bg-white/10"
                  >
                    Wiki / Rehber
                    <ExternalLink className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* GALLERY TAB */}
      {activeTab === 'gallery' && detail.gallery && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {detail.gallery.map((item) => (
            <button
              key={item.url}
              type="button"
              onClick={() => setLightboxUrl(item.url)}
              className="group overflow-hidden rounded-xl border border-white/8 bg-[#12171F] text-left transition-colors hover:border-white/20"
            >
              <div className="aspect-video overflow-hidden bg-[#0B0E13]">
                <img
                  src={item.url}
                  alt={item.title || detail.title}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                />
              </div>
              {(item.title || item.description) && (
                <div className="p-3.5">
                  {item.title && (
                    <div className="text-sm font-medium text-white">{item.title}</div>
                  )}
                  {item.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                      {item.description}
                    </p>
                  )}
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Simple Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxUrl(null)}
          role="dialog"
          aria-modal="true"
        >
          <img
            src={lightboxUrl}
            alt="Büyütülmüş görsel"
            referrerPolicy="no-referrer"
            className="max-h-[88vh] max-w-[92vw] rounded-xl border border-white/15 object-contain"
          />
        </div>
      )}
    </div>
  );
}
