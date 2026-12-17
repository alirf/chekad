/** @type {import('next').NextConfig} */
const internalService = (value, fallback) => (value || fallback).replace(/\/+$/, "");

const authUrl = internalService(process.env.AUTH_INTERNAL_URL, "http://auth-service:8000");
const applicationUrl = internalService(process.env.APPLICATION_INTERNAL_URL, "http://application-service:8000");
const peopleUrl = internalService(process.env.PEOPLE_INTERNAL_URL, "http://people-service:8000");
const contentUrl = internalService(process.env.CONTENT_INTERNAL_URL, "http://content-service:8000");

module.exports = {
  reactStrictMode: true,
  // Let the SEO proxy normalize trailing slashes together with tracking parameters.
  skipTrailingSlashRedirect: true,
  async rewrites() {
    // In production all API traffic must go through Nginx for TLS, origin checks and rate limits.
    if (process.env.NODE_ENV === "production" || (process.env.APP_ENV || "development").toLowerCase() === "production") return [];
    return [
      { source: "/api/auth/:path*", destination: authUrl + "/:path*" },
      { source: "/api/application/:path*", destination: applicationUrl + "/:path*" },
      { source: "/api/people/:path*", destination: peopleUrl + "/:path*" },
      { source: "/api/content/:path*", destination: contentUrl + "/:path*" },
    ];
  },
};
