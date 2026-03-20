/* eslint-disable @typescript-eslint/no-var-requires */
const publishUrl = process.env.ESI_DESKTOP_RELEASE_PUBLISH_URL || null;

module.exports = {
  appId: "com.esi.desktop",
  productName: "Esi",
  asar: true,
  artifactName: "Esi Setup ${version}.${ext}",
  directories: {
    output: "dist"
  },
  files: ["src/main/**/*", "src/renderer/**/*"],
  win: {
    target: ["nsis"],
    artifactName: "Esi Setup ${version}.${ext}"
  },
  differentialPackage: true,
  publish: publishUrl
    ? [
        {
          provider: "generic",
          url: publishUrl,
        },
      ]
    : undefined,
  nsis: {
    oneClick: false,
    perMachine: false
  }
};

