/** Dessins au trait des panneaux : chaque chemin se trace quand le panneau arrive à l'écran. */
const drawings = {
  cube: [
    'M30 120 100 160 170 120 100 80Z',
    'M30 120V50L100 10 170 50V120',
    'M100 160V90M30 50 100 90 170 50',
    'M44 66V98L62 108V76ZM74 84V116L88 124V92ZM112 92V124L130 114V82ZM140 76V108L158 98V66Z',
    'M44 104V118L62 128V114M112 130V142L130 132V120',
  ],
  building: [
    'M20 160H180',
    'M50 160V20H120V160',
    'M120 60H165V160',
    'M50 48H120M50 76H120M50 104H120M50 132H120',
    'M62 28V42H78V28ZM92 28V42H108V28ZM62 56V70H78V56ZM92 56V70H108V56ZM62 84V98H78V84ZM92 84V98H108V84ZM62 112V126H78V112ZM92 112V126H108V112Z',
    'M130 72H155M130 92H155M130 112H155M130 132H155',
  ],
  map: [
    'M10 130C60 124 120 128 190 112',
    'M64 120C40 90 34 60 40 14',
    'M64 120C110 118 140 96 160 60',
    'M64 120m-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0',
    'M40 40m-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0',
    'M160 60m-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0',
    'M70 80C90 60 130 66 140 78 126 96 90 104 70 80Z',
  ],
  parcel: [
    'M40 60 100 90 160 60 100 30Z',
    'M40 60V120L100 150V90M160 60V120L100 150',
    'M70 45 130 75V95L112 104V84',
  ],
} as const satisfies Record<string, ReadonlyArray<string>>;

export function LineArt({ name }: { name: keyof typeof drawings }) {
  return (
    <svg className="art" viewBox="0 0 200 170" aria-hidden="true">
      {drawings[name].map((d) => (
        <path key={d} pathLength="1" d={d} />
      ))}
    </svg>
  );
}
