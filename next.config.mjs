/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // No revelar el framework en la cabecera X-Powered-By.
  poweredByHeader: false,
  // Cloudflare Pages no ejecuta el optimizador de imágenes de Next.js:
  // se sirven los archivos originales de /public.
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
