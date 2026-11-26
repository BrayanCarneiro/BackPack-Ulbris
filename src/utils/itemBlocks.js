import { isLowQuality } from '../config/quality.js';
import { getShopPresentation } from '../data/shopPresentation.js';

export function itemBlockColor(piece, normalColor) {
  return isLowQuality() ? getShopPresentation(piece).color : normalColor;
}
export function itemBlockAlpha(normalAlpha) {
  return isLowQuality() ? 0.9 : normalAlpha;
}
