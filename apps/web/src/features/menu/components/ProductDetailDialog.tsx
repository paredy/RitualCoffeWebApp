import { useState } from "react";
import type { PublicMenuProduct } from "../types/publicMenu";
import { AdaptiveDialog } from "../../../shared/ui/AdaptiveDialog";
import { MethodIcon } from "../../../shared/ui/MethodIcons";
import { MapPin, Flame, Info, Coffee } from "lucide-react";
import {
  formatMenuMoney,
  productPriceLabel,
} from "../utils/publicMenuPresentation";

interface Props {
  product: PublicMenuProduct | null;
  isOpen: boolean;
  onClose: () => void;
}

export function ProductDetailDialog({ product, isOpen, onClose }: Props) {
  if (!product) return null;
  return (
    <ProductDetailContent
      key={product.id}
      product={product}
      isOpen={isOpen}
      onClose={onClose}
    />
  );
}

function ProductDetailContent({
  product,
  isOpen,
  onClose,
}: Omit<Props, "product"> & { product: PublicMenuProduct }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const showImage = product.imageUrl && failedImage !== product.imageUrl;
  return (
    <AdaptiveDialog
      isOpen={isOpen}
      onClose={onClose}
      title={product.name}
      maxWidth="3xl"
      variant="forest"
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6 items-stretch text-cream">
        <div className="md:col-span-5">
          <div className="relative w-full aspect-[4/3] max-h-72 md:aspect-auto md:h-full md:min-h-[300px] rounded-2xl overflow-hidden bg-forest-light/60 border border-gold/30">
            {showImage ? (
              <img
                src={product.imageUrl!}
                alt={product.name}
                onError={() => setFailedImage(product.imageUrl)}
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <div className="h-full min-h-40 flex flex-col items-center justify-center gap-2 p-6 text-cream/70">
                <Coffee className="w-12 h-12 text-gold" aria-hidden="true" />
                <span className="text-xs">Imagen no disponible</span>
              </div>
            )}
          </div>
        </div>
        <div className="md:col-span-7 space-y-4 min-w-0 break-words">
          <div>
            <p className="text-xs text-gold mb-2">{(product.categories ?? [product.category]).map((category) => category.name).join(' · ')}</p>
            {product.origin && (
              <p className="flex items-start gap-1.5 text-xs text-cream/85 mb-2">
                <MapPin
                  className="w-4 h-4 text-gold shrink-0"
                  aria-hidden="true"
                />
                {product.origin}
              </p>
            )}
            <p className="text-2xl font-serif font-semibold text-gold">
              {productPriceLabel(product)}
            </p>
          </div>
          <div className="bg-forest-light/40 p-3.5 rounded-xl border border-gold/25">
            <h3 className="text-xs uppercase tracking-wider font-bold text-gold mb-1">
              Descripción
            </h3>
            <p className="text-sm text-cream/90 leading-relaxed whitespace-pre-line">
              {product.description}
            </p>
          </div>
          {product.pricingType === "variant" && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gold mb-2">
                Opciones y precios
              </h3>
              <ul className="space-y-2">
                {product.variants.map((variant) => (
                  <li
                    key={variant.code}
                    className="flex justify-between gap-3 text-sm"
                  >
                    <span>{variant.name}</span>
                    <span className="shrink-0">
                      {formatMenuMoney(variant.price)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {(product.roastLevel ||
            product.extractionMethod ||
            product.temperature) && (
            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              {product.roastLevel && (
                <div className="bg-forest-light/50 p-2 rounded-lg border border-gold/20">
                  <dt className="text-gold flex gap-1 items-center">
                    <Flame className="w-3 h-3" aria-hidden="true" />
                    Tostado
                  </dt>
                  <dd className="mt-1">{product.roastLevel}</dd>
                </div>
              )}
              {product.extractionMethod && (
                <div className="bg-forest-light/50 p-2 rounded-lg border border-gold/20">
                  <dt className="text-gold flex gap-1 items-center">
                    <MethodIcon
                      method={product.extractionMethod}
                      className="w-3 h-3"
                    />
                    Método
                  </dt>
                  <dd className="mt-1">{product.extractionMethod}</dd>
                </div>
              )}
              {product.temperature && (
                <div className="bg-forest-light/50 p-2 rounded-lg border border-gold/20">
                  <dt className="text-gold">Temperatura</dt>
                  <dd className="mt-1">{product.temperature}</dd>
                </div>
              )}
            </dl>
          )}
          {!!product.tastingNotes?.length && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gold mb-2">
                Notas sensoriales
              </h3>
              <ul className="flex flex-wrap gap-1.5">
                {product.tastingNotes.map((note, index) => (
                  <li
                    key={index}
                    className="bg-gold/20 border border-gold/40 text-xs px-2.5 py-0.5 rounded-full"
                  >
                    {note}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!!product.allergens?.length && (
            <p className="flex items-start gap-1.5 px-3 py-2 bg-forest-light/40 rounded-lg text-xs border border-gold/20">
              <Info className="w-4 h-4 text-gold shrink-0" aria-hidden="true" />
              <span>Contiene: {product.allergens.join(", ")}</span>
            </p>
          )}
          {product.extras.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gold mb-2">
                Extras disponibles
              </h3>
              <ul className="space-y-2">
                {product.extras.map((extra) => (
                  <li
                    key={extra.code}
                    className="flex justify-between gap-3 text-sm"
                  >
                    <span>{extra.name}</span>
                    <span className="shrink-0">
                      + {formatMenuMoney(extra.price)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </AdaptiveDialog>
  );
}
