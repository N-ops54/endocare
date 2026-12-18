
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
    // Must match BASE_PATH in .env / server (app served under /endocare/)
    base: '/endocare/',
    plugins: [react()],
    server: {
        host: '0.0.0.0',
        port: 5173,
        strictPort: true,
        proxy: {
            '/endocare/api': {
                target: 'http://127.0.0.1:4000',
                changeOrigin: true
            }
        }
    }
});
