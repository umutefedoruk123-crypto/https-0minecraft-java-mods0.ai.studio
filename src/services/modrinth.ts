import type {
  GameVersionTag,
  ProjectDetail,
  ProjectType,
  ProjectVersion,
  ReleaseChannel,
  SearchResponse,
  SortIndex,
} from '../types/minecraft';

const BASE_URL = 'https://api.modrinth.com/v2';

// Lightweight in-memory TTL cache to avoid redundant API hits when navigating
const cache = new Map<string, { expires: number; data: unknown }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const now = Date.now();
  const cached = cache.get(url);
  if (cached && cached.expires > now) {
    return cached.data as T;
  }

  const response = await fetch(url, {
    signal,
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Modrinth verisi alınamadı (HTTP ${response.status}).`);
  }

  const data = (await response.json()) as T;
  cache.set(url, { expires: now + CACHE_TTL_MS, data });
  return data;
}

export async function fetchGameVersions(signal?: AbortSignal): Promise<GameVersionTag[]> {
  return fetchJson<GameVersionTag[]>(`${BASE_URL}/tag/game_version`, signal);
}

export interface SearchParams {
  query?: string;
  projectType?: ProjectType;
  gameVersion?: string | null;
  loader?: string | null;
  category?: string | null;
  sort?: SortIndex;
  offset?: number;
  limit?: number;
}

export async function searchProjects(
  params: SearchParams,
  signal?: AbortSignal
): Promise<SearchResponse> {
  const facets: string[][] = [];

  if (params.projectType) {
    facets.push([`project_type:${params.projectType}`]);
  }

  if (params.gameVersion) {
    facets.push([`versions:${params.gameVersion}`]);
  }

  if (params.loader) {
    // Only apply mod loader facets to compatible project types
    const canApplyLoader =
      !params.projectType ||
      params.projectType === 'mod' ||
      params.projectType === 'modpack' ||
      params.projectType === 'shader';
    if (canApplyLoader) {
      facets.push([`categories:${params.loader}`]);
    }
  }

  if (params.category) {
    facets.push([`categories:${params.category}`]);
  }

  const sp = new URLSearchParams();
  if (params.query && params.query.trim()) {
    sp.set('query', params.query.trim());
  }
  if (facets.length > 0) {
    sp.set('facets', JSON.stringify(facets));
  }
  sp.set('index', params.sort ?? 'downloads');
  sp.set('offset', String(params.offset ?? 0));
  sp.set('limit', String(params.limit ?? 24));

  return fetchJson<SearchResponse>(`${BASE_URL}/search?${sp.toString()}`, signal);
}

export async function fetchProjectDetail(
  idOrSlug: string,
  signal?: AbortSignal
): Promise<ProjectDetail> {
  return fetchJson<ProjectDetail>(`${BASE_URL}/project/${encodeURIComponent(idOrSlug)}`, signal);
}

export async function fetchProjectVersions(
  idOrSlug: string,
  signal?: AbortSignal
): Promise<ProjectVersion[]> {
  return fetchJson<ProjectVersion[]>(
    `${BASE_URL}/project/${encodeURIComponent(idOrSlug)}/version`,
    signal
  );
}

export const MOD_LOADERS = [
  { id: 'fabric', label: 'Fabric', description: 'Hızlı, hafif ve en güncel sürüm desteği' },
  { id: 'forge', label: 'Forge', description: 'Klasik ve geniş içerikli mod kütüphanesi' },
  { id: 'neoforge', label: 'NeoForge', description: 'Modern sürümler için Forge devamı' },
  { id: 'quilt', label: 'Quilt', description: 'Fabric uyumlu esnek mod yükleyici' },
] as const;

export const SHADER_LOADERS = [
  { id: 'iris', label: 'Iris' },
  { id: 'optifine', label: 'OptiFine' },
  { id: 'canvas', label: 'Canvas' },
  { id: 'vanilla', label: 'Vanilla' },
] as const;

export const POPULAR_VERSIONS = [
  '1.21.11',
  '1.21.8',
  '1.21.5',
  '1.21.4',
  '1.21.1',
  '1.20.4',
  '1.20.1',
  '1.19.2',
  '1.18.2',
  '1.16.5',
  '1.12.2',
];

export const CATEGORY_OPTIONS: Record<ProjectType, Array<{ id: string; label: string }>> = {
  mod: [
    { id: 'optimization', label: 'Optimizasyon' },
    { id: 'adventure', label: 'Macera' },
    { id: 'mobs', label: 'Yaratıklar' },
    { id: 'decoration', label: 'Dekorasyon' },
    { id: 'technology', label: 'Teknoloji' },
    { id: 'magic', label: 'Büyü' },
    { id: 'equipment', label: 'Ekipman' },
    { id: 'worldgen', label: 'Dünya Üretimi' },
    { id: 'utility', label: 'Araçlar' },
    { id: 'food', label: 'Yemek' },
    { id: 'storage', label: 'Depolama' },
    { id: 'library', label: 'Kütüphane' },
  ],
  shader: [
    { id: 'realistic', label: 'Gerçekçi' },
    { id: 'semi-realistic', label: 'Yarı Gerçekçi' },
    { id: 'vanilla-like', label: 'Vanilla Benzeri' },
    { id: 'cartoon', label: 'Çizgi Film' },
    { id: 'fantasy', label: 'Fantastik' },
    { id: 'atmosphere', label: 'Atmosferik' },
    { id: 'shadows', label: 'Gölgeler' },
    { id: 'low', label: 'Düşük Sistem' },
    { id: 'medium', label: 'Orta Sistem' },
    { id: 'high', label: 'Yüksek Sistem' },
  ],
  resourcepack: [
    { id: 'realistic', label: 'Gerçekçi' },
    { id: 'simplistic', label: 'Minimalist' },
    { id: 'vanilla-like', label: 'Vanilla Benzeri' },
    { id: 'tweaks', label: 'İyileştirmeler' },
    { id: 'themed', label: 'Temalı' },
    { id: 'gui', label: 'Arayüz (GUI)' },
    { id: '16x', label: '16x' },
    { id: '32x', label: '32x' },
    { id: '64x', label: '64x' },
    { id: '128x', label: '128x' },
  ],
  modpack: [
    { id: 'optimization', label: 'Optimizasyon' },
    { id: 'adventure', label: 'Macera' },
    { id: 'kitchen-sink', label: 'Karışık' },
    { id: 'lightweight', label: 'Hafif' },
    { id: 'technology', label: 'Teknoloji' },
    { id: 'magic', label: 'Büyü' },
    { id: 'quests', label: 'Görevli' },
    { id: 'challenging', label: 'Zorlayıcı' },
    { id: 'multiplayer', label: 'Çok Oyunculu' },
  ],
};

export function getProjectTypeLabel(type: ProjectType): string {
  switch (type) {
    case 'mod':
      return 'Mod';
    case 'shader':
      return 'Shader';
    case 'resourcepack':
      return 'Kaynak Paketi';
    case 'modpack':
      return 'Mod Paketi';
  }
}

export function getProjectTypePlural(type: ProjectType): string {
  switch (type) {
    case 'mod':
      return 'Modlar';
    case 'shader':
      return 'Shaderlar';
    case 'resourcepack':
      return 'Kaynak Paketleri';
    case 'modpack':
      return 'Mod Paketleri';
  }
}

export function getLoaderLabel(loader: string): string {
  const map: Record<string, string> = {
    fabric: 'Fabric',
    forge: 'Forge',
    neoforge: 'NeoForge',
    quilt: 'Quilt',
    iris: 'Iris',
    optifine: 'OptiFine',
    canvas: 'Canvas',
    vanilla: 'Vanilla',
    minecraft: 'Vanilla',
    datapack: 'Veri Paketi',
    liteloader: 'LiteLoader',
    'legacy-fabric': 'Legacy Fabric',
    babric: 'Babric',
  };
  return map[loader.toLowerCase()] ?? loader.charAt(0).toUpperCase() + loader.slice(1);
}

export function getChannelLabel(channel: ReleaseChannel): string {
  switch (channel) {
    case 'release':
      return 'Kararlı';
    case 'beta':
      return 'Beta';
    case 'alpha':
      return 'Alpha';
  }
}

export function getCategoryLabel(cat: string): string {
  const map: Record<string, string> = {
    optimization: 'Optimizasyon',
    adventure: 'Macera',
    mobs: 'Yaratıklar',
    decoration: 'Dekorasyon',
    technology: 'Teknoloji',
    magic: 'Büyü',
    equipment: 'Ekipman',
    worldgen: 'Dünya Üretimi',
    utility: 'Araçlar',
    food: 'Yemek',
    storage: 'Depolama',
    library: 'Kütüphane',
    realistic: 'Gerçekçi',
    'semi-realistic': 'Yarı Gerçekçi',
    'vanilla-like': 'Vanilla Benzeri',
    cartoon: 'Çizgi Film',
    fantasy: 'Fantastik',
    atmosphere: 'Atmosferik',
    shadows: 'Gölgeler',
    simplistic: 'Minimalist',
    tweaks: 'İyileştirmeler',
    themed: 'Temalı',
    gui: 'Arayüz',
    'kitchen-sink': 'Karışık',
    lightweight: 'Hafif',
    quests: 'Görevli',
    challenging: 'Zorlayıcı',
    multiplayer: 'Çok Oyunculu',
    combat: 'Savaş',
    social: 'Sosyal',
    transportation: 'Ulaşım',
    cursed: 'İlginç',
    'game-mechanics': 'Oyun Mekanikleri',
    management: 'Yönetim',
    minigame: 'Mini Oyun',
    economy: 'Ekonomi',
    low: 'Düşük',
    medium: 'Orta',
    high: 'Yüksek',
    fabric: 'Fabric',
    forge: 'Forge',
    neoforge: 'NeoForge',
    quilt: 'Quilt',
    iris: 'Iris',
    optifine: 'OptiFine',
    canvas: 'Canvas',
    vanilla: 'Vanilla',
    minecraft: 'Minecraft',
  };
  return map[cat.toLowerCase()] ?? cat;
}

export function formatNumberTr(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace('.', ',')} Mn`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(value >= 10_000 ? 0 : 1).replace('.', ',')} B`;
  }
  return new Intl.NumberFormat('tr-TR').format(value);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
}

export function formatDateTr(isoString: string): string {
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function getCompatibilitySupport(
  side: string
): string {
  switch (side) {
    case 'required':
      return 'Zorunlu';
    case 'optional':
      return 'İsteğe bağlı';
    case 'unsupported':
      return 'Gerekmez';
    default:
      return 'Belirsiz';
  }
}

/**
 * Compares Minecraft version strings descending so newer versions appear first.
 */
export function compareGameVersionsDesc(a: string, b: string): number {
  const pa = a.split('.').map((p) => Number.parseInt(p, 10));
  const pb = b.split('.').map((p) => Number.parseInt(p, 10));
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const na = Number.isNaN(pa[i]) ? -1 : pa[i];
    const nb = Number.isNaN(pb[i]) ? -1 : pb[i];
    if (na !== nb) return nb - na;
  }
  return b.localeCompare(a);
}
