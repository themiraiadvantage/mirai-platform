export type DroneVideo = { title: string; url: string };

export function droneVideoSource(value: string): { kind: "embed" | "video"; src: string } | null {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    const host = url.hostname.toLowerCase();
    let id = "";
    if (
      [
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "youtube-nocookie.com",
        "www.youtube-nocookie.com",
      ].includes(host)
    ) {
      id =
        url.pathname === "/watch"
          ? url.searchParams.get("v") || ""
          : url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)\/?$/)?.[1] || "";
    } else if (host === "youtu.be") {
      id = url.pathname.slice(1).replace(/\/$/, "");
    }
    if (/^[\w-]{11}$/.test(id))
      return { kind: "embed", src: `https://www.youtube-nocookie.com/embed/${id}` };
    if (
      [
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "youtube-nocookie.com",
        "www.youtube-nocookie.com",
        "youtu.be",
      ].includes(host)
    )
      return null;
    if (["vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(host)) {
      const match = url.pathname.match(/^\/(?:video\/)?(\d+)(?:\/([a-f0-9]+))?\/?$/);
      if (match) {
        const hash = match[2] || url.searchParams.get("h");
        return {
          kind: "embed",
          src: `https://player.vimeo.com/video/${match[1]}${hash && /^[a-f0-9]+$/i.test(hash) ? `?h=${hash}` : ""}`,
        };
      }
      return null;
    }
    if (
      /\.(mp4|webm)$/i.test(url.pathname) &&
      !["localhost", "127.0.0.1", "[::1]"].includes(host)
    ) {
      return { kind: "video", src: url.href };
    }
    return null;
  } catch {
    return null;
  }
}
