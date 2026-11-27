"use client";
import { Plus, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DroneVideoPlayer } from "@/components/mirai/DroneVideoPlayer";
import { droneVideoSource, type DroneVideo } from "@/lib/drone-footage";
import { Field } from "./admin-ui";

export function DroneFootageEditor({
  videos,
  change,
  disabled,
}: {
  videos: DroneVideo[];
  change: (videos: DroneVideo[]) => void;
  disabled: boolean;
}) {
  function update(index: number, patch: Partial<DroneVideo>) {
    change(videos.map((video, i) => (i === index ? { ...video, ...patch } : video)));
  }
  return (
    <div className="space-y-6">
      <p className="text-sm leading-6 text-slate-600">
        Show buyers an aerial view of this plot and its surroundings. Add a YouTube, Vimeo, or
        hosted MP4/WebM link. Footage is optional.
      </p>
      {!videos.length && (
        <div className="rounded-xl border border-dashed bg-slate-50 px-6 py-10 text-center">
          <Video size={28} className="mx-auto text-[#9b6b31]" aria-hidden="true" />
          <h3 className="mt-3 font-semibold">Give buyers a view from above</h3>
          <p className="mt-2 text-sm text-slate-600">
            Add footage to help buyers see the layout, access roads and surrounding area.
          </p>
        </div>
      )}
      {videos.map((video, index) => (
        <div key={index} className="rounded-xl border p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="font-semibold">Video {index + 1}</h3>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={disabled}
              onClick={() => change(videos.filter((_, i) => i !== index))}
            >
              Remove video {index + 1}
            </Button>
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-4">
              <Field label={`Video ${index + 1} title`}>
                <input
                  value={video.title}
                  disabled={disabled}
                  maxLength={120}
                  placeholder="Aerial view of the plot"
                  onChange={(e) => update(index, { title: e.target.value })}
                />
              </Field>
              <Field
                label={`Video ${index + 1} link`}
                hint="Use a video link, rather than an embed code. Videos must allow playback on other websites."
              >
                <input
                  type="url"
                  aria-label={`Video ${index + 1} link`}
                  value={video.url}
                  disabled={disabled}
                  maxLength={2000}
                  placeholder="https://www.youtube.com/watch?v=..."
                  onChange={(e) => update(index, { url: e.target.value })}
                />
              </Field>
              {!!video.url && !droneVideoSource(video.url) && (
                <p role="alert" className="text-sm text-red-700">
                  Enter a valid HTTPS YouTube, Vimeo, MP4 or WebM link.
                </p>
              )}
            </div>
            <div>
              {droneVideoSource(video.url) && (
                <DroneVideoPlayer
                  key={video.url}
                  footage={{ ...video, title: video.title.trim() || "Aerial view of the plot" }}
                />
              )}
            </div>
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        disabled={disabled || videos.length >= 6}
        onClick={() => change([...videos, { title: "Aerial view of the plot", url: "" }])}
      >
        <Plus size={16} aria-hidden="true" /> Add drone footage
      </Button>
      <p className="text-xs text-slate-500">
        Up to 6 videos per plot. Save changes to make your updates available on the listing.
      </p>
    </div>
  );
}
