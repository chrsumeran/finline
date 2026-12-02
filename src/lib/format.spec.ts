import { describe, expect, it } from 'vitest';
import {
	addDays,
	ageFrom,
	atLocalHour,
	dayFraction,
	dayKey,
	daysBetween,
	formatDay,
	inSentence,
	recentDay,
	relativeDay,
	shortAge
} from './format.js';

describe('dayKey', () => {
	it('gives the calendar day in the time zone', () => {
		const instant = '2026-12-02T23:30:00Z';
		expect(dayKey(instant, 'UTC')).toBe('2026-12-02');
		expect(dayKey(instant, 'Europe/Copenhagen')).toBe('2026-12-03');
		expect(dayKey(instant, 'America/Los_Angeles')).toBe('2026-12-02');
	});
});

describe('formatDay', () => {
	it('never shifts a calendar day', () => {
		expect(formatDay('2026-06-15')).toBe('Jun 15, 2026');
	});
});

describe('daysBetween', () => {
	it('counts calendar days, across a daylight saving change too', () => {
		expect(daysBetween('2026-12-01', '2026-12-03')).toBe(2);
		expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
		expect(daysBetween('2026-12-03', '2026-12-01')).toBe(-2);
	});
});

describe('relativeDay', () => {
	it('names the days next to today', () => {
		expect(relativeDay('2026-12-02', '2026-12-02')).toBe('Today');
		expect(relativeDay('2026-12-01', '2026-12-02')).toBe('Yesterday');
		expect(relativeDay('2026-12-03', '2026-12-02')).toBe('Tomorrow');
	});

	it('adds the year only when it differs from this year', () => {
		expect(relativeDay('2026-11-30', '2026-12-02')).toBe('Mon, Nov 30');
		expect(relativeDay('2025-12-30', '2026-01-02')).toBe('Tue, Dec 30, 2025');
	});
});

describe('shortAge', () => {
	it('counts days, then weeks, months and years, briefly', () => {
		expect(shortAge('2026-12-02', '2026-12-02')).toBe('0 d');
		expect(shortAge('2026-11-22', '2026-12-02')).toBe('10 d');
		expect(shortAge('2026-10-07', '2026-12-02')).toBe('8 wk');
		expect(shortAge('2026-03-01', '2026-12-02')).toBe('9 mo');
		expect(shortAge('2024-06-15', '2026-12-02')).toBe('2 yr');
		expect(shortAge('2026-12-03', '2026-12-02')).toBeUndefined();
	});
});

describe('ageFrom', () => {
	it('counts days, then weeks, months and years', () => {
		expect(ageFrom('2026-12-02', '2026-12-02')).toBe('Born today');
		expect(ageFrom('2026-12-01', '2026-12-02')).toBe('1 day old');
		expect(ageFrom('2026-11-22', '2026-12-02')).toBe('10 days old');
		expect(ageFrom('2026-11-04', '2026-12-02')).toBe('4 weeks old');
		expect(ageFrom('2026-06-15', '2026-12-02')).toBe('5 months old');
		expect(ageFrom('2024-06-15', '2026-12-02')).toBe('2 years old');
	});

	it('never says "1 months"', () => {
		for (let days = 55; days <= 70; days++) {
			const birthDay = new Date(Date.parse('2026-12-02T00:00:00Z') - days * 86_400_000).toISOString().slice(0, 10);
			expect(ageFrom(birthDay, '2026-12-02')).not.toMatch(/^1 (week|month|year)s/);
		}
	});

	it('has no age before the birth day', () => {
		expect(ageFrom('2026-12-03', '2026-12-02')).toBeUndefined();
	});
});

describe('reminder times', () => {
	it('adds days across months and years', () => {
		expect(addDays('2026-12-30', 2)).toBe('2027-01-01');
		expect(addDays('2026-02-27', 56)).toBe('2026-04-24');
	});

	it('finds 9:00 local time in different time zones and seasons', () => {
		expect(atLocalHour('2026-12-04', 9, 'Europe/Copenhagen').toISOString()).toBe('2026-12-04T08:00:00.000Z');
		expect(atLocalHour('2026-07-04', 9, 'Europe/Copenhagen').toISOString()).toBe('2026-07-04T07:00:00.000Z');
		expect(atLocalHour('2026-07-04', 9, 'America/New_York').toISOString()).toBe('2026-07-04T13:00:00.000Z');
		expect(atLocalHour('2026-12-04', 9, 'Asia/Kolkata').toISOString()).toBe('2026-12-04T03:30:00.000Z');
		expect(atLocalHour('2026-12-04', 9, 'UTC').toISOString()).toBe('2026-12-04T09:00:00.000Z');
	});

	it('handles the day the clocks change', () => {
		// Clocks went forward in New York at 2:00 on Mar 8, 2026.
		expect(atLocalHour('2026-03-08', 9, 'America/New_York').toISOString()).toBe('2026-03-08T13:00:00.000Z');
		expect(atLocalHour('2026-11-01', 9, 'America/New_York').toISOString()).toBe('2026-11-01T14:00:00.000Z');
	});
});

describe('dayFraction', () => {
	it('is how far through the day the clock is, in the time zone', () => {
		expect(dayFraction('2026-12-02T12:00:00Z', 'UTC')).toBe(0.5);
		expect(dayFraction('2026-12-02T23:30:00Z', 'Europe/Copenhagen')).toBe(30 / 1440);
		expect(dayFraction('2026-12-02T00:00:00Z', 'UTC')).toBe(0);
	});
});

describe('inSentence', () => {
	it('lowercases the days next to today only', () => {
		expect(inSentence('Yesterday')).toBe('yesterday');
		expect(inSentence('Mon, Nov 30')).toBe('Mon, Nov 30');
	});
});

describe('recentDay', () => {
	it('shortens a past day the closer it is', () => {
		expect(recentDay('2026-12-01', '2026-12-02')).toBe('yesterday');
		expect(recentDay('2026-11-29', '2026-12-02')).toBe('Sun');
		expect(recentDay('2026-11-20', '2026-12-02')).toBe('Nov 20');
		expect(recentDay('2025-11-20', '2026-01-02')).toBe('Nov 20, 2025');
	});
});
