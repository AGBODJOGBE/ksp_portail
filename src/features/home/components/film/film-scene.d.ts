export type FilmHandle = {
  /** Avancement affiché, de 0 à 1. */
  readonly progress: number;
  /** Arrête le rendu et libère la carte graphique. */
  dispose(): void;
};

export type FilmOptions = {
  /** Famille de la police large, pour les mots géants dessinés dans la scène. */
  font?: string;
  /** Chapitre affiché : 0 gérer, 1 nettoyer, 2 livrer, -1 ailleurs. */
  onChapter?: (index: number) => void;
};

export function mountFilm(root: HTMLElement, options?: FilmOptions): Promise<FilmHandle>;
