/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // University photos come only from Wikimedia Commons (with attribution).
    remotePatterns: [
      { protocol: "https", hostname: "upload.wikimedia.org", pathname: "/**" },
      { protocol: "https", hostname: "thumb.wikimedia.org", pathname: "/**" },
    ],
  },
};
export default nextConfig;
