import { useEffect } from 'react';
import { Link } from 'react-router';
import { Coffee, Home, UtensilsCrossed } from 'lucide-react';
import { Button } from '../../../shared/ui';

export function NotFoundPage() {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Ritual Coffee Lab — Taza no encontrada';

    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const createdMeta = !meta;
    const previousContent = meta?.content ?? '';

    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'robots';
      document.head.appendChild(meta);
    }
    meta.content = 'noindex, nofollow';

    return () => {
      document.title = previousTitle;
      if (!meta) return;
      if (createdMeta) {
        meta.remove();
      } else {
        meta.content = previousContent;
      }
    };
  }, []);

  return (
    <section className="py-14 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto">
      <div className="bg-cream-light border border-cream-dark rounded-3xl p-8 sm:p-12 text-center shadow-xs space-y-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gold/20 text-forest text-xs font-semibold uppercase tracking-wider">
          <Coffee className="w-3.5 h-3.5 text-forest" />
          <span>Fuera de la barra</span>
        </div>

        <div className="mx-auto w-20 h-20 rounded-full bg-forest text-gold flex items-center justify-center shadow-md">
          <Coffee className="w-9 h-9" />
        </div>

        <div className="space-y-3 max-w-xl mx-auto">
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-forest leading-tight">
            Parece que esta taza no está en nuestro menú
          </h1>
          <p className="text-sm sm:text-base text-forest/75 leading-relaxed">
            La dirección que buscas se perdió entre el aroma del tueste o cambió de lugar.
            Pero tranquilo, siempre hay algo recién extraído esperándote en la barra.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link to="/" className="w-full sm:w-auto">
            <Button
              type="button"
              variant="gold"
              size="md"
              leftIcon={<Home className="w-4 h-4" />}
              className="w-full sm:w-auto"
            >
              Volver al Inicio
            </Button>
          </Link>
          <Link to="/menu" className="w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              size="md"
              leftIcon={<UtensilsCrossed className="w-4 h-4" />}
              className="w-full sm:w-auto"
            >
              Explorar el Menú
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}
