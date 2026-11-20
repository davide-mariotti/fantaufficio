import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Published at davide-mariotti.github.io/fantaufficio/
export default defineConfig({
  base: '/fantaufficio/',
  plugins: [react()],
  // Firestore with its offline cache is most of the main chunk; face-api loads only when you take a photo.
  build: { chunkSizeWarningLimit: 1400 },
});
