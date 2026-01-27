import { defineConfig } from 'tsup';

export default defineConfig({
    entry: [
        'src/server.ts',
        'src/scripts/startIngestionWorker.ts',
        'src/scripts/startPollingWorker.ts',
        'src/scripts/*.ts',
    ],
    outDir: 'dist',
    format: ['esm'],
    dts: false,
    target: 'node18',
    clean: true,
});
