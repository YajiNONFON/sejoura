export interface Clock {
  now(): Date;
}

const systemClock: Clock = { now: () => new Date() };
let current: Clock = systemClock;

/** Horloge unique de l'application. Les tests la remplacent pour simuler une date précise. */
export const getClock = (): Clock => current;
export const setClockForTests = (clock: Clock | null): void => {
  current = clock ?? systemClock;
};
