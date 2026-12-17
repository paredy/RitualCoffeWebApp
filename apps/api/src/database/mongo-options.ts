import type { ConfigService } from '@nestjs/config';

export function mongoOptions(config: ConfigService) {
  const production = config.get<string>('NODE_ENV') === 'production';
  const dbName = config.getOrThrow<string>('MONGO_DATABASE');
  const configuredUri = config.get<string>('MONGO_URI');
  const shared = { dbName, autoIndex: !production, autoCreate: !production };
  if (configuredUri) {
    if (!/^mongodb(?:\+srv)?:\/\/\S+$/.test(configuredUri)) {
      throw new Error(
        'MONGO_URI debe ser una conexión mongodb:// o mongodb+srv:// válida',
      );
    }
    return { ...shared, uri: configuredUri };
  }
  const user = config.getOrThrow<string>('MONGO_USER');
  const password = config.getOrThrow<string>('MONGO_PASSWORD');
  const host = config.getOrThrow<string>('MONGO_HOST');
  const port = config.getOrThrow<string>('MONGO_PORT');
  const uri = `mongodb://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${dbName}?authSource=${dbName}`;
  return { ...shared, uri };
}
