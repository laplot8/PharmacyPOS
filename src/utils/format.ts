let counter = 0;

/** Unique-enough id generator for demo data created at runtime. */
export const genId = (prefix: string): string => {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}${counter}`;
};

// Mutable, not a constant: the real value lives in the backend's PharmacySettings.currencySymbol
// (Settings > Currency & Tax) and is loaded once per session (see AuthContext) then updated again
// immediately whenever that screen saves a change — every already-mounted screen picks up the new
// symbol on its next render without needing an app restart. 'Rs' is only the pre-load default.
let currencySymbol = 'Rs';

export const setCurrencySymbol = (symbol: string): void => {
  currencySymbol = symbol;
};

export const formatMoney = (value: number, decimals = 2): string => {
  const fixed = Math.abs(value).toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sign = value < 0 ? '-' : '';
  return `${sign}${currencySymbol} ${grouped}${decPart ? `.${decPart}` : ''}`;
};

export const formatNumber = (value: number): string =>
  value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const formatDate = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
};

export const formatTime = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const minutes = d.getMinutes().toString().padStart(2, '0');
  const h12 = d.getHours() % 12 === 0 ? 12 : d.getHours() % 12;
  const ampm = d.getHours() >= 12 ? 'PM' : 'AM';
  return `${h12}:${minutes} ${ampm}`;
};

export const formatDateTime = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${formatDate(iso)} · ${formatTime(iso)}`;
};

export const timeAgo = (iso: string): string => {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return iso;
  const diff = Date.now() - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(iso);
};

/** Days until the given ISO date (negative = past). */
export const daysUntil = (iso: string): number => {
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target - today.getTime()) / 86400000);
};

export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

/** Deterministic pseudo-random in [0, 1) from a string seed. */
export const seededRandom = (seed: string, index = 0): number => {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) {
    h = (h * 31 + seed.charCodeAt(i)) % 1000000007;
  }
  const v = Math.sin((h + index * 7919) * 12.9898) * 43758.5453;
  return v - Math.floor(v);
};

/** Plausible EAN-13-style barcode from a seed string. */
export const generateBarcode = (seed: string): string => {
  let out = '';
  for (let i = 0; i < 12; i += 1) {
    out += Math.floor(seededRandom(seed, i) * 10).toString();
  }
  return out;
};
