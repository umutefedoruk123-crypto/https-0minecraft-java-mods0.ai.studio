import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Box,
  Compass,
  Download,
  Layers,
  Menu,
  Palette,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  GameVersionTag,
  NavSection,
  ProjectDetail,
  ProjectType,
  SavedProjectItem,
  SearchHit,
  SortIndex,
  UserPreferences,
} from './types/minecraft';
import {
  CATEGORY_OPTIONS,
  MOD_LOADERS,
  POPULAR_VERSIONS,
  SHADER_LOADERS,
  fetchGameVersions,
  formatNumberTr,
  getLoaderLabel,
  getProjectTypePlural,
  searchProjects,
} from './services/modrinth';
import OnboardingModal from './components/OnboardingModal';
import ProjectCard from './components/ProjectCard';
import ProjectDetailView from './components/ProjectDetailView';

const PREFS_STORAGE_KEY = 'kupatolye_prefs_v1';
const SAVED_STORAGE_KEY = 'kupatolye_saved_v1';

const HERO_IMG = '/src/assets/images/hero_voxel_landscape_1797691257054.jpg';
const SHADER_IMG = '/src/assets/images/shader_canyon_rays_1797691257923.jpg';
const PACK_IMG = '/src/assets/images/pack_village_dusk_1797691257575.jpg';

const DEFAULT_PREFS: UserPreferences = {
  gameVersion: null,
  modLoader: null,
  onboardingDismissed: false,
  filterByVersion: true,
  filterByLoader: true,
};

function loadPrefs(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      ...DEFAULT_PREFS,
      ...parsed,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function loadSaved(): SavedProjectItem[] {
  try {
    const raw = localStorage.getItem(SAVED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedProjectItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof Compass;
}> = [
  { id: 'discover', label: 'Keşfet', icon: Compass },
  { id: 'mod', label: 'Modlar', icon: Box },
  { id: 'shader', label: 'Shaderlar', icon: Sparkles },
  { id: 'resourcepack', label: 'Kaynak Paketleri', icon: Palette },
  { id: 'modpack', label: 'Mod Paketleri', icon: Layers },
  { id: 'saved', label: 'Kaydedilenler', icon: Bookmark },
];

const QUICK_SEARCHES = ['Cat', 'Sodium', 'Iris', 'Create', 'Complementary', 'Fresh Animations'];

interface ToastMessage {
  id: number;
  title: string;
  subtitle?: string;
}

export default function App() {
  const [prefs, setPrefs] = useState<UserPreferences>(loadPrefs);
  const [savedItems, setSavedItems] = useState<SavedProjectItem[]>(loadSaved);
  const [showSetupModal, setShowSetupModal] = useState<boolean>(
    () => !loadPrefs().onboardingDismissed
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [gameVersions, setGameVersions] = useState<GameVersionTag[]>([]);
  const [activeNav, setActiveNav] = useState<NavSection>('discover');

  // Search & list filters
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedShaderLoader, setSelectedShaderLoader] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortIndex>('downloads');
  const [searchTypeScope, setSearchTypeScope] = useState<'all' | ProjectType>('all');

  // Selected project detail view
  const [activeProject, setActiveProject] = useState<{
    id: string;
    tab: 'versions' | 'overview';
  } | null>(null);

  // Discover feeds
  const [discoverLoading, setDiscoverLoading] = useState(true);
  const [discoverError, setDiscoverError] = useState<string | null>(null);
  const [discoverMods, setDiscoverMods] = useState<SearchHit[]>([]);
  const [discoverShaders, setDiscoverShaders] = useState<SearchHit[]>([]);
  const [discoverPacks, setDiscoverPacks] = useState<SearchHit[]>([]);
  const [discoverModpacks, setDiscoverModpacks] = useState<SearchHit[]>([]);

  // Category / search list state
  const [listItems, setListItems] = useState<SearchHit[]>([]);
  const [listTotal, setListTotal] = useState(0);
  const [listLoading, setListLoading] = useState(false);
  const [listLoadingMore, setListLoadingMore] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const mainScrollRef = useRef<HTMLElement | null>(null);

  // Persist prefs & bookmarks in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [prefs]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedItems]);

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Load real Minecraft release versions once
  useEffect(() => {
    const controller = new AbortController();
    fetchGameVersions(controller.signal)
      .then((versions) => setGameVersions(versions))
      .catch(() => {
        // Fallback handled silently using POPULAR_VERSIONS
      });
    return () => controller.abort();
  }, []);

  const releaseVersionList = useMemo(() => {
    const rels = gameVersions
      .filter((v) => v.version_type === 'release')
      .map((v) => v.version);
    return rels.length > 0 ? rels : POPULAR_VERSIONS;
  }, [gameVersions]);

  const savedIdSet = useMemo(
    () => new Set(savedItems.map((item) => item.project_id)),
    [savedItems]
  );

  const showToast = useCallback((title: string, subtitle?: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), title, subtitle });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3500);
  }, []);

  const effectiveVersion = prefs.filterByVersion ? prefs.gameVersion : null;
  const effectiveModLoader = prefs.filterByLoader ? prefs.modLoader : null;

  const isGlobalSearchMode = activeNav === 'discover' && debouncedQuery.length > 0;

  // Fetch Discover showcase feeds (Mods, Shaders, Resource Packs, Modpacks)
  useEffect(() => {
    if (activeNav !== 'discover' || debouncedQuery.length > 0) return;

    const controller = new AbortController();
    setDiscoverLoading(true);
    setDiscoverError(null);

    Promise.all([
      searchProjects(
        {
          projectType: 'mod',
          gameVersion: effectiveVersion,
          loader: effectiveModLoader,
          sort: 'downloads',
          limit: 6,
        },
        controller.signal
      ),
      searchProjects(
        {
          projectType: 'shader',
          gameVersion: effectiveVersion,
          sort: 'downloads',
          limit: 4,
        },
        controller.signal
      ),
      searchProjects(
        {
          projectType: 'resourcepack',
          gameVersion: effectiveVersion,
          sort: 'downloads',
          limit: 4,
        },
        controller.signal
      ),
      searchProjects(
        {
          projectType: 'modpack',
          gameVersion: effectiveVersion,
          loader: effectiveModLoader,
          sort: 'downloads',
          limit: 4,
        },
        controller.signal
      ),
    ])
      .then(([modsRes, shadersRes, packsRes, modpacksRes]) => {
        setDiscoverMods(modsRes.hits);
        setDiscoverShaders(shadersRes.hits);
        setDiscoverPacks(packsRes.hits);
        setDiscoverModpacks(modpacksRes.hits);
        setDiscoverLoading(false);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setDiscoverError(
          err instanceof Error
            ? err.message
            : 'Modrinth verileri alınırken bir hata oluştu.'
        );
        setDiscoverLoading(false);
      });

    return () => controller.abort();
  }, [activeNav, debouncedQuery, effectiveVersion, effectiveModLoader]);

  // Fetch Category / Search results list
  useEffect(() => {
    const shouldFetch =
      activeNav === 'mod' ||
      activeNav === 'shader' ||
      activeNav === 'resourcepack' ||
      activeNav === 'modpack' ||
      isGlobalSearchMode;

    if (!shouldFetch) return;

    const controller = new AbortController();
    setListLoading(true);
    setListError(null);

    const projectType: ProjectType | undefined = isGlobalSearchMode
      ? searchTypeScope === 'all'
        ? undefined
        : searchTypeScope
      : (activeNav as ProjectType);

    const loaderToApply =
      projectType === 'shader'
        ? selectedShaderLoader || null
        : projectType === 'resourcepack'
          ? null
          : effectiveModLoader;

    searchProjects(
      {
        query: debouncedQuery || undefined,
        projectType,
        gameVersion: effectiveVersion,
        loader: loaderToApply,
        category: selectedCategory || null,
        sort: debouncedQuery ? (sortBy === 'downloads' ? 'relevance' : sortBy) : sortBy,
        offset: 0,
        limit: 24,
      },
      controller.signal
    )
      .then((res) => {
        setListItems(res.hits);
        setListTotal(res.total_hits);
        setListLoading(false);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setListError(err instanceof Error ? err.message : 'Sonuçlar yüklenemedi.');
        setListLoading(false);
      });

    return () => controller.abort();
  }, [
    activeNav,
    isGlobalSearchMode,
    searchTypeScope,
    debouncedQuery,
    effectiveVersion,
    effectiveModLoader,
    selectedShaderLoader,
    selectedCategory,
    sortBy,
  ]);

  const handleLoadMore = async () => {
    if (listLoadingMore || listItems.length >= listTotal) return;
    setListLoadingMore(true);

    const projectType: ProjectType | undefined = isGlobalSearchMode
      ? searchTypeScope === 'all'
        ? undefined
        : searchTypeScope
      : (activeNav as ProjectType);

    const loaderToApply =
      projectType === 'shader'
        ? selectedShaderLoader || null
        : projectType === 'resourcepack'
          ? null
          : effectiveModLoader;

    try {
      const res = await searchProjects({
        query: debouncedQuery || undefined,
        projectType,
        gameVersion: effectiveVersion,
        loader: loaderToApply,
        category: selectedCategory || null,
        sort: debouncedQuery ? (sortBy === 'downloads' ? 'relevance' : sortBy) : sortBy,
        offset: listItems.length,
        limit: 24,
      });
      setListItems((prev) => {
        const existing = new Set(prev.map((item) => item.project_id));
        const next = res.hits.filter((item) => !existing.has(item.project_id));
        return [...prev, ...next];
      });
      setListTotal(res.total_hits);
    } catch {
      showToast('Daha fazla sonuç yüklenemedi', 'Lütfen tekrar dene.');
    } finally {
      setListLoadingMore(false);
    }
  };

  const handleSaveSetup = (version: string | null, loader: string | null) => {
    setPrefs({
      gameVersion: version,
      modLoader: loader,
      onboardingDismissed: true,
      filterByVersion: Boolean(version),
      filterByLoader: Boolean(loader),
    });
    setShowSetupModal(false);
    if (version || loader) {
      showToast(
        'Kurulum tercihin kaydedildi',
        [version ?? 'Tüm sürümler', loader ? getLoaderLabel(loader) : 'Tüm loaderlar'].join(' · ')
      );
    }
  };

  const handleSkipSetup = () => {
    setPrefs((prev) => ({
      ...prev,
      onboardingDismissed: true,
    }));
    setShowSetupModal(false);
  };

  const handleSelectNav = (nav: NavSection) => {
    setActiveNav(nav);
    setActiveProject(null);
    setSelectedCategory('');
    setSelectedShaderLoader('');
    setSortBy('downloads');
    setSearchTypeScope('all');
    setMobileMenuOpen(false);
    mainScrollRef.current?.scrollTo({ top: 0 });
  };

  const handleOpenProject = (id: string, tab: 'versions' | 'overview' = 'versions') => {
    setActiveProject({ id, tab });
    mainScrollRef.current?.scrollTo({ top: 0 });
  };

  const handleToggleSaveFromCard = (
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
    >
  ) => {
    setSavedItems((prev) => {
      const exists = prev.some((i) => i.project_id === project.project_id);
      if (exists) {
        showToast('Kaydedilenlerden çıkarıldı', project.title);
        return prev.filter((i) => i.project_id !== project.project_id);
      }
      showToast('Kaydedilenlere eklendi', project.title);
      return [
        {
          project_id: project.project_id,
          project_type: project.project_type,
          slug: project.slug,
          title: project.title,
          author: project.author,
          description: project.description,
          icon_url: project.icon_url,
          downloads: project.downloads,
          date_modified: project.date_modified,
          categories: project.categories,
          versions: project.versions,
        },
        ...prev,
      ];
    });
  };

  const handleToggleSaveFromDetail = (detail: ProjectDetail) => {
    setSavedItems((prev) => {
      const exists = prev.some((i) => i.project_id === detail.id);
      if (exists) {
        showToast('Kaydedilenlerden çıkarıldı', detail.title);
        return prev.filter((i) => i.project_id !== detail.id);
      }
      showToast('Kaydedilenlere eklendi', detail.title);
      return [
        {
          project_id: detail.id,
          project_type: detail.project_type,
          slug: detail.slug,
          title: detail.title,
          author: detail.slug,
          description: detail.description,
          icon_url: detail.icon_url,
          downloads: detail.downloads,
          date_modified: detail.updated,
          categories: detail.categories,
          versions: detail.game_versions,
        },
        ...prev,
      ];
    });
  };

  const handleNotifyDownload = (filename: string, gameVersionsList: string[]) => {
    const verSummary =
      gameVersionsList.length > 0 ? gameVersionsList.slice(0, 2).join(', ') : '';
    showToast(
      `İndirme başlatıldı: ${filename}`,
      verSummary ? `Sürüm: ${verSummary}` : undefined
    );
  };

  const currentSectionTitle = useMemo(() => {
    if (activeProject) return 'İçerik Ayrıntısı';
    if (isGlobalSearchMode) return `Arama: "${debouncedQuery}"`;
    return NAV_ITEMS.find((i) => i.id === activeNav)?.label ?? 'Keşfet';
  }, [activeNav, activeProject, isGlobalSearchMode, debouncedQuery]);

  const currentCategoryOptions =
    activeNav === 'mod' ||
    activeNav === 'shader' ||
    activeNav === 'resourcepack' ||
    activeNav === 'modpack'
      ? CATEGORY_OPTIONS[activeNav]
      : [];

  const renderSkeletonGrid = (count: number) => (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="h-[164px] animate-pulse rounded-xl border border-white/8 bg-[#12171F] p-4"
        >
          <div className="flex items-start gap-3">
            <div className="h-13 w-13 rounded-lg bg-white/8" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/3 rounded bg-white/8" />
              <div className="h-3 w-1/2 rounded bg-white/6" />
            </div>
          </div>
          <div className="mt-4 h-3 w-full rounded bg-white/6" />
          <div className="mt-2 h-3 w-4/5 rounded bg-white/6" />
        </div>
      ))}
    </div>
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Brand wordmark */}
        <div className="flex h-16 items-center justify-between border-b border-white/8 px-5">
          <button
            type="button"
            onClick={() => handleSelectNav('discover')}
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            KüpAtölye
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
            aria-label="Menüyü kapat"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="space-y-1 p-3" aria-label="Ana menü">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id && !activeProject;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`flex min-h-[42px] w-full items-center justify-between rounded-lg px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-emerald-500/12 text-emerald-300'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  {item.label}
                </span>
                {item.id === 'saved' && savedItems.length > 0 && (
                  <span className="font-mono text-xs tabular-nums text-slate-400">
                    {savedItems.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Active Setup panel in sidebar footer */}
      <div className="border-t border-white/8 p-4">
        <div className="rounded-xl border border-white/8 bg-[#12171F] p-3.5">
          <div className="text-xs font-medium text-slate-400">Aktif kurulum</div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-sm font-semibold text-white">
            <span className="font-mono tabular-nums">
              {prefs.gameVersion ?? 'Tüm sürümler'}
            </span>
            <span className="text-slate-500" aria-hidden="true">·</span>
            <span className="text-emerald-400">
              {prefs.modLoader ? getLoaderLabel(prefs.modLoader) : 'Tüm loaderlar'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setShowSetupModal(true);
            }}
            className="mt-3 flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#19202B] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/20 hover:text-white"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Sürüm & Loader Değiştir
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#0B0E13] text-[#F1F5F9]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[248px] shrink-0 border-r border-white/8 bg-[#0E1219] lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-[270px] border-r border-white/10 bg-[#0E1219]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar (strictly single-row, clean 3 zones) */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-white/8 bg-[#0B0E13]/95 px-4 backdrop-blur-sm sm:gap-8 sm:px-6">
          {/* Zone 1: Mobile menu button + Section Title */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-white/6 hover:text-white lg:hidden"
              aria-label="Menüyü aç"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <span className="truncate font-display text-base font-semibold text-white whitespace-nowrap">
              {currentSectionTitle}
            </span>
          </div>

          {/* Zone 2: Live global search */}
          <div className="relative hidden max-w-lg flex-1 md:block">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                if (activeProject) setActiveProject(null);
              }}
              placeholder="Mod, shader, kaynak paketi veya mod paketi ara (ör. cat)"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#12171F] pr-9 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-white"
                aria-label="Aramayı temizle"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Zone 3: Single Primary Action */}
          <button
            type="button"
            onClick={() => setShowSetupModal(true)}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-white/12 bg-[#12171F] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:border-emerald-500/50 hover:text-emerald-300"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span className="font-mono tabular-nums">
              {prefs.gameVersion ? prefs.gameVersion : 'Sürüm Seç'}
            </span>
          </button>
        </header>

        {/* Scrollable Content Viewport */}
        <main
          ref={mainScrollRef}
          className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6"
        >
          <div className="mx-auto max-w-[1320px]">
            {/* Mobile search bar */}
            {!activeProject && (
              <div className="relative mb-5 md:hidden">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Mod, shader veya paket ara..."
                  className="h-11 w-full rounded-lg border border-white/10 bg-[#12171F] pr-9 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput('')}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-white"
                    aria-label="Aramayı temizle"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            {/* DETAIL VIEW */}
            {activeProject ? (
              <ProjectDetailView
                projectId={activeProject.id}
                initialTab={activeProject.tab}
                preferredVersion={prefs.gameVersion}
                preferredLoader={prefs.modLoader}
                isSaved={savedIdSet.has(activeProject.id)}
                onToggleSave={handleToggleSaveFromDetail}
                onBack={() => setActiveProject(null)}
                onNotifyDownload={handleNotifyDownload}
              />
            ) : activeNav === 'saved' ? (
              /* SAVED VIEW */
              <section className="space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h1 className="text-2xl font-bold text-white">Kaydedilenler</h1>
                    <p className="mt-1 text-sm text-slate-400">
                      Daha sonra indirmek için işaretlediğin mod, shader ve paketler.
                    </p>
                  </div>
                </div>

                {savedItems.length === 0 ? (
                  <div className="rounded-xl border border-white/8 bg-[#12171F] px-6 py-16 text-center">
                    <Bookmark
                      className="mx-auto h-9 w-9 text-slate-600"
                      aria-hidden="true"
                    />
                    <h2 className="mt-3 text-base font-semibold text-white">
                      Henüz kayıtlı içerik yok
                    </h2>
                    <p className="mt-1 text-sm text-slate-400">
                      Herhangi bir mod veya paketin kartındaki yer imi simgesine basarak buraya ekleyebilirsin.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleSelectNav('mod')}
                      className="mt-5 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-[#06110D] hover:bg-emerald-400"
                    >
                      Modlara göz at
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {savedItems.map((item) => (
                      <ProjectCard
                        key={item.project_id}
                        project={item}
                        isSaved={true}
                        activeVersion={prefs.gameVersion}
                        onOpen={handleOpenProject}
                        onToggleSave={handleToggleSaveFromCard}
                      />
                    ))}
                  </div>
                )}
              </section>
            ) : activeNav === 'discover' && !isGlobalSearchMode ? (
              /* DISCOVER VIEW */
              <div className="space-y-10 pb-10">
                {/* Atmospheric Hero Banner */}
                <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#12171F]">
                  <img
                    src={HERO_IMG}
                    alt="Alacakaranlıkta göl kenarı Minecraft esintili kulübe manzarası"
                    className="h-[280px] w-full object-cover object-center sm:h-[310px]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#0B0E13]/95 via-[#0B0E13]/80 to-[#0B0E13]/30" />

                  <div className="absolute inset-0 flex flex-col justify-center px-6 py-8 sm:px-10">
                    <div className="max-w-xl">
                      <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                        Tüm mod, shader ve paketler tek yerde
                      </h1>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-300 sm:text-base">
                        İstediğin içeriğe tıkla, <span className="text-white font-medium">Sürümler</span> bölümünden desteklenen tüm Minecraft sürümleri arasından kendi sürümünü seçip doğrudan indir.
                      </p>

                      {/* Active Filter Quick Readout & Action */}
                      <div className="mt-5 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleSelectNav('mod')}
                          className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-[#06110D] transition-colors hover:bg-emerald-400"
                        >
                          Modları Keşfet
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowSetupModal(true)}
                          className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg border border-white/15 bg-[#0B0E13]/75 px-4 py-2.5 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:border-white/30"
                        >
                          {prefs.gameVersion || prefs.modLoader
                            ? `Kurulum: ${prefs.gameVersion ?? 'Tüm sürümler'} · ${
                                prefs.modLoader ? getLoaderLabel(prefs.modLoader) : 'Tüm loaderlar'
                              }`
                            : 'Sürüm ve Loader Ayarla'}
                        </button>
                      </div>

                      {/* Quick search shortcuts */}
                      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span>Hızlı arama:</span>
                        {QUICK_SEARCHES.map((term) => (
                          <button
                            key={term}
                            type="button"
                            onClick={() => setSearchInput(term)}
                            className="text-slate-200 underline decoration-white/20 underline-offset-2 transition-colors hover:text-emerald-300 hover:decoration-emerald-400/60"
                          >
                            {term}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>

                {discoverError && (
                  <div className="rounded-xl border border-red-500/25 bg-red-500/10 p-5 text-sm text-red-200">
                    {discoverError}
                  </div>
                )}

                {/* Popular Mods */}
                <section className="space-y-4">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <h2 className="text-xl font-bold text-white">Popüler Modlar</h2>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {effectiveVersion
                          ? `${effectiveVersion} sürümüyle uyumlu`
                          : 'Tüm sürümlerde en çok indirilen modlar'}
                        {effectiveModLoader ? ` · ${getLoaderLabel(effectiveModLoader)}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectNav('mod')}
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-medium text-emerald-400 hover:text-emerald-300"
                    >
                      Tümünü gör
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  {discoverLoading ? (
                    renderSkeletonGrid(6)
                  ) : discoverMods.length === 0 ? (
                    <div className="rounded-xl border border-white/8 bg-[#12171F] p-8 text-center text-sm text-slate-400">
                      Seçili sürüm/loader için popüler mod bulunamadı. Filtreleri gevşeterek tümünü görebilirsin.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {discoverMods.map((item) => (
                        <ProjectCard
                          key={item.project_id}
                          project={item}
                          isSaved={savedIdSet.has(item.project_id)}
                          activeVersion={prefs.gameVersion}
                          onOpen={handleOpenProject}
                          onToggleSave={handleToggleSaveFromCard}
                        />
                      ))}
                    </div>
                  )}
                </section>

                {/* Shaders showcase */}
                <section className="space-y-4">
                  <div className="relative overflow-hidden rounded-xl border border-white/8 bg-[#12171F]">
                    <img
                      src={SHADER_IMG}
                      alt="Altın saat ışık huzmeli voxel kanyon shader manzarası"
                      className="h-28 w-full object-cover object-center sm:h-32"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-[#0B0E13]/92 via-[#0B0E13]/72 to-transparent" />
                    <div className="absolute inset-0 flex items-center justify-between gap-4 px-5 sm:px-7">
                      <div>
                        <h2 className="text-xl font-bold text-white">Öne Çıkan Shaderlar</h2>
                        <p className="mt-0.5 text-xs text-slate-300">
                          Iris, OptiFine ve Canvas destekli gerçekçi ışıklandırma paketleri
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectNav('shader')}
                        className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-white/10 px-4 py-2 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-emerald-500 hover:text-[#06110D]"
                      >
                        Tüm Shaderlar
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {discoverLoading ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {Array.from({ length: 4 }).map((_, idx) => (
                        <div
                          key={idx}
                          className="h-[164px] animate-pulse rounded-xl border border-white/8 bg-[#12171F]"
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {discoverShaders.map((item) => (
                        <ProjectCard
                          key={item.project_id}
                          project={item}
                          isSaved={savedIdSet.has(item.project_id)}
                          activeVersion={prefs.gameVersion}
                          onOpen={handleOpenProject}
                          onToggleSave={handleToggleSaveFromCard}
                        />
                      ))}
                    </div>
                  )}
                </section>

                {/* Resource Packs showcase */}
                <section className="space-y-4">
                  <div className="relative overflow-hidden rounded-xl border border-white/8 bg-[#12171F]">
                    <img
                      src={PACK_IMG}
                      alt="Akşamüstü fenerlerle aydınlatılmış voxel köy avlusu"
                      className="h-28 w-full object-cover object-center sm:h-32"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-[#0B0E13]/92 via-[#0B0E13]/72 to-transparent" />
                    <div className="absolute inset-0 flex items-center justify-between gap-4 px-5 sm:px-7">
                      <div>
                        <h2 className="text-xl font-bold text-white">Kaynak Paketleri</h2>
                        <p className="mt-0.5 text-xs text-slate-300">
                          Doku yenilemeleri, animasyon geliştirmeleri ve arayüz paketleri
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectNav('resourcepack')}
                        className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-white/10 px-4 py-2 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-emerald-500 hover:text-[#06110D]"
                      >
                        Tüm Paketler
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {discoverLoading ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {Array.from({ length: 4 }).map((_, idx) => (
                        <div
                          key={idx}
                          className="h-[164px] animate-pulse rounded-xl border border-white/8 bg-[#12171F]"
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {discoverPacks.map((item) => (
                        <ProjectCard
                          key={item.project_id}
                          project={item}
                          isSaved={savedIdSet.has(item.project_id)}
                          activeVersion={prefs.gameVersion}
                          onOpen={handleOpenProject}
                          onToggleSave={handleToggleSaveFromCard}
                        />
                      ))}
                    </div>
                  )}
                </section>

                {/* Modpacks */}
                <section className="space-y-4">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <h2 className="text-xl font-bold text-white">Mod Paketleri</h2>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Tek seferde indirilebilen hazır optimizasyon, macera ve teknoloji paketleri
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectNav('modpack')}
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-medium text-emerald-400 hover:text-emerald-300"
                    >
                      Tümünü gör
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  {discoverLoading ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {Array.from({ length: 4 }).map((_, idx) => (
                        <div
                          key={idx}
                          className="h-[164px] animate-pulse rounded-xl border border-white/8 bg-[#12171F]"
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {discoverModpacks.map((item) => (
                        <ProjectCard
                          key={item.project_id}
                          project={item}
                          isSaved={savedIdSet.has(item.project_id)}
                          activeVersion={prefs.gameVersion}
                          onOpen={handleOpenProject}
                          onToggleSave={handleToggleSaveFromCard}
                        />
                      ))}
                    </div>
                  )}
                </section>
              </div>
            ) : (
              /* CATEGORY OR GLOBAL SEARCH LIST VIEW */
              <section className="space-y-5 pb-12">
                {/* Filter Bar */}
                <div className="space-y-3 rounded-xl border border-white/8 bg-[#12171F] p-4">
                  {/* Global search type segmented control */}
                  {isGlobalSearchMode && (
                    <div className="flex flex-wrap items-center gap-1.5 border-b border-white/8 pb-3">
                      {(
                        [
                          { id: 'all', label: 'Tümü' },
                          { id: 'mod', label: 'Modlar' },
                          { id: 'shader', label: 'Shaderlar' },
                          { id: 'resourcepack', label: 'Kaynak Paketleri' },
                          { id: 'modpack', label: 'Mod Paketleri' },
                        ] as const
                      ).map((tab) => {
                        const active = searchTypeScope === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setSearchTypeScope(tab.id)}
                            className={`min-h-[34px] whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                              active
                                ? 'bg-emerald-500 text-[#06110D]'
                                : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-end gap-3">
                    {/* Minecraft Version Selector */}
                    <div className="min-w-[165px] flex-1 sm:flex-none">
                      <label
                        htmlFor="filter-mc-version"
                        className="mb-1 block text-xs text-slate-400"
                      >
                        Minecraft sürümü
                      </label>
                      <select
                        id="filter-mc-version"
                        value={effectiveVersion ?? ''}
                        onChange={(e) => {
                          const val = e.target.value || null;
                          setPrefs((prev) => ({
                            ...prev,
                            gameVersion: val,
                            filterByVersion: Boolean(val),
                          }));
                        }}
                        className="min-h-[38px] w-full rounded-lg border border-white/12 bg-[#0B0E13] px-3 py-1.5 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
                      >
                        <option value="">Tüm sürümler</option>
                        {releaseVersionList.slice(0, 60).map((ver) => (
                          <option key={ver} value={ver}>
                            {ver}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Loader Selector tailored to project type */}
                    {(activeNav === 'mod' ||
                      activeNav === 'modpack' ||
                      (isGlobalSearchMode &&
                        (searchTypeScope === 'all' ||
                          searchTypeScope === 'mod' ||
                          searchTypeScope === 'modpack'))) && (
                      <div className="min-w-[145px] flex-1 sm:flex-none">
                        <label
                          htmlFor="filter-mod-loader"
                          className="mb-1 block text-xs text-slate-400"
                        >
                          Mod loader
                        </label>
                        <select
                          id="filter-mod-loader"
                          value={effectiveModLoader ?? ''}
                          onChange={(e) => {
                            const val = e.target.value || null;
                            setPrefs((prev) => ({
                              ...prev,
                              modLoader: val,
                              filterByLoader: Boolean(val),
                            }));
                          }}
                          className="min-h-[38px] w-full rounded-lg border border-white/12 bg-[#0B0E13] px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        >
                          <option value="">Tüm loaderlar</option>
                          {MOD_LOADERS.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Shader Loader */}
                    {activeNav === 'shader' && (
                      <div className="min-w-[145px] flex-1 sm:flex-none">
                        <label
                          htmlFor="filter-shader-loader"
                          className="mb-1 block text-xs text-slate-400"
                        >
                          Shader motoru
                        </label>
                        <select
                          id="filter-shader-loader"
                          value={selectedShaderLoader}
                          onChange={(e) => setSelectedShaderLoader(e.target.value)}
                          className="min-h-[38px] w-full rounded-lg border border-white/12 bg-[#0B0E13] px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        >
                          <option value="">Tümü</option>
                          {SHADER_LOADERS.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Category */}
                    {currentCategoryOptions.length > 0 && (
                      <div className="min-w-[155px] flex-1 sm:flex-none">
                        <label
                          htmlFor="filter-category"
                          className="mb-1 block text-xs text-slate-400"
                        >
                          Kategori
                        </label>
                        <select
                          id="filter-category"
                          value={selectedCategory}
                          onChange={(e) => setSelectedCategory(e.target.value)}
                          className="min-h-[38px] w-full rounded-lg border border-white/12 bg-[#0B0E13] px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        >
                          <option value="">Tüm kategoriler</option>
                          {currentCategoryOptions.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Sort */}
                    <div className="min-w-[150px] flex-1 sm:flex-none">
                      <label htmlFor="filter-sort" className="mb-1 block text-xs text-slate-400">
                        Sıralama
                      </label>
                      <select
                        id="filter-sort"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as SortIndex)}
                        className="min-h-[38px] w-full rounded-lg border border-white/12 bg-[#0B0E13] px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      >
                        <option value="downloads">En popüler</option>
                        <option value="relevance">En alakalı</option>
                        <option value="updated">Son güncellenen</option>
                        <option value="newest">En yeni</option>
                        <option value="follows">En çok takip edilen</option>
                      </select>
                    </div>

                    {/* Clear filters */}
                    {(effectiveVersion ||
                      effectiveModLoader ||
                      selectedCategory ||
                      selectedShaderLoader ||
                      searchInput) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory('');
                          setSelectedShaderLoader('');
                          setSearchInput('');
                          setPrefs((prev) => ({
                            ...prev,
                            filterByVersion: false,
                            filterByLoader: false,
                          }));
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-[#19202B] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-white/20 hover:text-white"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Filtreleri sıfırla
                      </button>
                    )}

                    <div className="ml-auto self-center font-mono text-xs tabular-nums text-slate-400">
                      {listLoading ? 'Yükleniyor...' : `${formatNumberTr(listTotal)} sonuç`}
                    </div>
                  </div>
                </div>

                {listError && (
                  <div className="rounded-xl border border-red-500/25 bg-red-500/10 p-5 text-sm text-red-200">
                    {listError}
                  </div>
                )}

                {listLoading ? (
                  renderSkeletonGrid(9)
                ) : listItems.length === 0 ? (
                  <div className="rounded-xl border border-white/8 bg-[#12171F] px-6 py-14 text-center">
                    <h2 className="text-base font-semibold text-white">
                      Sonuç bulunamadı
                    </h2>
                    <p className="mt-1 text-sm text-slate-400">
                      Arama kelimesini değiştirebilir veya sürüm/loader filtresini kapatıp tekrar deneyebilirsin.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('');
                        setSelectedShaderLoader('');
                        setPrefs((prev) => ({
                          ...prev,
                          filterByVersion: false,
                          filterByLoader: false,
                        }));
                      }}
                      className="mt-4 inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#06110D] hover:bg-emerald-400"
                    >
                      Sürüm filtresini kaldır ve tümünü göster
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {listItems.map((item) => (
                        <ProjectCard
                          key={item.project_id}
                          project={item}
                          isSaved={savedIdSet.has(item.project_id)}
                          activeVersion={prefs.gameVersion}
                          onOpen={handleOpenProject}
                          onToggleSave={handleToggleSaveFromCard}
                        />
                      ))}
                    </div>

                    {listItems.length < listTotal && (
                      <div className="flex justify-center pt-4">
                        <button
                          type="button"
                          onClick={handleLoadMore}
                          disabled={listLoadingMore}
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-white/12 bg-[#12171F] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:border-emerald-500/50 hover:text-emerald-300 disabled:opacity-60"
                        >
                          {listLoadingMore
                            ? 'Yükleniyor...'
                            : `Daha fazla ${
                                activeNav === 'mod' ||
                                activeNav === 'shader' ||
                                activeNav === 'resourcepack' ||
                                activeNav === 'modpack'
                                  ? getProjectTypePlural(activeNav).toLocaleLowerCase('tr-TR')
                                  : 'sonuç'
                              } yükle`}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>
            )}
          </div>
        </main>
      </div>

      {/* Optional First-Time / Settings Setup Modal */}
      {showSetupModal && (
        <OnboardingModal
          gameVersions={gameVersions}
          initialVersion={prefs.gameVersion}
          initialLoader={prefs.modLoader}
          onSave={handleSaveSetup}
          onSkip={handleSkipSetup}
          isFirstVisit={!prefs.onboardingDismissed}
        />
      )}

      {/* Download / Action Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-5 z-50 flex max-w-sm items-start gap-3 rounded-xl border border-emerald-500/30 bg-[#12171F] px-4 py-3 shadow-2xl"
        >
          <Download className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-white">{toast.title}</div>
            {toast.subtitle && (
              <div className="mt-0.5 font-mono text-xs text-slate-400">
                {toast.subtitle}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-1 shrink-0 text-slate-500 hover:text-white"
            aria-label="Bildirimi kapat"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
