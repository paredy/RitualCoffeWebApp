import { ConfigService } from '@nestjs/config';
import {
  decimalText,
  insertRow,
  sqlConfig,
  validId,
  newId,
} from './database.js';
import { schemaStatements } from './schema.js';
import { validateSqlMenu } from './menu.js';

describe('MariaDB configuration and exact values', () => {
  it('uses UTF-8 and string decimals and never falls back to MongoDB', () => {
    const config = sqlConfig(
      new ConfigService({
        DB_USER: 'sample',
        DB_PASSWORD: 'sample',
        DB_DATABASE: 'ritual_coffee',
      }),
    );
    expect(config.charset).toBe('utf8mb4');
    expect(config.decimalAsNumber).toBe(false);
    expect(() =>
      sqlConfig(new ConfigService({ MONGO_USER: 'sample' })),
    ).toThrow();
    expect(() =>
      sqlConfig(
        new ConfigService({
          DB_DATABASE: 'unsafe; DROP',
          DB_USER: 'sample',
          DB_PASSWORD: 'sample',
        }),
      ),
    ).toThrow();
  });
  it.each(['0', '3.5', '99999999999999999999999999999999.99'])(
    'preserves exact amounts: %s',
    (value) => {
      expect(decimalText(value)).toBe(
        value.includes('.') && value.split('.')[1].length === 2
          ? value
          : value.includes('.')
            ? `${value}0`
            : `${value}.00`,
      );
    },
  );
  it.each([
    'NaN',
    '-1.00',
    '1.001',
    '1e3',
    '999999999999999999999999999999999.00',
  ])('refuses lossy values: %s', (value) =>
    expect(() => decimalText(value)).toThrow(),
  );
  it('generates compatible 24-character IDs and rejects unsafe SQL identifiers', async () => {
    expect(validId(newId())).toBe(true);
    const execute = vi.fn();
    await expect(
      insertRow({ query: vi.fn(), execute }, 'users; DROP TABLE users', {
        id: newId(),
      }),
    ).rejects.toThrow();
    expect(execute).not.toHaveBeenCalled();
    await insertRow({ query: vi.fn(), execute }, 'categories', {
      id: newId(),
      name: "Café ' ☕",
    });
    expect(execute.mock.calls[0][0]).toContain('VALUES (?,?)');
    expect(execute.mock.calls[0][1][1]).toBe("Café ' ☕");
  });
  it('validates the menu without opening a database', () =>
    expect(() => validateSqlMenu()).not.toThrow());
  it('provides an additive schema with foreign keys and exact DECIMAL columns', () => {
    const sql = schemaStatements.join('\n');
    expect(sql).toContain('FOREIGN KEY');
    expect(sql).toContain('DECIMAL(34,2)');
    expect(sql).toContain('utf8mb4');
    expect(sql).not.toMatch(/\bDROP\b/i);
  });
});
