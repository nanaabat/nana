/* eslint-disable @typescript-eslint/no-var-requires */
const publishUrl = process.env.ESI_DESKTOP_RELEASE_PUBLISH_URL || null;
const publisherName = process.env.ESI_DESKTOP_PUBLISHER_NAME || null;
const timestampServer = process.env.ESI_WIN_SIGN_TIMESTAMP_URL || "http://timestamp.digicert.com";

module.exports = {
  appId: "com.esi.desktop",
  productName: "Esi",
  asar: true,
  artifactName: "Esi Setup ${version}.${ext}",
  directories: {
    output: "dist"
  },
  files: [
    "src/main/**/*",
    "src/renderer/preload.js",
    "src/renderer/dist/**/*"
  ],
  win: {
    target: ["nsis"],
    artifactName: "Esi Setup ${version}.${ext}",
    ...(publisherName ? { publisherName: [publisherName] } : {}),
    timeStampServer: timestampServer,
    rfc3161TimeStampServer: timestampServer,
  },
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

