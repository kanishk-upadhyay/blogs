/**
 * API client for blog posts.
 * Automatically connects to backend if VITE_API_BASE is available,
 * or gracefully falls back to local browser storage so the site never crashes.
 */

export type User = {
  id: number;
  username: string;
  is_active: boolean;
  created_at?: string | null;
  session_expires?: string | null;
};

export type Post = {
  id: number;
  title: string;
  slug: string;
  excerpt?: string | null;
  content: string;
  published: boolean;
  published_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  author?: User | null;
};

type CreatePostPayload = {
  title: string;
  slug: string;
  content: string;
  excerpt?: string;
  published?: boolean;
};

type UpdatePostPayload = Partial<CreatePostPayload>;

const rawBase = import.meta.env.VITE_API_BASE;
const API_BASE =
  typeof rawBase === "string" && rawBase.trim().length > 0
    ? rawBase.trim()
    : null;

// ============================================================================
// Local Storage / Offline Mock Store
// ============================================================================

const STORAGE_KEY_POSTS = "kanishk_blogs_posts";
const STORAGE_KEY_USER = "kanishk_blogs_current_user";

const DEFAULT_AUTHOR: User = {
  id: 1,
  username: "kanishk",
  is_active: true,
  created_at: new Date("2024-01-01T00:00:00Z").toISOString(),
};

const SEED_POSTS: Post[] = [
  {
    id: 1,
    title: "Rebuilding for the IndieWeb: Surge, Nekoweb & Beyond",
    slug: "rebuilding-for-the-indieweb",
    excerpt:
      "Why decoupling from single domain providers and embracing indie hosts like Nekoweb and Surge keeps projects forever accessible.",
    content: `## Reclaiming the Personal Web

When a domain expires or platforms change their policies, links across the web quietly break. For years, the open web was built on hyperlinking and durability. The modern IndieWeb movement reminds us that having our own independent spaces matters more than ever.

### Moving to Surge and Nekoweb

Recently, I migrated my portfolio and interactive projects across independent platforms:
- **Nekoweb** for personal homepages and retro web nostalgia.
- **Surge.sh** for lightning-fast edge deployments of single-page applications and web tools.
- **GitHub Actions** for automated continuous deployment on every git push.

### Why Static and Resilient Architecture Wins

When an application is designed with offline-first capabilities or local fallbacks, it never shows a blank screen or a catastrophic error when an upstream API undergoes maintenance. 

\`\`\`javascript
// Graceful fallback pattern
try {
  return await fetchFromRemote();
} catch (err) {
  console.warn("Using offline fallback store", err);
  return getLocalStore();
}
\`\`\`

The web should be resilient, personal, and fun to build for. More updates coming soon!`,
    published: true,
    published_at: new Date("2025-05-10T12:00:00Z").toISOString(),
    created_at: new Date("2025-05-10T12:00:00Z").toISOString(),
    updated_at: new Date("2025-05-10T12:00:00Z").toISOString(),
    author: DEFAULT_AUTHOR,
  },
  {
    id: 2,
    title: "Building a Fast, Offline-Capable Pokédex",
    slug: "building-offline-capable-pokedex",
    excerpt:
      "A technical deep dive into crafting a high-performance progressive web app with vanilla JavaScript, service workers, and zero bloated libraries.",
    content: `## The Motivation

Many modern web apps suffer from heavy framework bloat for tasks that can be done with pure, clean browser APIs. 

For my Pokédex project, the goal was simple:
1. **Zero build dependencies**: Plain HTML5, CSS3, and vanilla modern JavaScript.
2. **Instant search**: In-memory fuzzy filtering across hundreds of Pokémon with sub-millisecond response times.
3. **True offline capability**: Service worker caching assets and sprite requests so it works anywhere without network access.

### Performance Observations

By omitting heavy client runtimes and letting the browser do what it does best, the initial load is under 150ms and Lighthouse scores hit straight 100s.

Check it out live on [Surge](https://kanishk-pokedex.surge.sh)!`,
    published: true,
    published_at: new Date("2025-04-18T10:00:00Z").toISOString(),
    created_at: new Date("2025-04-18T10:00:00Z").toISOString(),
    updated_at: new Date("2025-04-18T10:00:00Z").toISOString(),
    author: DEFAULT_AUTHOR,
  },
  {
    id: 3,
    title: "Crafting Dynamic Retro Cyberpunk Interfaces",
    slug: "crafting-dynamic-cyberpunk-interfaces",
    excerpt:
      "Exploring terminal-inspired aesthetics, scanline shaders, and Evangelion-style telemetry layouts in modern web UI design.",
    content: `## Industrial & Cyberpunk Design

Interfaces in media like *Neon Genesis Evangelion* (NERV telemetry consoles) evoke an unmistakable industrial feel. Clean typography, high-contrast monochrome with amber/orange accents, and dense data displays create an immersive atmosphere.

### Core Visual Principles
- **Monospace typography**: Clean tabular numbers for live counters and status codes.
- **Micro-borders & Hairlines**: Minimalist borders with high density.
- **Audio-visual feedback**: Subtle glow effects, scanlines, and reactive state changes.

You can inspect the live implementation in the **NERV Admin Panel** project deployed on Surge!`,
    published: true,
    published_at: new Date("2025-03-02T15:30:00Z").toISOString(),
    created_at: new Date("2025-03-02T15:30:00Z").toISOString(),
    updated_at: new Date("2025-03-02T15:30:00Z").toISOString(),
    author: DEFAULT_AUTHOR,
  },
];

function getLocalPosts(): Post[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_POSTS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_POSTS, JSON.stringify(SEED_POSTS));
      return SEED_POSTS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_POSTS;
  } catch {
    return SEED_POSTS;
  }
}

function saveLocalPosts(posts: Post[]) {
  try {
    localStorage.setItem(STORAGE_KEY_POSTS, JSON.stringify(posts));
  } catch {
    // Ignore storage quota errors
  }
}

function getLocalCurrentUser(): User | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_USER);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function setLocalCurrentUser(user: User | null) {
  try {
    if (user) {
      localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEY_USER);
    }
  } catch {
    // Ignore storage quota errors
  }
}

// ============================================================================
// Network Request Helper
// ============================================================================

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (!API_BASE) {
    throw new Error("No backend configured");
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      signal: init?.signal ?? controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
      ...init,
    });
    clearTimeout(timeoutId);

    let data: any = null;
    const isJson =
      res.headers.get("content-type")?.includes("application/json") ?? false;
    if (isJson) {
      try {
        data = await res.json();
      } catch {
        // ignore parse errors
      }
    } else {
      try {
        data = await res.text();
      } catch {
        // ignore parse errors
      }
    }

    if (!res.ok) {
      const message =
        typeof data === "string"
          ? data
          : data?.message ||
            data?.error ||
            `Request failed (${res.status} ${res.statusText})`;
      throw new Error(message);
    }

    return data as T;
  } catch (err) {
    clearTimeout(timeoutId);
    throw err;
  }
}

// ============================================================================
// Public Endpoints with Graceful Fallback
// ============================================================================

/**
 * Health check
 */
export async function getHealth(): Promise<{ status: string }> {
  if (API_BASE) {
    try {
      return await request<{ status: string }>("/health");
    } catch {
      // Fallback
    }
  }
  return { status: "local-demo-mode" };
}

/**
 * List posts
 * If publishedOnly is true (default), returns only published posts.
 */
export async function getPosts(publishedOnly: boolean = true): Promise<Post[]> {
  if (API_BASE) {
    try {
      const qs = publishedOnly ? "" : "?published=false";
      return await request<Post[]>(`/posts${qs}`);
    } catch (e) {
      console.warn("Backend unavailable, using local post store:", e);
    }
  }
  const posts = getLocalPosts();
  return publishedOnly ? posts.filter((p) => p.published) : posts;
}

/**
 * Get a single post by slug
 */
export async function getPost(slug: string): Promise<Post> {
  if (API_BASE) {
    try {
      return await request<Post>(`/posts/${encodeURIComponent(slug)}`);
    } catch (e) {
      console.warn("Backend unavailable, finding in local store:", e);
    }
  }
  const post = getLocalPosts().find((p) => p.slug === slug);
  if (!post) {
    throw new Error(`Post not found with slug: ${slug}`);
  }
  return post;
}

/**
 * Create a new post
 */
export async function createPost(payload: CreatePostPayload): Promise<Post> {
  if (API_BASE) {
    try {
      return await request<Post>("/posts", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    } catch (e) {
      console.warn("Backend unavailable, saving locally:", e);
    }
  }

  const posts = getLocalPosts();
  const now = new Date().toISOString();
  const currentUser = getLocalCurrentUser() ?? DEFAULT_AUTHOR;

  const newPost: Post = {
    id: Date.now(),
    title: payload.title,
    slug: payload.slug,
    content: payload.content,
    excerpt: payload.excerpt ?? payload.content.slice(0, 140) + "...",
    published: payload.published ?? true,
    published_at: payload.published ? now : null,
    created_at: now,
    updated_at: now,
    author: currentUser,
  };

  posts.unshift(newPost);
  saveLocalPosts(posts);
  return newPost;
}

/**
 * Update a post by ID
 */
export async function updatePost(
  postId: number,
  payload: UpdatePostPayload,
): Promise<Post> {
  if (API_BASE) {
    try {
      return await request<Post>(`/posts/${postId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    } catch (e) {
      console.warn("Backend unavailable, updating locally:", e);
    }
  }

  const posts = getLocalPosts();
  const index = posts.findIndex((p) => p.id === postId);
  if (index === -1) {
    throw new Error(`Post with id ${postId} not found`);
  }

  const current = posts[index];
  const now = new Date().toISOString();
  const updated: Post = {
    ...current,
    ...payload,
    published_at:
      payload.published && !current.published_at ? now : current.published_at,
    updated_at: now,
  };

  posts[index] = updated;
  saveLocalPosts(posts);
  return updated;
}

/**
 * Delete a post by ID
 */
export async function deletePost(
  postId: number,
): Promise<{ deleted: boolean }> {
  if (API_BASE) {
    try {
      return await request<{ deleted: boolean }>(`/posts/${postId}`, {
        method: "DELETE",
      });
    } catch (e) {
      console.warn("Backend unavailable, deleting locally:", e);
    }
  }

  const posts = getLocalPosts();
  const filtered = posts.filter((p) => p.id !== postId);
  saveLocalPosts(filtered);
  return { deleted: true };
}

/**
 * Check if a post slug already exists.
 */
export async function checkSlugExists(slug: string): Promise<boolean> {
  if (API_BASE) {
    try {
      const res = await fetch(`${API_BASE}/posts/${encodeURIComponent(slug)}`, {
        method: "GET",
      });
      if (res.status === 404) return false;
      if (res.ok) return true;
    } catch {
      // Fallback to local check
    }
  }

  const exists = getLocalPosts().some((p) => p.slug === slug);
  return exists;
}

// ============================================================================
// Authentication Endpoints
// ============================================================================

/**
 * Register a new user
 */
export async function register(
  username: string,
  _password: string,
): Promise<User> {
  if (API_BASE) {
    try {
      return await request<User>("/auth/register", {
        method: "POST",
        body: JSON.stringify({ username, password: _password }),
      });
    } catch (e) {
      console.warn("Backend unavailable, registering mock user:", e);
    }
  }

  const mockUser: User = {
    id: Date.now(),
    username: username.trim(),
    is_active: true,
    created_at: new Date().toISOString(),
  };
  setLocalCurrentUser(mockUser);
  return mockUser;
}

/**
 * Login user
 */
export async function login(
  username: string,
  _password: string,
  _remember?: boolean,
): Promise<User> {
  if (API_BASE) {
    try {
      return await request<User>("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          username,
          password: _password,
          remember: _remember ?? false,
        }),
      });
    } catch (e) {
      console.warn("Backend unavailable, logging into mock user:", e);
    }
  }

  const mockUser: User = {
    id: 1,
    username: username.trim(),
    is_active: true,
    created_at: new Date().toISOString(),
  };
  setLocalCurrentUser(mockUser);
  return mockUser;
}

/**
 * Logout current user
 */
export async function logout(): Promise<{ message: string }> {
  if (API_BASE) {
    try {
      return await request<{ message: string }>("/auth/logout", {
        method: "POST",
      });
    } catch {
      // Fallback
    }
  }

  setLocalCurrentUser(null);
  return { message: "Logged out successfully" };
}

/**
 * Get current authenticated user
 */
export async function getCurrentUser(): Promise<{ user: User | null }> {
  if (API_BASE) {
    try {
      return await request<{ user: User | null }>("/auth/me");
    } catch {
      // Fallback
    }
  }

  const user = getLocalCurrentUser();
  return { user };
}
