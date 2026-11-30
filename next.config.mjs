/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export", // Cloudflare Pages 向けに静的ファイルとして書き出す
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
