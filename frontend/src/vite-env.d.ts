/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />
// Env and PWA virtual-module typings.
interface ImportMetaEnv {
  /** Full API base including /api, e.g. https://api.example.com/api. Defaults to /api. */
  readonly VITE_API_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
