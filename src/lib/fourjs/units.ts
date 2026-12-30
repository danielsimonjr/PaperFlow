import {
  formatLength,
  lengthToDisplay,
  resolveUnitSystem,
  worldLengthToMeters,
  type LengthUnit,
  type UnitSystem,
} from '@fourjs/core';

/**
 * Exact SI length of one PDF typographic point (`1 pt = 1/72 in = 0.0254 / 72 m`).
 */
export const PDF_POINT_TO_METERS = 0.0254 / 72;

/**
 * Supported human-readable page dimension units in the PaperFlow Document Inspector.
 */
export type PdfDisplayUnit = 'pt' | 'in' | 'mm' | 'cm';

const INCH_IN_METERS = 0.0254;

const DEFAULT_PRECISION: Record<PdfDisplayUnit, number> = {
  pt: 0,
  in: 2,
  mm: 1,
  cm: 2,
};

/**
 * Maps a PaperFlow PDF display unit to its underlying `@fourjs/core` `LengthUnit`.
 */
export function toFourLengthUnit(unit: PdfDisplayUnit): LengthUnit {
  switch (unit) {
    case 'mm':
      return 'millimeter';
    case 'cm':
      return 'centimeter';
    case 'pt':
    case 'in':
      return 'custom';
  }
}

/**
 * Builds a frozen `@fourjs/core` `UnitSystem` whose world unit is one PDF point (`1/72 in`).
 */
export function createPdfUnitSystem(unit: PdfDisplayUnit): UnitSystem {
  return resolveUnitSystem({
    length: toFourLengthUnit(unit),
    scale: {
      lengthToMeters: PDF_POINT_TO_METERS,
      massToKilograms: 1,
    },
  });
}

/**
 * Converts a length in PDF points to the requested display unit using `@fourjs/core`'s unit system.
 */
export function convertPdfPoints(points: number, unit: PdfDisplayUnit): number {
  const system = createPdfUnitSystem(unit);
  if (unit === 'in') {
    return worldLengthToMeters(points, system) / INCH_IN_METERS;
  }
  return lengthToDisplay(points, system);
}

/**
 * Formats a PDF point measurement into a labelled string (`pt`, `in`, `mm`, or `cm`).
 */
export function formatPdfLength(
  points: number,
  unit: PdfDisplayUnit,
  fractionDigits?: number
): string {
  const digits = fractionDigits ?? DEFAULT_PRECISION[unit];
  const system = createPdfUnitSystem(unit);

  if (unit === 'mm' || unit === 'cm') {
    return formatLength(points, system, digits);
  }

  const converted = convertPdfPoints(points, unit);
  return `${converted.toFixed(digits)} ${unit}`;
}

/**
 * Formats PDF page width and height (in points) as a human-readable dimension pair.
 */
export function formatPdfPageDimensions(
  widthPt: number,
  heightPt: number,
  unit: PdfDisplayUnit,
  fractionDigits?: number
): string {
  const digits = fractionDigits ?? DEFAULT_PRECISION[unit];
  const w = convertPdfPoints(widthPt, unit).toFixed(digits);
  const h = convertPdfPoints(heightPt, unit).toFixed(digits);
  return `${w} × ${h} ${unit}`;
}
