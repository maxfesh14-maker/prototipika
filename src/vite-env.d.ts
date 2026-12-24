/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GEMMA_BUNDLE_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
