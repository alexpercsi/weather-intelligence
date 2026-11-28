/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * Public URL of this app's source code. Required for production builds: the map layer plugin is
   * GPL-2.0, so the deployed site must link to its corresponding source.
   */
  readonly VITE_SOURCE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
