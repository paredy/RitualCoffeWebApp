import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { CreateCoffeeTypeDto } from './create-coffee-type.dto.js';
import { UpdateCoffeeTypeDto } from './update-coffee-type.dto.js';
import { CoffeeTypePublicationDto } from './coffee-type-publication.dto.js';

const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
});
const valid = {
  name: 'Bourbon',
  slug: 'bourbon',
  classification: 'variety',
  description: 'Descripción',
};
const createMetadata = { type: 'body' as const, metatype: CreateCoffeeTypeDto };
const updateMetadata = { type: 'body' as const, metatype: UpdateCoffeeTypeDto };

describe('Validación de Coffee Types', () => {
  it.each(['name', 'slug', 'classification', 'description'])(
    'requiere %s al crear',
    async (field) => {
      const payload: Record<string, unknown> = { ...valid };
      delete payload[field];
      await expect(pipe.transform(payload, createMetadata)).rejects.toThrow(
        BadRequestException,
      );
    },
  );

  it('normaliza textos sin alterar valores false, cero o null', async () => {
    await expect(
      pipe.transform(
        {
          ...valid,
          name: ' Bourbon ',
          slug: ' BOURBON ',
          description: ' Texto ',
          scientificName: null,
          flavorNotes: [' Floral ', ' Cacao '],
          isPublished: false,
          sortOrder: 0,
        },
        createMetadata,
      ),
    ).resolves.toMatchObject({
      name: 'Bourbon',
      slug: 'bourbon',
      description: 'Texto',
      scientificName: null,
      flavorNotes: ['Floral', 'Cacao'],
      isPublished: false,
      sortOrder: 0,
    });
  });

  it('permite actualizar un campo sin exigir el resto ni agregar valores predeterminados', async () => {
    const result = (await pipe.transform(
      { description: ' Nueva descripción ' },
      updateMetadata,
    )) as UpdateCoffeeTypeDto;
    expect(result.description).toBe('Nueva descripción');
    expect(result.isPublished).toBeUndefined();
    expect(result.sortOrder).toBeUndefined();
    expect(result.flavorNotes).toBeUndefined();
  });

  describe.each([createMetadata, updateMetadata])(
    '$metatype.name',
    (metadata) => {
      it.each([
        { name: ' ' },
        { name: null },
        { name: 1 },
        { slug: 'bad slug' },
        { slug: 'café' },
        { slug: null },
        { slug: { $ne: null } },
        { classification: 'drink' },
        { classification: null },
        { description: ' ' },
        { description: null },
        { scientificName: 1 },
        { origin: {} },
        { imageUrl: 42 },
        { flavorNotes: null },
        { flavorNotes: 'Floral' },
        { flavorNotes: [1] },
        { flavorNotes: [' '] },
        { sortOrder: -1 },
        { sortOrder: 0.5 },
        { sortOrder: '1' },
        { sortOrder: null },
        { sortOrder: Number.MAX_SAFE_INTEGER + 1 },
        { isPublished: 'false' },
        { isPublished: 1 },
        { isPublished: null },
        { _id: '507f1f77bcf86cd799439011' },
        { productId: '507f1f77bcf86cd799439011' },
        { $set: { isPublished: true } },
      ])('rechaza %j', async (invalid) => {
        await expect(
          pipe.transform({ ...valid, ...invalid }, metadata),
        ).rejects.toThrow(BadRequestException);
      });
    },
  );

  it.each([
    {},
    { isPublished: 'false' },
    { isPublished: null },
    { isPublished: 0 },
    { isPublished: true, name: 'No permitido' },
  ])('PATCH rechaza %j', async (payload) => {
    await expect(
      pipe.transform(payload, {
        type: 'body',
        metatype: CoffeeTypePublicationDto,
      }),
    ).rejects.toThrow(BadRequestException);
  });
  it.each([true, false])(
    'PATCH acepta el estado explícito %s',
    async (isPublished) => {
      await expect(
        pipe.transform(
          { isPublished },
          { type: 'body', metatype: CoffeeTypePublicationDto },
        ),
      ).resolves.toEqual({ isPublished });
    },
  );
});
