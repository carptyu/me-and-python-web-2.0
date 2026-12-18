interface ImportMetaEnv {
  readonly VITE_API_KEY: string;
  readonly DEV: boolean;
  // more env variables...
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** 這次部署的版本號（vite.config.ts 注入） */
declare const __BUILD_ID__: string;
