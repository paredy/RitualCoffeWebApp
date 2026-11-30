import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { CreateCategoryDto } from './create-category.dto.js';

const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
});
const metadata = { type: 'body' as const, metatype: CreateCategoryDto };
describe('CreateCategoryDto', () => {
  it.each(['name', 'slug'])('requiere %s', async (field) => {
    const data: Record<string, unknown> = { name: 'Cafés', slug: 'cafes' };
    delete data[field];
    await expect(pipe.transform(data, metadata)).rejects.toThrow(
      BadRequestException,
    );
  });
  it('rechaza un cuerpo vacío', async () => {
    await expect(pipe.transform({}, metadata)).rejects.toThrow(
      BadRequestException,
    );
  });
  it('recorta los textos y normaliza el slug sin modificar false ni cero', async () => {
    await expect(
      pipe.transform(
        {
          name: ' Café caliente ',
          slug: ' CAFE-CALIENTE ',
          description: ' Texto ',
          imageUrl: null,
          sortOrder: 0,
          isActive: false,
        },
        metadata,
      ),
    ).resolves.toEqual({
      name: 'Café caliente',
      slug: 'cafe-caliente',
      description: 'Texto',
      imageUrl: null,
      sortOrder: 0,
      isActive: false,
    });
  });
  it.each([
    { name: ' ' },
    { name: 'A' },
    { name: 'a'.repeat(81) },
    { slug: 'bad slug' },
    { slug: 'café' },
    { slug: '' },
    { slug: { $ne: null } },
    { description: 'a'.repeat(501) },
    { description: null },
    { imageUrl: 123 },
    { sortOrder: -1 },
    { sortOrder: 1.5 },
    { sortOrder: '1' },
    { sortOrder: null },
    { sortOrder: Number.MAX_SAFE_INTEGER + 1 },
    { isActive: 'false' },
    { isActive: null },
    { unexpected: true },
  ])('rechaza datos inválidos: %j', async (data) => {
    const body = { name: 'Cafés', slug: 'cafes', ...data };
    await expect(pipe.transform(body, metadata)).rejects.toThrow(
      BadRequestException,
    );
  });
});
