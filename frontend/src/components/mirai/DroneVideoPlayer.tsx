"use client";
import { useState } from "react";
import { Play, ExternalLink } from "lucide-react";
import { droneVideoSource, type DroneVideo } from "@/lib/drone-footage";

export function DroneVideoPlayer({ footage }: { footage: DroneVideo }) {
  const [playing, setPlaying] = useState(false);
  const source = droneVideoSource(footage.url);
  if (!source) return null;
  return (
    <div>
      <div className="aspect-video overflow-hidden rounded-xl bg-[#00101A]">
        {source.kind === "video" ? (
          <video
            className="h-full w-full"
            controls
            playsInline
            preload="metadata"
            src={source.src}
            aria-label={footage.title}
          >
            Your browser cannot play this video. <a href={source.src}>Open drone footage</a>
          </video>
        ) : playing ? (
          <iframe
            className="h-full w-full border-0"
            src={source.src}
            title={footage.title}
            allow="fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button
            type="button"
            className="flex h-full w-full flex-col items-center justify-center gap-4 px-6 py-8 text-white transition hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#DF9F53]"
            onClick={() => setPlaying(true)}
            aria-label={`Watch ${footage.title}`}
          >
            <span className="flex size-14 items-center justify-center rounded-full border border-[#DF9F53]/50 bg-[#DF9F53]/15 text-[#DF9F53]">
              <Play size={24} aria-hidden="true" />
            </span>
            <span className="text-sm font-medium">Watch drone footage</span>
          </button>
        )}
      </div>
      <div className="mt-3 flex items-start justify-between gap-3">
        <p className="break-words text-sm font-medium">{footage.title}</p>
        <a
          href={footage.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground underline underline-offset-4"
        >
          Open video <ExternalLink size={12} aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
