/*
 * Tarifs d'exemple des panneaux de l'animation.
 *
 * À REMPLACER par les montants de la gateway avant la mise en production : un prix est calculé par le
 * backend (CONTRIBUTING, règle 2). Tous les calculs provisoires sont réunis ici, et nulle part ailleurs.
 */

export type Place = 'bureau' | 'logement' | 'jardin';
export type Frequency = 'jour' | 'semaine' | 'une';

const HALF_THOUSAND = 500;

/** Estimation d'un nettoyage, arrondie à 500 FCFA. */
export function cleaningEstimate(place: Place, frequency: Frequency, area: number): number {
  const surface = 0.45 + (0.55 * area) / 100;
  const monthly = place === 'bureau' ? 200_000 : 240_000;
  const weeklyShare = place === 'bureau' ? 0.3 : 0.25;
  const price =
    frequency === 'une' ? 45_000 * surface : monthly * surface * (frequency === 'jour' ? 1 : weeklyShare);
  return Math.round(price / HALF_THOUSAND) * HALF_THOUSAND;
}

/** Part du propriétaire : loyers encaissés moins 10 % de commission. */
export function ownerShare(homes: number, rent: number): number {
  return Math.round(homes * rent * 0.9);
}

/** Courses au départ de Cotonou : `[normal, express]` par commune d'arrivée. */
export const deliveryPrices = {
  cotonou: [700, 1000],
  'abomey-calavi': [1000, 1500],
  'porto-novo': [1500, 2000],
} as const satisfies Record<string, readonly [number, number]>;

export type Destination = keyof typeof deliveryPrices;

export const deliveryPlans = [
  { name: 'Essentiel', price: 100_000, trips: 50 },
  { name: 'Business', price: 150_000, trips: 75 },
  { name: 'Premium', price: 250_000, trips: 150 },
] as const;

/** Rang du plus petit forfait qui couvre ce volume mensuel. */
export function planFor(trips: number): number {
  const index = deliveryPlans.findIndex((plan) => trips <= plan.trips);
  return index === -1 ? deliveryPlans.length - 1 : index;
}
