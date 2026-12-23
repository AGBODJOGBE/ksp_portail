'use client';

import { useEffect, useRef } from 'react';
import type { FilmHandle } from './film-scene';

/**
 * Lance la scène 3D dans l'élément `.film` parent. Le moteur et Three.js sont téléchargés après l'affichage
 * de la page ; s'ils échouent (pas de WebGL, réseau coupé), la page passe en version posée (`calm`).
 */
export function FilmRunner() {
  const anchor = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = anchor.current?.closest<HTMLElement>('.film');
    if (!root) return;
    let cancelled = false;
    let handle: FilmHandle | undefined;
    const font = getComputedStyle(root).getPropertyValue('--font-ksp-film').trim();

    import('./film-scene')
      .then(({ mountFilm }) => (cancelled ? undefined : mountFilm(root, font ? { font } : {})))
      .then((mounted) => {
        if (cancelled) mounted?.dispose();
        else handle = mounted;
      })
      .catch(() => {
        if (!cancelled) root.classList.add('calm', 'ready');
      });

    return () => {
      cancelled = true;
      handle?.dispose();
    };
  }, []);

  return <span ref={anchor} hidden />;
}
