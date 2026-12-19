import { useMemo, useState } from 'react';
import { ArrowRight, Check, Search, X } from 'lucide-react';
import type { GameVersionTag } from '../types/minecraft';
import { MOD_LOADERS, POPULAR_VERSIONS } from '../services/modrinth';

interface OnboardingModalProps {
  gameVersions: GameVersionTag[];
  initialVersion: string | null;
  initialLoader: string | null;
  onSave: (version: string | null, loader: string | null) => void;
  onSkip: () => void;
  isFirstVisit: boolean;
}

const HERO_IMAGE = '/src/assets/images/hero_voxel_landscape_1797691257054.jpg';

export default function OnboardingModal({
  gameVersions,
  initialVersion,
  initialLoader,
  onSave,
  onSkip,
  isFirstVisit,
}: OnboardingModalProps) {
  const [selectedVersion, setSelectedVersion] = useState<string | null>(initialVersion);
  const [selectedLoader, setSelectedLoader] = useState<string | null>(initialLoader);
  const [versionQuery, setVersionQuery] = useState('');
  const [showAllReleases, setShowAllReleases] = useState(false);

  const releaseVersions = useMemo(() => {
    const releases = gameVersions
      .filter((v) => v.version_type === 'release')
      .map((v) => v.version);
    if (releases.length > 0) return releases;
    return POPULAR_VERSIONS;
  }, [gameVersions]);

  const displayedVersions = useMemo(() => {
    const q = versionQuery.trim().toLowerCase();
    if (q) {
      return releaseVersions.filter((v) => v.toLowerCase().includes(q)).slice(0, 24);
    }
    if (showAllReleases) {
      return releaseVersions.slice(0, 48);
    }
    // Keep 1.21.11 and latest popular releases prominent
    const set = new Set<string>();
    const list: string[] = [];
    for (const v of releaseVersions.slice(0, 4)) {
      if (!set.has(v)) {
        set.add(v);
        list.push(v);
      }
    }
    for (const v of POPULAR_VERSIONS) {
      if (releaseVersions.includes(v) && !set.has(v)) {
        set.add(v);
        list.push(v);
      }
    }
    return list.slice(0, 14);
  }, [releaseVersions, versionQuery, showAllReleases]);

  const handleConfirm = () => {
    onSave(selectedVersion, selectedLoader);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#07090D]/90 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-title"
    >
      <div className="relative w-full max-w-3xl overflow-hidden rounded-xl border border-white/10 bg-[#12171F] shadow-2xl">
        {/* Top atmospheric banner with measured scrim and prominent Skip button */}
        <div className="relative overflow-hidden border-b border-white/10 px-6 py-7 sm:px-8">
          <img
            src={HERO_IMAGE}
            alt="Minecraft esintili alacakaranlık vadi manzarası"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0E13]/95 via-[#0B0E13]/82 to-[#0B0E13]/65" />

          <div className="relative flex items-start justify-between gap-4">
            <div className="max-w-lg">
              <div className="mb-2 text-xs font-medium text-emerald-400">
                {isFirstVisit ? 'KüpAtölye · İsteğe bağlı kurulum' : 'Aktif kurulum ayarları'}
              </div>
              <h1
                id="setup-title"
                className="text-2xl font-bold tracking-tight text-white sm:text-3xl"
              >
                Hangi sürüm ve mod loader kullanıyorsun?
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Seçersen listeleri ve indirmeleri otomatik olarak senin kurulumuna göre süzeriz.
                İstemezsen üstten hemen geçebilirsin, her modun tüm sürümleri yine açık olur.
              </p>
            </div>

            <button
              type="button"
              onClick={onSkip}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/20 bg-[#0B0E13]/80 px-4 py-2 text-sm font-medium text-white transition-colors hover:border-white/35 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
            >
              {isFirstVisit ? 'Geç' : 'Kapat'}
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-7 px-6 py-6 sm:px-8">
          {/* Step 1: Minecraft Version */}
          <section aria-labelledby="setup-version-label">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="setup-version-label" className="text-sm font-semibold text-white">
                  01. Minecraft sürümü
                </h2>
                <p className="text-xs text-slate-400">
                  İstediğin sürümü seç veya boş bırakarak tüm sürümleri görüntüle.
                </p>
              </div>
              <div className="relative w-full sm:w-52">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={versionQuery}
                  onChange={(e) => setVersionQuery(e.target.value)}
                  placeholder="Sürüm ara (ör. 1.21.11)"
                  className="w-full rounded-lg border border-white/10 bg-[#0B0E13] py-2 pr-3 pl-8 font-mono text-xs text-white placeholder:font-sans placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedVersion(null)}
                className={`min-h-[38px] whitespace-nowrap rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  selectedVersion === null
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                    : 'border-white/10 bg-[#19202B] text-slate-300 hover:border-white/20 hover:text-white'
                }`}
              >
                Tümü (Fark etmez)
              </button>

              {displayedVersions.map((ver) => {
                const active = selectedVersion === ver;
                return (
                  <button
                    key={ver}
                    type="button"
                    onClick={() => setSelectedVersion(active ? null : ver)}
                    className={`min-h-[38px] whitespace-nowrap rounded-lg border px-3.5 py-1.5 font-mono text-xs font-medium tabular-nums transition-colors ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                        : 'border-white/10 bg-[#19202B] text-slate-200 hover:border-white/20 hover:text-white'
                    }`}
                  >
                    {ver}
                  </button>
                );
              })}
            </div>

            {!versionQuery.trim() && releaseVersions.length > 14 && (
              <button
                type="button"
                onClick={() => setShowAllReleases((prev) => !prev)}
                className="mt-3 text-xs font-medium text-emerald-400 transition-colors hover:text-emerald-300"
              >
                {showAllReleases ? 'Daha az sürüm göster' : 'Tüm eski sürümleri göster'}
              </button>
            )}
          </section>

          <hr className="border-white/8" />

          {/* Step 2: Mod Loader */}
          <section aria-labelledby="setup-loader-label">
            <div className="mb-3">
              <h2 id="setup-loader-label" className="text-sm font-semibold text-white">
                02. Mod loader
              </h2>
              <p className="text-xs text-slate-400">
                Modlar ve mod paketleri için uygulanır. Shaderlar ve kaynak paketleri her durumda listelenir.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {MOD_LOADERS.map((loader) => {
                const active = selectedLoader === loader.id;
                return (
                  <button
                    key={loader.id}
                    type="button"
                    onClick={() => setSelectedLoader(active ? null : loader.id)}
                    className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/12'
                        : 'border-white/10 bg-[#19202B] hover:border-white/20'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">{loader.label}</span>
                      {active && <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />}
                    </div>
                    <span className="mt-1 text-xs text-slate-400">{loader.description}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setSelectedLoader(null)}
                className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                  selectedLoader === null
                    ? 'border-emerald-500 bg-emerald-500/12'
                    : 'border-white/10 bg-[#19202B] hover:border-white/20'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">Fark etmez</span>
                  {selectedLoader === null && (
                    <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  )}
                </div>
                <span className="mt-1 text-xs text-slate-400">
                  Tüm mod yükleyicilerini birlikte göster
                </span>
              </button>
            </div>
          </section>
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#0E131A] px-6 py-4 sm:px-8">
          <div className="text-xs text-slate-400">
            Seçim:{' '}
            <span className="font-mono text-slate-200">
              {selectedVersion ?? 'Tüm sürümler'}
            </span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="text-slate-200">
              {selectedLoader
                ? MOD_LOADERS.find((l) => l.id === selectedLoader)?.label ?? selectedLoader
                : 'Tüm loaderlar'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onSkip}
              className="min-h-[40px] whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:text-white"
            >
              Şimdilik geç
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-[#06110D] transition-colors hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
            >
              Ayarla ve devam et
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
