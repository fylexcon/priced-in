// The public GitHub link is shown only when PUBLIC_REPO_URL is set, so visitors never hit a 404
// while the repository is private. Read at build time (server-side); only https GitHub URLs are accepted.
export function publicRepoUrl(env = process.env) {
  const raw = typeof env.PUBLIC_REPO_URL === "string" ? env.PUBLIC_REPO_URL.trim() : "";
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.hostname !== "github.com" || !/^\/[\w.-]+\/[\w.-]+\/?$/.test(u.pathname)) return null;
    return u.origin + u.pathname.replace(/\/$/, "");
  } catch {
    return null;
  }
}
