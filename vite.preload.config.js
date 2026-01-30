import { defineConfig } from 'vite';
import path from 'path';
export default defineConfig({
    build: {
        lib: {
            entry: path.resolve(__dirname, 'electron/preload.ts'),
            formats: ['cjs'],
            fileName: function () { return 'preload.js'; },
        },
        outDir: 'dist-electron',
        emptyOutDir: false,
        rollupOptions: {
            external: ['electron'],
        },
    },
});
