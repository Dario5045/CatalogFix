/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Cloudflare Pages no ejecuta el optimizador de imágenes de Next.js:
  // se sirven los archivos originales de /public.
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
