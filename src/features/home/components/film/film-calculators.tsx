'use client';

import { type ReactNode, useId, useState } from 'react';
import { formatXof } from '@/lib/format';
import {
  cleaningEstimate,
  deliveryPlans,
  deliveryPrices,
  type Destination,
  type Frequency,
  ownerShare,
  type Place,
  planFor,
} from './film-tariffs';

function Choice<T extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="seg">
      <legend>{legend}</legend>
      {options.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function Slider({
  label,
  display,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  display: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="sl">
      <label htmlFor={id}>
        <span>{label}</span>
        <span>{display}</span>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
    </div>
  );
}

function Result({ label, amount, children }: { label: string; amount: number; children: ReactNode }) {
  return (
    <p aria-live="polite">
      <span className="lab">{label}</span>
      {/* Espace insécable normale : la fine disparaît dans des chiffres aussi serrés. */}
      <span className="big">{formatXof(amount).replace(/\u202f/g, '\u00a0')}</span>
      <br />
      {children}
    </p>
  );
}

const PLACES = [
  { value: 'bureau', label: 'Bureau' },
  { value: 'logement', label: 'Logement' },
  { value: 'jardin', label: 'Jardin' },
] as const satisfies ReadonlyArray<{ value: Place; label: string }>;

const FREQUENCIES = [
  { value: 'jour', label: 'Chaque jour' },
  { value: 'semaine', label: 'Chaque semaine' },
  { value: 'une', label: 'Une fois' },
] as const satisfies ReadonlyArray<{ value: Frequency; label: string }>;

/** `action` : le bouton du panneau, rendu par le serveur. */
export function CleaningCalculator({ action }: { action: ReactNode }) {
  const [place, setPlace] = useState<Place>('bureau');
  const [frequency, setFrequency] = useState<Frequency>('jour');
  const [area, setArea] = useState(100);
  return (
    <>
      <div className="row">
        <Choice legend="Type de lieu" value={place} options={PLACES} onChange={setPlace} />
        <Choice legend="Fréquence" value={frequency} options={FREQUENCIES} onChange={setFrequency} />
      </div>
      <div className="row">
        <Slider
          label="Surface à nettoyer"
          display={`${area} m²`}
          value={area}
          min={20}
          max={400}
          step={10}
          onChange={setArea}
        />
        <Result label="Exemple d’estimation" amount={cleaningEstimate(place, frequency, area)}>
          {frequency === 'une' ? 'pour une intervention' : 'par mois'}, avant visite et devis écrit
        </Result>
        {action}
      </div>
    </>
  );
}

export function RentCalculator({ action }: { action: ReactNode }) {
  const [homes, setHomes] = useState(5);
  const [rent, setRent] = useState(60_000);
  return (
    <>
      <div className="row">
        <Slider
          label="Logements loués"
          display={`${homes}`}
          value={homes}
          min={1}
          max={12}
          onChange={setHomes}
        />
        <Slider
          label="Loyer mensuel"
          display={formatXof(rent)}
          value={rent}
          min={20_000}
          max={250_000}
          step={5000}
          onChange={setRent}
        />
      </div>
      <div className="cta">
        <Result label="Votre part chaque mois" amount={ownerShare(homes, rent)}>
          reversés le 10, après 10 % de commission
        </Result>
        {action}
      </div>
    </>
  );
}

const DESTINATIONS = [
  { value: 'cotonou', label: 'Cotonou' },
  { value: 'abomey-calavi', label: 'Abomey-Calavi' },
  { value: 'porto-novo', label: 'Porto-Novo' },
] as const satisfies ReadonlyArray<{ value: Destination; label: string }>;

const SPEEDS = [
  { value: 'normal', label: 'Normal' },
  { value: 'express', label: 'Express' },
] as const;

export function DeliveryCalculator({ action }: { action: ReactNode }) {
  const [destination, setDestination] = useState<Destination>('abomey-calavi');
  const [speed, setSpeed] = useState<'normal' | 'express'>('express');
  const express = speed === 'express';
  return (
    <>
      <div className="row">
        <Choice legend="Destination" value={destination} options={DESTINATIONS} onChange={setDestination} />
        <Choice legend="Service" value={speed} options={SPEEDS} onChange={setSpeed} />
      </div>
      <div className="cta">
        <Result label="Exemple de prix" amount={deliveryPrices[destination][express ? 1 : 0]}>
          {express ? 'prise en charge immédiate' : 'livré le jour même ou le lendemain'}, remise contre un
          code
        </Result>
        {action}
      </div>
    </>
  );
}

export function PlanCalculator({ action }: { action: ReactNode }) {
  const [trips, setTrips] = useState(70);
  const selected = planFor(trips);
  return (
    <>
      <div className="row">
        <Slider
          label="Courses par mois"
          display={`${trips}`}
          value={trips}
          min={10}
          max={150}
          step={5}
          onChange={setTrips}
        />
        <p className="opt">Uniquement nos propres livreurs. Le prix se négocie selon votre volume.</p>
        {action}
      </div>
      <div className="off">
        {deliveryPlans.map((plan, index) => (
          <div key={plan.name} className={index === selected ? 'on' : undefined}>
            <span>{plan.name}</span>
            <b>{formatXof(plan.price)}</b>
            <span>{plan.trips} courses</span>
          </div>
        ))}
      </div>
    </>
  );
}
