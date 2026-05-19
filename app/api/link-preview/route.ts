import { NextResponse } from "next/server";
import * as cheerio from "cheerio";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get("url");

  if (!url) {
    return NextResponse.json({ error: "Missing URL parameter" }, { status: 400 });
  }

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "WhatsApp/2.21.12.21 A", // Some sites block bots without a valid UA
      },
      next: { revalidate: 3600 }, // Cache the preview for an hour
    });
    
    if (!response.ok) {
      throw new Error(`Failed to fetch: ${response.status}`);
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    const getMetaTag = (name: string) => {
      return (
        $(`meta[property="og:${name}"]`).attr("content") ||
        $(`meta[name="twitter:${name}"]`).attr("content") ||
        $(`meta[name="${name}"]`).attr("content")
      );
    };

    const title = getMetaTag("title") || $("title").text();
    const description = getMetaTag("description");
    const image = getMetaTag("image");

    return NextResponse.json({
      title: title || new URL(url).hostname,
      description: description || "",
      image: image || "",
      url,
    });
  } catch (error) {
    console.error("Link preview error:", error);
    return NextResponse.json(
      { error: "Failed to generate link preview" },
      { status: 500 }
    );
  }
}
