import type { Metadata } from "next";
import "./globals.css";

const siteUrl = "https://mancha-v01.siounexzhao.chatgpt.site";

export const metadata: Metadata = {
  title: "漫茬｜找出镜头里的异常",
  description: "找出漫剧画面中的异常，通关解锁动态成片。",
  openGraph: {
    title: "漫茬｜找出镜头里的异常",
    description: "找出漫剧画面中的异常，通关解锁动态成片。",
    type: "website",
    url: siteUrl,
    images: [
      {
        url: `${siteUrl}/og.png`,
        width: 1757,
        height: 903,
        alt: "漫茬｜找出镜头里的异常",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "漫茬｜找出镜头里的异常",
    description: "找出漫剧画面中的异常，通关解锁动态成片。",
    images: [`${siteUrl}/og.png`],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
