"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { post, usePropertyResource } from "@/lib/property-api";
import { getAccessToken } from "@/lib/session";

type Update = { id: string; milestone: string; description: string; videoUrl: string | null; photoMime: string | null; createdAt: string };
function ProgressPhoto({ id, mime }: { id: string; mime: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let active = true;
    let objectUrl = "";
    void (async () => {
      try {
        const token = await getAccessToken();
        const base = process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV !== "production" ? "http://localhost:4000/api/v1" : "");
        const response = await fetch(`${base.replace(/\/$/, "")}/land-progress/media/${id}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) return;
        objectUrl = URL.createObjectURL(await response.blob());
        if (active) setSrc(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      } catch { /* The timeline remains available if media cannot be loaded. */ }
    })();
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [id]);
  if (!src) return null;
  return mime.startsWith("video/")
    ? <video src={src} controls className="mt-3 max-h-72 rounded-xl" />
    : <img src={src} alt="Land progress" className="mt-3 max-h-72 rounded-xl object-cover" />;
}
function Timeline({ items }: { items: Update[] }) {
  return items.length ? <ol className="land-timeline mt-4 space-y-5">
    {items.map((item) => <li key={item.id} className="pl-5">
      <p className="text-xs text-muted-foreground">{new Date(item.createdAt).toLocaleDateString("en-GB", { timeZone: "Africa/Lagos" })}</p>
      <h3 className="font-semibold">{item.milestone}</h3>
      <p className="whitespace-pre-wrap text-sm">{item.description}</p>
      {item.photoMime && <ProgressPhoto id={item.id} mime={item.photoMime} />}
      {item.videoUrl && <a href={item.videoUrl} target="_blank" rel="noreferrer" className="text-sm underline">View drone footage</a>}
    </li>)}
  </ol> : <p className="mt-3 text-sm text-muted-foreground">Progress updates will appear here when published.</p>;
}
export function LandProgressCustomer({ code }: { code: string }) {
  const data = usePropertyResource<Update[]>(`/purchases/${encodeURIComponent(code)}/progress`);
  return <section className="surface mt-6 p-5 sm:p-7">
    <h2 className="text-xl font-semibold">Land progress timeline</h2>
    {data.error && <p role="alert">{data.error}</p>}
    {data.data && <Timeline items={data.data} />}
  </section>;
}
export function LandProgressAdmin({ purchaseId }: { purchaseId: string }) {
  const path = `/admin/land-progress/${purchaseId}`;
  const data = usePropertyResource<Update[]>(path);
  const [milestone, setMilestone] = useState("");
  const [description, setDescription] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function publish() {
    setBusy(true); setError("");
    try {
      if (file && file.size > 5 * 1024 * 1024) throw new Error("Choose media up to 5 MB.");
      const base64 = file ? await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      }) : "";
      await post(path, { milestone, description, ...(videoUrl ? { videoUrl } : {}), ...(file ? { photo: { mime: file.type, base64 } } : {}) });
      setMilestone(""); setDescription(""); setVideoUrl(""); setFile(null); data.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not publish update."); }
    finally { setBusy(false); }
  }
  return <section className="mt-6 border-t pt-5">
    <h3 className="text-lg font-semibold">Land progress</h3>
    <form className="mt-3 grid gap-3" onSubmit={(e) => { e.preventDefault(); void publish(); }}>
      <label>Milestone<input className="filter-select block w-full" required minLength={3} maxLength={100} value={milestone} onChange={(e) => setMilestone(e.target.value)} placeholder="Fencing started" /></label>
      <label>Update<textarea className="block w-full rounded-lg border p-2" required minLength={5} maxLength={3000} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
      <label>Progress photo or drone video (up to 5 MB)<input className="block" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" onChange={(e) => setFile(e.target.files?.[0] || null)} /></label>
      <label>Drone video link<input className="filter-select block w-full" type="url" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} /></label>
      <Button disabled={busy}>{busy ? "Publishing…" : "Publish and notify buyer"}</Button>
      {(error || data.error) && <p role="alert">{error || data.error}</p>}
    </form>
    {data.data && <Timeline items={data.data} />}
  </section>;
}
