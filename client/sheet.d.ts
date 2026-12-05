// Types for the parts of sheet.js (the painted sprite sheet) the React UI uses.
export const sheetReady: Promise<void>;
export function hasSpr(name: string): boolean;
export function sprURL(name: string): string;
