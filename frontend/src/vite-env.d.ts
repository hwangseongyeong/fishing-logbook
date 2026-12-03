/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 카카오 JavaScript 키 (frontend/.env.local, 커밋 금지) */
  readonly VITE_KAKAO_MAP_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
