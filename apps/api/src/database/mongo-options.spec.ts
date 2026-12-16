import type { ConfigService } from '@nestjs/config';
import { mongoOptions } from './mongo-options.js';

const config = (values: Record<string, string>) =>
  ({
    get: (key: string) => values[key],
    getOrThrow: (key: string) => {
      if (!values[key]) throw new Error('Missing setting');
      return values[key];
    },
  }) as unknown as ConfigService;

describe('MongoDB deployment configuration', () => {
  it('supports SRV credentials and disables automatic schema preparation in production', () => {
    const uri = 'mongodb+srv://example:sample@cluster.example/ritual_coffee';
    expect(
      mongoOptions(
        config({
          NODE_ENV: 'production',
          MONGO_URI: uri,
          MONGO_DATABASE: 'ritual_coffee',
        }),
      ),
    ).toEqual({
      uri,
      dbName: 'ritual_coffee',
      autoCreate: false,
      autoIndex: false,
    });
  });
  it('preserves the existing local configuration and escapes credentials', () => {
    const result = mongoOptions(
      config({
        MONGO_DATABASE: 'ritual_coffee',
        MONGO_USER: 'sample@user',
        MONGO_PASSWORD: 'sample:password',
        MONGO_HOST: '127.0.0.1',
        MONGO_PORT: '27017',
      }),
    );
    expect(result.uri).toContain(
      'sample%40user:sample%3Apassword@127.0.0.1:27017/ritual_coffee',
    );
    expect(result.autoIndex).toBe(true);
  });
  it('rejects unsupported URI schemes without including the connection in the error', () => {
    expect(() =>
      mongoOptions(
        config({
          MONGO_URI: 'https://sample:password@example.com',
          MONGO_DATABASE: 'ritual_coffee',
        }),
      ),
    ).toThrow(/^MONGO_URI debe/);
  });
});
