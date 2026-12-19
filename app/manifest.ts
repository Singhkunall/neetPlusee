import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'NEETPulse — NEET (UG) Preparation Studio',
    short_name: 'NEETPulse',
    description:
      'Distraction-free NCERT-aligned NEET (UG) preparation platform with line-by-line notes, PYQs, CBT mocks, and spaced-repetition Mistake Notebook.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F8FAFC',
    theme_color: '#0F172A',
    icons: [
      {
        src: '/favicon.ico',
        sizes: 'any',
        type: 'image/x-icon',
      },
    ],
  };
}
