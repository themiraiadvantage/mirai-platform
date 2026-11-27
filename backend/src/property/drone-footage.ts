export function isDroneVideoUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
    const host = url.hostname.toLowerCase();
    if (
      [
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "youtube-nocookie.com",
        "www.youtube-nocookie.com",
      ].includes(host)
    ) {
      const id =
        url.pathname === "/watch"
          ? url.searchParams.get("v") || ""
          : url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)\/?$/)?.[1] || "";
      return /^[\w-]{11}$/.test(id);
    }
    if (host === "youtu.be") return /^[\w-]{11}$/.test(url.pathname.slice(1).replace(/\/$/, ""));
    if (["vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(host))
      return /^\/(?:video\/)?\d+(?:\/[a-f0-9]+)?\/?$/i.test(url.pathname);
    return (
      /\.(mp4|webm)$/i.test(url.pathname) && !["localhost", "127.0.0.1", "[::1]"].includes(host)
    );
  } catch {
    return false;
  }
}
