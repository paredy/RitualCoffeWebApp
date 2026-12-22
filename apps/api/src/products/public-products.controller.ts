import { Controller, Get, Inject, Param, Query, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { EmptyQueryDto } from '../common/empty-query.dto.js';
import { ListPublicProductsQueryDto } from './dto/list-public-products-query.dto.js';
import { PublicProductSlugDto } from './dto/public-product-slug.dto.js';
import { ProductsService } from './products.service.js';
import { ProductImageStorageService } from './product-image-storage.service.js';

@Controller('menu/products')
export class PublicProductsController {
  constructor(
    @Inject(ProductsService) private readonly products: ProductsService,
  ) {}

  @Get()
  list(@Query() query: ListPublicProductsQueryDto) {
    return this.products.listPublic(query);
  }

  @Get(':slug')
  detail(
    @Param() params: PublicProductSlugDto,
    @Query() _query: EmptyQueryDto,
  ) {
    return this.products.findPublicBySlug(params.slug);
  }
}

@Controller('menu/product-images')
export class PublicProductImagesController {
  constructor(
    @Inject(ProductImageStorageService)
    private readonly images: ProductImageStorageService,
  ) {}

  @Get(':fileName')
  async image(
    @Param('fileName') fileName: string,
    @Res() reply: FastifyReply,
  ) {
    const image = await this.images.read(fileName);
    return reply
      .header('Cache-Control', 'public, max-age=31536000, immutable')
      .header('X-Content-Type-Options', 'nosniff')
      .type(image.contentType)
      .send(image.bytes);
  }
}
