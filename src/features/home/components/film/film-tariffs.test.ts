import { cleaningEstimate, ownerShare, planFor } from './film-tariffs';

describe('tarifs d’exemple de l’animation', () => {
  it('estime un nettoyage selon le lieu, la fréquence et la surface', () => {
    expect(cleaningEstimate('bureau', 'jour', 100)).toBe(200_000);
    expect(cleaningEstimate('logement', 'semaine', 100)).toBe(60_000);
    expect(cleaningEstimate('jardin', 'une', 100)).toBe(45_000);
  });

  it('retire la commission de la part du propriétaire', () => {
    expect(ownerShare(5, 60_000)).toBe(270_000);
  });

  it('choisit le plus petit forfait suffisant', () => {
    expect([50, 51, 75, 76, 500].map(planFor)).toEqual([0, 1, 1, 2, 2]);
  });
});
