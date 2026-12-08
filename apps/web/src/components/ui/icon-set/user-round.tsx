import { createSolarIcon, type SolarIconData } from './create';

const SOLAR_USER_ROUNDED_BOLD_DUOTONE: SolarIconData = {
  body: '<circle cx="12" cy="6" r="4" fill="currentColor"/><ellipse cx="12" cy="17" fill="currentColor" opacity=".5" rx="7" ry="4"/>',
  width: 24,
  height: 24,
};

export const UserRound = /* @__PURE__ */ createSolarIcon(
  'UserRound',
  SOLAR_USER_ROUNDED_BOLD_DUOTONE,
);
