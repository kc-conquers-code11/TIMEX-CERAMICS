import type { Metadata } from "next";
import { WatchAndChooseClient } from "@/components/watch-and-choose/WatchAndChooseClient";
import { getSeoMetadata, buildPageMetadata } from "@/services/seo";
import { getPublishedWatchAndChooseVideos } from "@/services/pagesServer";
import { WATCH_AND_CHOOSE_VIDEOS } from "@/data/watchAndChoose";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoMetadata("/watch-and-choose", {
    title: "Watch and Choose | Tile Videos, Design Ideas & Inspiration – Timex Ceramic",
    description:
      "Explore tile videos, product highlights, design tips, trends and real-space inspiration through YouTube Shorts and Instagram Reels at Timex Ceramic.",
    ogImage: "/images/instagram/ig-1.jpg",
    twitterImage: "/images/instagram/ig-1.jpg",
  });
  return buildPageMetadata(seo);
}

export default async function WatchAndChoosePage() {
  const initialVideos = await getPublishedWatchAndChooseVideos(WATCH_AND_CHOOSE_VIDEOS);
  return <WatchAndChooseClient initialVideos={initialVideos} />;
}
