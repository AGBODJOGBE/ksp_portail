import '@testing-library/jest-dom/vitest';

// `next/font` n'existe qu'au build de Next : les tests reçoivent une police neutre.
vi.mock('next/font/local', () => ({
  default: () => ({ className: 'font-test', variable: 'font-test-variable', style: { fontFamily: 'Arial' } }),
}));
