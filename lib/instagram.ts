const HOSTS = ["instagram.com", "www.instagram.com", "m.instagram.com"];
// /reel/KODE, /reels/KODE, /p/KODE, /tv/KODE, boleh diawali /username
const PATH_RE = /^\/(?:[\w.]+\/)?(reel|reels|p|tv)\/([\w-]+)\/?$/;

/** Ubah link Instagram ke bentuk bersih (tanpa utm, jplx, dll). null = link tidak valid. */
export function parseInstagramUrl(input: string) {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !HOSTS.includes(url.hostname)) return null;

  const match = url.pathname.match(PATH_RE);
  if (!match) return null;

  const type = match[1] === "reels" ? "reel" : match[1];
  const canonical = `https://www.instagram.com/${type}/${match[2]}/`;
  return { url: canonical, embedUrl: `${canonical}embed/` };
}