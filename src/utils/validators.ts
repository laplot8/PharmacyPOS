export const isValidEmail = (value: string): boolean => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
};

export const isValidPhone = (value: string): boolean => {
  return /^\+?[0-9\s-]{7,15}$/.test(value.trim());
};
