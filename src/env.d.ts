/// <reference types="vite/client" />
declare module '*.wasm?inline' { const data: string; export default data; }
