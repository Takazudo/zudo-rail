// Publishes doc/dist as an assets-only Worker.
export default {
  worker: {
    name: "zudo-rail-docs",
    compatibilityDate: "2026-09-24",
    domains: ["zudo-rail.zudolab.dev"],
    workersDev: false,
    previewUrls: true,
    assets: {
      htmlHandling: "auto-trailing-slash",
      notFoundHandling: "404-page",
    },
  },
};
