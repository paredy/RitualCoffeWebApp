import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { mongo, type Model } from 'mongoose';
import type { CreateCategoryDto } from './dto/create-category.dto.js';
import type { CategoryResponseDto } from './dto/category-response.dto.js';
import { Category } from './schemas/category.schema.js';
import {
  toPublicCategory,
  type PublicCategoryRecord,
  type PublicCategoryResponseDto,
} from './dto/public-category-response.dto.js';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectModel(Category.name) private readonly categories: Model<Category>,
  ) {}

  async create(dto: CreateCategoryDto): Promise<{ data: CategoryResponseDto }> {
    try {
      const category = await this.categories.create({
        name: dto.name,
        slug: dto.slug,
        ...(dto.description === undefined
          ? {}
          : { description: dto.description }),
        ...(dto.imageUrl === undefined ? {} : { imageUrl: dto.imageUrl }),
        ...(dto.sortOrder === undefined ? {} : { sortOrder: dto.sortOrder }),
        ...(dto.isActive === undefined ? {} : { isActive: dto.isActive }),
      });
      return {
        data: {
          ...toPublicCategory(category),
          sortOrder: category.sortOrder,
          isActive: category.isActive,
        },
      };
    } catch (error) {
      if (error instanceof mongo.MongoServerError && error.code === 11000) {
        throw new ConflictException('Ya existe una categoría con ese slug');
      }
      throw error;
    }
  }

  async listPublic(): Promise<{ data: PublicCategoryResponseDto[] }> {
    const categories = await this.categories
      .find({ isActive: true })
      .select({ name: 1, slug: 1, description: 1, imageUrl: 1 })
      .sort({ sortOrder: 1, _id: 1 })
      .lean<PublicCategoryRecord[]>()
      .exec();
    return { data: categories.map(toPublicCategory) };
  }
}
