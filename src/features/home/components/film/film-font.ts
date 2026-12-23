import localFont from 'next/font/local';

/**
 * Police large de l'animation (Archivo, axes de graisse et de largeur), hébergée par le site. Elle sert aussi
 * à dessiner les mots géants de la scène. Chargée seulement sur l'accueil : 90 Ko.
 */
export const filmFont = localFont({
  src: '../../../../../node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  variable: '--font-ksp-film',
  declarations: [{ prop: 'font-stretch', value: '62% 125%' }],
  fallback: ['Arial'],
});
