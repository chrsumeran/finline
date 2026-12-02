import { z } from 'zod';

const uuid = z.uuid();

/** Row ids are UUIDs; anything else in a URL can't be a row, so it's a 404 without a query. */
export function isUuid(value: unknown): value is string {
	return uuid.safeParse(value).success;
}
