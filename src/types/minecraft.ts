export type ProjectType = 'mod' | 'shader' | 'resourcepack' | 'modpack';

export type NavSection = 'discover' | 'mod' | 'shader' | 'resourcepack' | 'modpack' | 'saved';

export type SortIndex = 'relevance' | 'downloads' | 'follows' | 'newest' | 'updated';

export type ReleaseChannel = 'release' | 'beta' | 'alpha';

export interface GameVersionTag {
  version: string;
  version_type: 'release' | 'snapshot' | 'alpha' | 'beta';
  date: string;
  major: boolean;
}

export interface SearchHit {
  project_id: string;
  project_type: ProjectType;
  slug: string;
  author: string;
  title: string;
  description: string;
  categories: string[];
  display_categories?: string[];
  versions: string[];
  downloads: number;
  follows: number;
  icon_url: string | null;
  date_created: string;
  date_modified: string;
  latest_version: string;
  license: string;
  gallery?: string[];
  featured_gallery?: string | null;
  color?: number | null;
}

export interface SearchResponse {
  hits: SearchHit[];
  offset: number;
  limit: number;
  total_hits: number;
}

export interface GalleryImage {
  url: string;
  featured: boolean;
  title: string | null;
  description: string | null;
  created: string;
  ordering: number;
}

export interface ProjectDetail {
  id: string;
  slug: string;
  project_type: ProjectType;
  title: string;
  description: string;
  body: string;
  categories: string[];
  additional_categories?: string[];
  client_side: string;
  server_side: string;
  game_versions: string[];
  loaders: string[];
  downloads: number;
  followers: number;
  icon_url: string | null;
  published: string;
  updated: string;
  license: {
    id: string;
    name: string;
    url: string | null;
  } | null;
  source_url: string | null;
  issues_url: string | null;
  wiki_url: string | null;
  discord_url: string | null;
  gallery: GalleryImage[];
}

export interface VersionFile {
  hashes: {
    sha512?: string;
    sha1?: string;
  };
  url: string;
  filename: string;
  primary: boolean;
  size: number;
  file_type?: string | null;
}

export interface ProjectVersion {
  id: string;
  project_id: string;
  name: string;
  version_number: string;
  changelog: string;
  date_published: string;
  downloads: number;
  version_type: ReleaseChannel;
  game_versions: string[];
  loaders: string[];
  files: VersionFile[];
  featured: boolean;
}

export interface UserPreferences {
  gameVersion: string | null;
  modLoader: string | null;
  onboardingDismissed: boolean;
  filterByVersion: boolean;
  filterByLoader: boolean;
}

export interface SavedProjectItem {
  project_id: string;
  project_type: ProjectType;
  slug: string;
  title: string;
  author: string;
  description: string;
  icon_url: string | null;
  downloads: number;
  date_modified: string;
  categories: string[];
  versions: string[];
}
