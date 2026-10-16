import { BadRequestException } from '@nestjs/common';
import type { Plan2dData } from '../modules/estimates/pricing/plan2d.types';

const BLOCKED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const SAFE_KEY = /^[a-zA-Z][a-zA-Z0-9_]{0,79}$/;

export function sanitizeRecord(value: unknown, label: string): Record<string, unknown> {
  if (!isPlainObject(value)) throw new BadRequestException(`${label} must be an object`);
  const counter = { count: 0 };
  return sanitizeObject(value, label, 0, counter);
}

function sanitizeObject(
  value: Record<string, unknown>,
  label: string,
  depth: number,
  counter: { count: number },
): Record<string, unknown> {
  if (depth > 6) throw new BadRequestException(`${label} is too deeply nested`);
  const entries = Object.entries(value);
  if (entries.length > 250) throw new BadRequestException(`${label} has too many fields`);

  const output: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, raw] of entries) {
    counter.count += 1;
    // Structured professional builders contain many explicit fields per line.
    // Keep a hard payload-complexity ceiling, but allow realistic schedules
    // (for example dozens of distinct windows and doors) to pass validation.
    if (counter.count > 20_000) throw new BadRequestException(`${label} is too complex`);
    if (BLOCKED_KEYS.has(key) || !SAFE_KEY.test(key)) {
      throw new BadRequestException(`${label} contains an invalid key`);
    }
    output[key] = sanitizeValue(raw, label, depth + 1, counter);
  }
  return output;
}

function sanitizeValue(
  value: unknown,
  label: string,
  depth: number,
  counter: { count: number },
): unknown {
  if (value == null || typeof value === 'boolean') return value;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || Math.abs(value) > 10_000_000) {
      throw new BadRequestException(`${label} contains an invalid number`);
    }
    return value;
  }
  if (typeof value === 'string') {
    if (value.length > 240) throw new BadRequestException(`${label} contains a long value`);
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > 500) throw new BadRequestException(`${label} contains a large list`);
    return value.map((item) => sanitizeValue(item, label, depth + 1, counter));
  }
  if (isPlainObject(value)) return sanitizeObject(value, label, depth, counter);
  throw new BadRequestException(`${label} contains an unsupported value`);
}

export function sanitizePlan2d(value: unknown): Plan2dData | null {
  if (value == null) return null;
  const clean = sanitizeRecord(value, 'plan2d');
  const rooms = Array.isArray(clean.rooms) ? clean.rooms : [];
  const points = Array.isArray(clean.points) ? clean.points : [];
  if (rooms.length > 100 || points.length > 500) {
    throw new BadRequestException('plan2d exceeds room or point limits');
  }

  for (const [index, room] of rooms.entries()) {
    if (!isPlainObject(room)) throw new BadRequestException(`plan2d.rooms[${index}] must be an object`);
    assertShortString(room.id, `plan2d.rooms[${index}].id`);
    assertShortString(room.name, `plan2d.rooms[${index}].name`);
    assertBoundedNumber(room.width, `plan2d.rooms[${index}].width`, 0, 1_000);
    assertBoundedNumber(room.height, `plan2d.rooms[${index}].height`, 0, 1_000);
    assertOptionalBoundedNumber(room.x, `plan2d.rooms[${index}].x`, -100_000, 100_000);
    assertOptionalBoundedNumber(room.y, `plan2d.rooms[${index}].y`, -100_000, 100_000);
  }

  for (const [index, point] of points.entries()) {
    if (!isPlainObject(point)) throw new BadRequestException(`plan2d.points[${index}] must be an object`);
    assertShortString(point.id, `plan2d.points[${index}].id`);
    assertShortString(point.type, `plan2d.points[${index}].type`);
    assertOptionalBoundedNumber(point.x, `plan2d.points[${index}].x`, -100_000, 100_000);
    assertOptionalBoundedNumber(point.y, `plan2d.points[${index}].y`, -100_000, 100_000);
    assertOptionalBoundedNumber(point.elevation, `plan2d.points[${index}].elevation`, -10_000, 10_000);
  }

  if (clean.globalParameters != null) {
    if (!isPlainObject(clean.globalParameters)) {
      throw new BadRequestException('plan2d.globalParameters must be an object');
    }
    const global = clean.globalParameters;
    for (const key of ['baseArea', 'wallHeight', 'roofOverhangM', 'roofGutterLengthM', 'insulationThicknessMm', 'buildingHeightM', 'snowGuardLengthM', 'facadeArea']) {
      assertOptionalBoundedNumber(global[key], `plan2d.globalParameters.${key}`, 0, 1_000_000);
    }
    assertOptionalBoundedNumber(global.roofSlope, 'plan2d.globalParameters.roofSlope', 0, 75);
    assertOptionalBoundedNumber(global.floorsCount, 'plan2d.globalParameters.floorsCount', 0, 200, true);
    assertOptionalBoundedNumber(global.snowGuardRows, 'plan2d.globalParameters.snowGuardRows', 0, 100, true);
  }

  return { ...clean, rooms, points } as unknown as Plan2dData;
}

function assertShortString(value: unknown, label: string): asserts value is string {
  if (typeof value !== 'string' || value.trim() === '' || value.length > 120) {
    throw new BadRequestException(`${label} must be a non-empty string`);
  }
}

function assertBoundedNumber(
  value: unknown,
  label: string,
  min: number,
  max: number,
  integer = false,
): asserts value is number {
  if (
    typeof value !== 'number'
    || !Number.isFinite(value)
    || value < min
    || value > max
    || (integer && !Number.isInteger(value))
  ) {
    throw new BadRequestException(`${label} must be a valid${integer ? ' integer' : ''} number`);
  }
}

function assertOptionalBoundedNumber(
  value: unknown,
  label: string,
  min: number,
  max: number,
  integer = false,
): void {
  if (value == null) return;
  assertBoundedNumber(value, label, min, max, integer);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value) as unknown;
  return prototype === Object.prototype || prototype === null;
}
