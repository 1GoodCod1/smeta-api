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
    if (counter.count > 800) throw new BadRequestException(`${label} is too complex`);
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
  return { ...clean, rooms, points } as unknown as Plan2dData;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value) as unknown;
  return prototype === Object.prototype || prototype === null;
}
