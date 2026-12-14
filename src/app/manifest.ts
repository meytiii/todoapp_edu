import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "برمک | برنامه ریزی و مدیریت کارها",
    short_name: "برمک",
    description: "اداره کل آموزش و پرورش استان همدان",
    dir: "rtl",
    lang: "fa",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF8F3",
    theme_color: "#292929",
    icons: [
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
