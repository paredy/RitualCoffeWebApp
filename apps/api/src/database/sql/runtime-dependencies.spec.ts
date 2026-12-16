import 'reflect-metadata';

// The production package does not install these development-only dependencies.
vi.mock('mongoose', () => {
  throw new Error('Mongoose must not be loaded by the production API');
});
vi.mock('@nestjs/mongoose', () => {
  throw new Error(
    'Mongoose providers must not be loaded by the production API',
  );
});

it('loads the active application and SQL administrator provisioning without MongoDB packages', async () => {
  const { AppModule } = await import('../../app.module.js');
  const { createSqlAdmin } = await import('./admin.js');
  expect(AppModule).toBeDefined();
  expect(typeof createSqlAdmin).toBe('function');
}, 30000);
