/** Bundled as a data URL by scripts/build-client.mjs; vitest serves it as a URL in tests. */
declare module '*.png' {
  const url: string
  export default url
}
