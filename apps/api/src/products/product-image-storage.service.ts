import { randomBytes } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  Inject,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const MAX_IMAGE_BYTES = 2.5 * 1024 * 1024;
const IMAGE_ROUTE = '/api/v1/menu/product-images/';
const FILE_NAME_PATTERN = /^[a-f0-9]{32}\.(?:jpg|png|webp)$/;

const imageTypes = {
  jpeg: { extension: 'jpg', contentType: 'image/jpeg' },
  png: { extension: 'png', contentType: 'image/png' },
  webp: { extension: 'webp', contentType: 'image/webp' },
} as const;

type ImageType = (typeof imageTypes)[keyof typeof imageTypes];

function typeFromBytes(bytes: Buffer): ImageType | undefined {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  )
    return imageTypes.jpeg;
  if (
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    )
  )
    return imageTypes.png;
  if (
    bytes.length >= 12 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  )
    return imageTypes.webp;
  return undefined;
}

function dataUrlMimeType(value: string): string | undefined {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,/.exec(value);
  return match?.[1];
}

@Injectable()
export class ProductImageStorageService {
  private readonly directory: string;

  constructor(@Inject(ConfigService) config: ConfigService) {
    this.directory = resolve(
      config.get<string>('PRODUCT_UPLOAD_DIR') ?? 'uploads/products',
    );
  }

  async persist(value: string | undefined): Promise<string | null> {
    const clean = value?.trim();
    if (!clean) return null;
    if (!clean.startsWith('data:')) return clean;

    const mimeType = dataUrlMimeType(clean);
    const payload = clean.slice(clean.indexOf(',') + 1);
    if (!mimeType || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(payload)) {
      throw new UnsupportedMediaTypeException(
        'La imagen debe ser JPEG, PNG o WebP válida.',
      );
    }
    const bytes = Buffer.from(payload, 'base64');
    if (!bytes.length) {
      throw new UnsupportedMediaTypeException('El archivo de imagen está vacío.');
    }
    if (bytes.length > MAX_IMAGE_BYTES) {
      throw new PayloadTooLargeException('La imagen no puede superar 2.5 MB.');
    }
    const imageType = typeFromBytes(bytes);
    if (!imageType || mimeType !== `image/${imageType === imageTypes.jpeg ? 'jpeg' : imageType.extension}`) {
      throw new UnsupportedMediaTypeException(
        'El contenido del archivo no coincide con su formato de imagen.',
      );
    }

    await mkdir(this.directory, { recursive: true });
    const fileName = `${randomBytes(16).toString('hex')}.${imageType.extension}`;
    await writeFile(resolve(this.directory, fileName), bytes, { flag: 'wx' });
    return `${IMAGE_ROUTE}${fileName}`;
  }

  isManagedUrl(value: string | null | undefined): value is string {
    if (!value?.startsWith(IMAGE_ROUTE)) return false;
    return FILE_NAME_PATTERN.test(value.slice(IMAGE_ROUTE.length));
  }

  async remove(value: string | null | undefined): Promise<void> {
    if (!this.isManagedUrl(value)) return;
    try {
      await unlink(resolve(this.directory, value.slice(IMAGE_ROUTE.length)));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  async read(fileName: string): Promise<{ bytes: Buffer; contentType: string }> {
    if (!FILE_NAME_PATTERN.test(fileName)) throw new NotFoundException();
    const filePath = resolve(this.directory, fileName);
    try {
      const bytes = await readFile(filePath);
      const imageType = typeFromBytes(bytes);
      if (!imageType) throw new NotFoundException();
      return { bytes, contentType: imageType.contentType };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if ((error as NodeJS.ErrnoException).code === 'ENOENT')
        throw new NotFoundException();
      throw error;
    }
  }
}
