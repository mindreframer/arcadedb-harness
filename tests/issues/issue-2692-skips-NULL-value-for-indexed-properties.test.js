
import { describe, test, expect, beforeAll, afterAll } from 'bun:test';
import {
    createDatabase,
    cleanupDatabase,
    uniqueDbName,
    command,
    sqlscript,
    query
} from '../helpers.js';

describe('Issue 2692 - Skips NULL value for indexed properties', () => {
    const dbName = uniqueDbName('issue_2692');

    beforeAll(async () => {
        await cleanupDatabase(dbName);
        await createDatabase(dbName);
    });

    afterAll(async () => {
        await cleanupDatabase(dbName);
    });

    test('ORDER BY should include NULL values when NULL_STRATEGY is SKIP', async () => {
        // Setup: Create type with indexed property and insert 3 records (2 with values, 1 without)
        await sqlscript(dbName, `
            CREATE DOCUMENT TYPE doc;
            CREATE PROPERTY doc.num LONG;
            CREATE INDEX ON doc (num) NOTUNIQUE;
            INSERT INTO doc SET num = 1;
            INSERT INTO doc SET num = 2;
            INSERT INTO doc;
        `);

        // Query without ORDER BY - returns all 3 records
        const withoutOrder = await query(dbName, `SELECT FROM doc`);
        expect(withoutOrder.result.length).toBe(3);

        // BUG: Query with ORDER BY - returns only 2 records (skips the NULL)
        // According to the issue, with default NULL_STRATEGY of SKIP, ORDER BY uses the index
        // but does not prepend or append records with a NULL property
        const withOrder = await query(dbName, `SELECT FROM doc ORDER BY num`);

        // This assertion fails due to the bug - it should return 3 but returns 2
        expect(withOrder.result.length).toBe(3);
    });
});
