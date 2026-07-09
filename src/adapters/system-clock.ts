import type { Clock } from '@/domain/ports'

/** Clock backed by the system wall clock. */
export class SystemClock implements Clock {
  now(): number {
    return Date.now()
  }
}
