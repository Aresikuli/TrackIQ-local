import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'demo-data', test: /src\/data\// },
            { name: 'three-core', test: /three\.core\.js/ },
          ],
        },
      },
    },
  },
})
