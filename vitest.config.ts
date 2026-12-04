/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';

// Vitest through Astro's Vite config, so tests can render .astro components.
export default getViteConfig({ test: {} });
