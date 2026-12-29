'use client';

import { useEffect } from 'react';

interface ProjectAccentProps {
  color?: string | null;
}

// Sets the artist's color on the document root so elements outside the page (the footer) can read it.
// With no color, nothing is set and they keep their teal fallback.
export default function ProjectAccent({ color }: ProjectAccentProps) {
  useEffect(() => {
    if (!color) return;
    document.documentElement.style.setProperty('--color-project-accent', color);
    return () => {
      document.documentElement.style.removeProperty('--color-project-accent');
    };
  }, [color]);

  return null;
}
