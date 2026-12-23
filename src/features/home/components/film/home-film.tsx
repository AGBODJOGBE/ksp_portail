import Link from 'next/link';
import { contactHref } from '@/config/navigation';
import { cn } from '@/lib/cn';
import './film.css';
import { CleaningCalculator, DeliveryCalculator, PlanCalculator, RentCalculator } from './film-calculators';
import { filmFont } from './film-font';
import { FilmRunner } from './film-runner';
import { LineArt } from './line-art';

/** Repères des trois métiers dans le défilement (part de la hauteur totale). */
const CHAPTERS = [
  { id: 'gestion', at: 0.215 },
  { id: 'nettoyage', at: 0.325 },
  { id: 'livraison', at: 0.44 },
] as const;

const links = {
  rental: contactHref('gestion-locative'),
  cleaning: '/nettoyage#simulateur',
  delivery: '/livraison',
  business: contactHref('livraison'),
  account: '/mon-espace',
} as const;

/**
 * Animation de l'accueil (F-022) : des lettres en briques deviennent un immeuble, la façade est lavée, un colis
 * part, puis la route défile devant les panneaux de prix. Textes et liens sont rendus par le serveur ; seuls la
 * scène (`FilmRunner`) et les calculateurs s'exécutent dans le navigateur.
 *
 * `skipTo` : ancre de la section qui suit, pour passer l'animation.
 */
export function HomeFilm({ skipTo }: { skipTo: string }) {
  return (
    <section className={cn('film', filmFont.variable)} aria-label="Nos métiers en mouvement">
      <a className="btn skip" href={skipTo}>
        Passer l’animation
      </a>
      {CHAPTERS.map(({ id, at }) => (
        <i key={id} id={id} style={{ top: `calc((100% - 100 * var(--u)) * ${at})` }} />
      ))}
      <div className="stage" data-film="stage">
        <div className="load" aria-hidden="true" />

        <div className="track" data-film="track">
          <article className="pan w">
            <h3>Un nettoyage, combien ?</h3>
            <CleaningCalculator
              action={
                <Link className="btn" href={links.cleaning}>
                  Simuler mon prix
                </Link>
              }
            />
            <LineArt name="cube" />
          </article>
          <article className="pan b">
            <h3>Vos loyers, votre part</h3>
            <RentCalculator
              action={
                <Link className="btn" href={links.rental}>
                  Confier ma maison
                </Link>
              }
            />
            <LineArt name="building" />
          </article>
          <article className="pan w">
            <h3>Un colis au départ de Cotonou</h3>
            <DeliveryCalculator
              action={
                <Link className="btn" href={links.delivery}>
                  Envoyer un colis
                </Link>
              }
            />
            <LineArt name="map" />
          </article>
          <article className="pan g">
            <h3>Votre entreprise livre souvent</h3>
            <PlanCalculator
              action={
                <Link className="btn" href={links.business}>
                  En parler avec nous
                </Link>
              }
            />
          </article>
          <article className="pan b">
            <h3>Et tout se suit en ligne</h3>
            <p>
              Un seul compte pour vos demandes, vos factures et vos paiements, depuis Cotonou ou depuis
              l’étranger.
            </p>
            <Link className="btn" href={links.account}>
              Ouvrir mon espace
            </Link>
            <LineArt name="parcel" />
          </article>
        </div>
        <div className="road" data-film="road" />

        <div className="say on" data-film="s0">
          <h1>Vos maisons, vos lieux, vos colis. On s’en occupe.</h1>
          <p>Un groupe familial, une seule équipe à Cotonou.</p>
          <a className="btn" href="#gestion">
            Voir comment
          </a>
        </div>
        <div className="say" data-film="s1">
          <h2 className="film-hidden">Gérer</h2>
          <strong>Chaque fenêtre éclairée est un loyer suivi.</strong>
          <p>
            Nous trouvons le locataire, encaissons, relançons et vous versons votre part le 10 avec un relevé.
          </p>
          <Link className="btn" href={links.rental}>
            Confier ma maison
          </Link>
        </div>
        <div className="say" data-film="s2">
          <h2 className="film-hidden">Nettoyer</h2>
          <strong>On passe, et ça se voit.</strong>
          <p>
            Bureaux, logements, jardins, fins de chantier. L’agent pointe son arrivée et envoie ses photos
            avant et après.
          </p>
          <Link className="btn" href={links.cleaning}>
            Simuler mon prix
          </Link>
        </div>
        <div className="say" data-film="s3">
          <h2 className="film-hidden">Livrer</h2>
          <strong>Du départ à la remise, vous savez où il est.</strong>
          <p>
            Cotonou, Abomey-Calavi, Porto-Novo. Le colis se remet contre un code reçu par le destinataire.
          </p>
          <Link className="btn" href={links.delivery}>
            Envoyer un colis
          </Link>
        </div>
        <div className="say" data-film="s4">
          <h2>Votre maison, vos lieux ou vos colis ?</h2>
          <div>
            <Link className="btn" href={links.rental}>
              Ma maison
            </Link>
            <Link className="btn" href={links.cleaning}>
              Un nettoyage
            </Link>
            <Link className="btn" href={links.delivery}>
              Un colis
            </Link>
          </div>
        </div>
      </div>
      <FilmRunner />
    </section>
  );
}
