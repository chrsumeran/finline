import { describe, expect, it } from 'vitest';
import { ageFrom, dayKey, daysBetween, formatDay, relativeDay } from './format.js';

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
