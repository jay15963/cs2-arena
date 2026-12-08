/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />
/// <reference types="vite-plugin-pwa/info" />

interface ImportMetaEnv {
  /** Base pública do app (definida pelo workflow de deploy: "/{repo}/"). */
  readonly BASE_PATH?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** Versão do app injetada pelo Vite (`define`), exibida no rodapé do drawer. */
declare const __APP_VERSION__: string
