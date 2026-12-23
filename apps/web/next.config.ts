import type { NextConfig } from "next";

const previewFrameAncestors = [
  "'self'",
  ...(process.env.PREVIEW_FRAME_ANCESTORS ||
    process.env.NEXT_PUBLIC_PREVIEW_FRAME_ANCESTORS ||
    "http://localhost:3005")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
]
  .filter((value, index, list) => list.indexOf(value) === index)
  .join(" ");

const accountManagerBaseUrl = (
  process.env.NEXT_PUBLIC_CENTRAL_HUB_URL ||
  process.env.NEXT_PUBLIC_MCOM_SOLUTIONS_URL ||
  ""
).replace(/\/$/, "");
const accountManagerUrl = accountManagerBaseUrl
  ? `${accountManagerBaseUrl}/dashboard/account-manager`
  : "";

const nextConfig: NextConfig = {
  transpilePackages: ["@mcom/dashboard-access"],
  env: {
    NEXT_PUBLIC_ACCOUNT_MANAGER_URL: accountManagerUrl,
  },
  async redirects() {
    return [
      { source: "/campaign", destination: "/campaigns", permanent: true },
      { source: "/reward", destination: "/campaigns", permanent: true },
      { source: "/reward/:path*", destination: "/campaigns", permanent: true },
      { source: "/brands", destination: "/campaigns", permanent: true },
      { source: "/brands/:path*", destination: "/campaigns", permanent: true },
      { source: "/gift-cards", destination: "/campaigns", permanent: true },
      { source: "/gift-cards/:path*", destination: "/campaigns", permanent: true },
      { source: "/business", destination: "/business/signup", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/dashboard-access-preview",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors ${previewFrameAncestors};`,
          },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
      {
        source: "/dashboard-access-preview/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors ${previewFrameAncestors};`,
          },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
  images: {
    // Added placehold.co to remotePatterns to resolve next/image error
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/seed/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'unsplash.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'example.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'www.povuluk.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'via.placeholder.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'randomuser.me',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'api.qrserver.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'i.pravatar.cc',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'img.youtube.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;
