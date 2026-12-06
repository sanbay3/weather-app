import { Noto_Sans_JP } from "next/font/google";
import "./globals.css";

// next/font/google は、ビルド時にフォントをダウンロードして自分のサイトから配信してくれる
// （表示のたびに Google のサーバーへ取りに行かないので速く、安定する）
// subsets に "japanese" は指定できないが、日本語の文字も自動で分割読み込みされる
const notoSansJP = Noto_Sans_JP({
  variable: "--font-noto-sans-jp", // CSS変数としてフォント名を受け取る（globals.cssで使う）
  subsets: ["latin"],
});

export const metadata = {
  title: "そらもよう - 天気アプリ",
  description: "都市名で現在の天気と3日間の予報を調べられるアプリ",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ja" className={`${notoSansJP.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
