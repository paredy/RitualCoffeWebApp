import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { mongo, type Model } from 'mongoose';
import { CoffeeType } from './schemas/coffee-type.schema.js';
import type { CreateCoffeeTypeDto } from './dto/create-coffee-type.dto.js';
import type { UpdateCoffeeTypeDto } from './dto/update-coffee-type.dto.js';
import {
  toCoffeeType,
  type CoffeeTypeResponseDto,
} from './dto/coffee-type-response.dto.js';

const editableFields = [
  'name',
  'slug',
  'classification',
  'scientificName',
  'description',
  'origin',
  'flavorNotes',
  'imageUrl',
  'isPublished',
  'sortOrder',
] as const;

@Injectable()
export class CoffeeTypesService {
  constructor(
    @InjectModel(CoffeeType.name)
    private readonly coffeeTypes: Model<CoffeeType>,
  ) {}

  async listPublic(): Promise<{ data: CoffeeTypeResponseDto[] }> {
    return this.list(true);
  }

  async listAll(): Promise<{ data: CoffeeTypeResponseDto[] }> {
    return this.list(false);
  }

  private async list(
    onlyPublished: boolean,
  ): Promise<{ data: CoffeeTypeResponseDto[] }> {
    const types = await this.coffeeTypes
      .find(onlyPublished ? { isPublished: true } : {})
      .select({
        name: 1,
        slug: 1,
        classification: 1,
        scientificName: 1,
        description: 1,
        origin: 1,
        flavorNotes: 1,
        imageUrl: 1,
        isPublished: 1,
        sortOrder: 1,
      })
      .sort({ sortOrder: 1, _id: 1 })
      .lean()
      .exec();
    return { data: types.map(toCoffeeType) };
  }

  async create(
    dto: CreateCoffeeTypeDto,
  ): Promise<{ data: CoffeeTypeResponseDto }> {
    try {
      const type = await this.coffeeTypes.create({
        name: dto.name,
        slug: dto.slug,
        classification: dto.classification,
        description: dto.description,
        scientificName: dto.scientificName,
        origin: dto.origin,
        flavorNotes: dto.flavorNotes,
        imageUrl: dto.imageUrl,
        isPublished: dto.isPublished,
        sortOrder: dto.sortOrder,
      });
      return { data: toCoffeeType(type) };
    } catch (error) {
      this.rethrowWriteError(error);
    }
  }

  async update(
    id: string,
    dto: UpdateCoffeeTypeDto,
  ): Promise<{ data: CoffeeTypeResponseDto }> {
    if (!editableFields.some((field) => dto[field] !== undefined))
      throw new BadRequestException(
        'Incluye al menos un campo para actualizar',
      );
    const type = await this.requireById(id);
    for (const field of editableFields) {
      if (dto[field] !== undefined) type.set(field, dto[field]);
    }
    try {
      await type.save();
      return { data: toCoffeeType(type) };
    } catch (error) {
      this.rethrowWriteError(error);
    }
  }

  async setPublication(
    id: string,
    isPublished: boolean,
  ): Promise<{ data: CoffeeTypeResponseDto }> {
    const type = await this.requireById(id);
    type.isPublished = isPublished;
    await type.save();
    return { data: toCoffeeType(type) };
  }

  async delete(id: string): Promise<{ success: true }> {
    const type = await this.coffeeTypes.findByIdAndDelete(id).exec();
    if (!type) throw new NotFoundException('Tipo de café no encontrado');
    return { success: true };
  }

  private async requireById(id: string) {
    const type = await this.coffeeTypes.findById(id).exec();
    if (!type) throw new NotFoundException('Tipo de café no encontrado');
    return type;
  }

  private rethrowWriteError(error: unknown): never {
    if (error instanceof mongo.MongoServerError && error.code === 11000)
      throw new ConflictException('Ya existe un tipo de café con ese slug');
    throw error;
  }
}
