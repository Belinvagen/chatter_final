"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

interface PreviewData {
  title: string;
  description: string;
  image: string;
  url: string;
}

export function LinkPreview({ url, isOwn }: { url: string; isOwn: boolean }) {
  const [data, setData] = useState<PreviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPreview = async () => {
      try {
        const res = await fetch(`/api/link-preview?url=${encodeURIComponent(url)}`);
        if (res.ok) {
          const json = await res.json();
          setData(json);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchPreview();
  }, [url]);

  if (loading || !data || (!data.title && !data.description && !data.image)) return null;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`mt-2 block overflow-hidden rounded-xl border transition-colors max-w-[350px] ${
        isOwn
          ? "border-white/20 bg-black/10 hover:bg-black/20"
          : "border-gray-200 bg-gray-50 hover:bg-gray-100"
      }`}
    >
      {data.image && (
        <div className="relative h-40 w-full overflow-hidden bg-black/5">
          <Image
            src={data.image}
            alt={data.title || "Link preview"}
            fill
            className="object-cover"
            unoptimized
          />
        </div>
      )}
      <div className="p-3">
        <h4 className={`truncate text-sm font-semibold ${isOwn ? "text-white" : "text-gray-800"}`}>
          {data.title}
        </h4>
        {data.description && (
          <p className={`mt-1 line-clamp-2 text-xs ${isOwn ? "text-white/80" : "text-gray-500"}`}>
            {data.description}
          </p>
        )}
        <p className={`mt-1 truncate text-[10px] ${isOwn ? "text-white/60" : "text-gray-400"}`}>
          {new URL(url).hostname}
        </p>
      </div>
    </a>
  );
}
