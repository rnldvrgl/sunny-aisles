// Types for art.js (plain JS, drawn product packages and UI icons).
export function icon(name: string): string;
export function productCanvas(id: string): HTMLCanvasElement;
export function productURL(id: string): string;
export function pimg(id: string, cls?: string): string;
export const packShape: (id: string) => string;
export const ICONS: Record<string, string>;
