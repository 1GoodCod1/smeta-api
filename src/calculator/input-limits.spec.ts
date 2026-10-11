import { BadRequestException } from '@nestjs/common';
import { sanitizePlan2d } from './input-limits';

describe('plan2d input validation', () => {
  it('accepts finite physical room dimensions', () => {
    const plan = sanitizePlan2d({
      rooms: [{ id: 'room-1', name: 'Room', width: 4.5, height: 5 }],
      points: [{ id: 'socket-1', type: 'socket', x: 1, y: 2 }],
    });

    expect(plan?.rooms[0]).toMatchObject({ width: 4.5, height: 5 });
  });

  it.each([
    { width: '4', height: 5 },
    { width: -4, height: 5 },
    { width: 4, height: 1_001 },
  ])('rejects invalid room dimensions: %p', (room) => {
    expect(() => sanitizePlan2d({
      rooms: [{ id: 'room-1', name: 'Room', ...room }],
      points: [],
    })).toThrow(BadRequestException);
  });

  it('rejects invalid floor counts instead of calculating from fractional floors', () => {
    expect(() => sanitizePlan2d({
      rooms: [],
      points: [],
      globalParameters: { floorsCount: 2.5 },
    })).toThrow(BadRequestException);
  });
});
