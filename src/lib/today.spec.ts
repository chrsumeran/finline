import { describe, expect, it } from 'vitest';
import { describeDay, isTimeZone } from './today.js';

describe('describeDay', () => {
	it('greets by the hour in the given time zone', () => {
		const at = (hhmm: string) => describeDay(new Date(`2026-12-02T${hhmm}:00Z`), 'UTC').greeting;
		expect(at('04:59')).toBe('Good evening');
		expect(at('05:00')).toBe('Good morning');
		expect(at('11:59')).toBe('Good morning');
		expect(at('12:00')).toBe('Good afternoon');
		expect(at('17:59')).toBe('Good afternoon');
		expect(at('18:00')).toBe('Good evening');
		expect(at('00:00')).toBe('Good evening');
	});

	it('dates the day as weekday, short month and day', () => {
		expect(describeDay(new Date('2026-12-02T09:30:00Z'), 'UTC')).toEqual({
			greeting: 'Good morning',
			date: 'Wednesday, Dec 2'
		});
	});

	it('uses local time, not the server clock', () => {
		const instant = new Date('2026-12-02T12:30:00Z');
		// 04:30 on the same day in Los Angeles, already 01:30 on Thursday in Auckland.
		expect(describeDay(instant, 'America/Los_Angeles')).toEqual({
			greeting: 'Good evening',
			date: 'Wednesday, Dec 2'
		});
		expect(describeDay(instant, 'Pacific/Auckland')).toEqual({ greeting: 'Good evening', date: 'Thursday, Dec 3' });
		expect(describeDay(instant, 'Europe/Copenhagen').greeting).toBe('Good afternoon');
	});
});

describe('isTimeZone', () => {
	it('accepts known zones', () => {
		expect(isTimeZone('UTC')).toBe(true);
		expect(isTimeZone('Europe/Copenhagen')).toBe(true);
	});

	it('rejects anything else', () => {
		for (const value of [null, undefined, '', 'Mars/Olympus_Mons', 'x'.repeat(65)]) {
			expect(isTimeZone(value), String(value)).toBe(false);
		}
	});
});
