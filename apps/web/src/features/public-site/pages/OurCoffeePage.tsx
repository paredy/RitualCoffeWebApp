import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../../shared/ui';
import { Sparkles, MapPin, ShieldCheck, ArrowRight, Coffee, Loader2 } from 'lucide-react';
import { fetchCoffeeTypes, type CoffeeType } from '../api/coffeeTypesApi';

type CoffeeState =
  | { status: 'loading' }
  | { status: 'success'; data: CoffeeType[] }
  | { status: 'error'; message: string };

function CoffeeTypeCard({ coffee }: { coffee: CoffeeType }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const showImage = coffee.imageUrl?.trim() && failedImage !== coffee.imageUrl;
  return (
    <article className="bg-cream-light border border-cream-dark/90 rounded-3xl overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between min-w-0">
      <div>
        <div className="h-52 w-full overflow-hidden bg-cream-dark relative">
          {showImage ? (
            <img src={coffee.imageUrl!} alt={coffee.name} loading="lazy"
              onError={() => setFailedImage(coffee.imageUrl)}
              className="w-full h-full object-cover hover:scale-105 transition-transform duration-500" />
          ) : (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-forest/60">
              <Coffee className="w-12 h-12 text-gold" aria-hidden="true" />
              <span className="text-sm">Imagen no disponible</span>
            </div>
          )}
          <span className="absolute top-3 left-3 bg-forest/85 backdrop-blur-xs text-gold px-2.5 py-1 rounded-full text-xs font-semibold shadow-sm">
            {coffee.classification === 'species' ? 'Especie' : 'Variedad'}
          </span>
        </div>
        <div className="p-6 space-y-4 break-words">
          <div>
            {coffee.origin?.trim() && (
              <div className="flex items-start gap-1.5 text-xs text-sage font-medium uppercase tracking-wider mb-1">
                <MapPin className="w-3.5 h-3.5 text-gold shrink-0" aria-hidden="true" />
                <span>{coffee.origin}</span>
              </div>
            )}
            <h2 className="font-serif text-xl font-bold text-forest">{coffee.name}</h2>
            {coffee.scientificName?.trim() && (
              <p className="mt-1 text-sm italic text-sage">{coffee.scientificName}</p>
            )}
          </div>
          <p className="text-sm text-forest/85 leading-relaxed whitespace-pre-line">{coffee.description}</p>
          {coffee.flavorNotes.length > 0 && (
            <div className="bg-forest/5 p-3 rounded-xl border border-forest/10">
              <h3 className="text-[11px] font-bold text-forest uppercase tracking-wider mb-2">Notas en taza</h3>
              <ul className="flex flex-wrap gap-2">
                {coffee.flavorNotes.map((note, index) => (
                  <li key={index} className="text-xs text-forest/85 bg-cream px-2 py-1 rounded-full">{note}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
      <div className="p-6 border-t border-cream-dark">
        <Link to="/menu" className="inline-flex items-center gap-1.5 text-xs font-medium text-forest border border-forest/30 rounded-full px-3 py-1.5 hover:bg-forest/5 transition-colors">
          Explorar el menú <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function OurCoffeePage() {
  const [state, setState] = useState<CoffeeState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (import.meta.env.MODE === 'cpanel-temporary') return;
    const controller = new AbortController();
    void fetchCoffeeTypes(controller.signal).then(
      (data) => { if (!controller.signal.aborted) setState({ status: 'success', data }); },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setState({ status: 'error', message: error instanceof Error ? error.message : 'No pudimos cargar nuestros cafés.' });
        }
      },
    );
    return () => controller.abort();
  }, [attempt]);

  const retry = () => {
    setState({ status: 'loading' });
    setAttempt((current) => current + 1);
  };

  return (
    <div className="py-10 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-16">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold/20 text-forest text-xs font-semibold uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5 text-forest" />
          <span>Trazabilidad & Cosechas Ecuatorianas</span>
        </div>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-forest">
          Nuestro Café: De la Finca a la Taza
        </h1>
        <p className="text-base text-forest/80 leading-relaxed">
          Manejamos todos los aspectos de la trazabilidad del café: desde la planta en colaboración con caficultores de las provincias de <strong>Pichincha</strong> y <strong>Loja</strong> hasta la taza en nuestra cafetería en Ambato, donde podrás sentir de primera mano <em>el ritual de un café de verdad</em>.
        </p>
      </div>

      {import.meta.env.MODE === 'cpanel-temporary' ? (
        <section aria-label="Nuestros origenes" className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <article className="rounded-3xl border border-cream-dark bg-cream-light p-7 text-center">
            <MapPin className="mx-auto h-7 w-7 text-gold" aria-hidden="true" />
            <h2 className="mt-4 font-serif text-xl font-bold text-forest">Pichincha</h2>
            <p className="mt-2 text-sm leading-relaxed text-forest/75">Una de las regiones ecuatorianas que forma parte de nuestra trazabilidad cafetera.</p>
          </article>
          <article className="rounded-3xl border border-cream-dark bg-cream-light p-7 text-center">
            <MapPin className="mx-auto h-7 w-7 text-gold" aria-hidden="true" />
            <h2 className="mt-4 font-serif text-xl font-bold text-forest">Loja</h2>
            <p className="mt-2 text-sm leading-relaxed text-forest/75">Trabajamos junto a caficultores de esta provincia para acercar su caf&#233; a cada taza.</p>
          </article>
          <article className="rounded-3xl border border-cream-dark bg-cream-light p-7 text-center">
            <Coffee className="mx-auto h-7 w-7 text-gold" aria-hidden="true" />
            <h2 className="mt-4 font-serif text-xl font-bold text-forest">De la finca a la taza</h2>
            <p className="mt-2 text-sm leading-relaxed text-forest/75">Conoce el cuidado del origen y el trabajo detr&#225;s de nuestra experiencia de caf&#233; en Ambato.</p>
          </article>
        </section>
      ) : <section aria-label="Nuestros caf?s" aria-busy={state.status === 'loading'}>
        {state.status === 'loading' && (
          <div role="status" className="flex items-center justify-center gap-3 py-12 text-forest/75">
            <Loader2 className="w-6 h-6 animate-spin text-gold" aria-hidden="true" />
            <p>Cargando nuestros cafés...</p>
          </div>
        )}
        {state.status === 'error' && (
          <div className="text-center rounded-3xl border border-cream-dark bg-cream-light p-8 space-y-4">
            <p role="alert" className="text-forest/85">{state.message}</p>
            <Button type="button" variant="outline" onClick={retry}>Reintentar</Button>
          </div>
        )}
        {state.status === 'success' && (state.data.length === 0 ? (
          <p role="status" className="text-center rounded-3xl border border-cream-dark bg-cream-light p-8 text-forest/75">
            Pronto compartiremos aquí nuestros cafés. Vuelve a visitarnos.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {state.data.map((coffee) => <CoffeeTypeCard key={coffee.id} coffee={coffee} />)}
          </div>
        ))}
      </section>}

      {/* Sustainable Commitment Banner */}
      <div className="bg-forest text-cream rounded-3xl p-8 sm:p-12 flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="flex items-center gap-2 text-gold text-xs font-bold uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" />
            <span>Comercio Directo y Transparente en Ecuador</span>
          </div>
          <h3 className="font-serif text-2xl sm:text-3xl font-bold text-cream">
            Alianzas directas con caficultores de Loja y Pichincha
          </h3>
          <p className="text-sm text-cream/70 leading-relaxed">
            Apoyamos micro-lotes de alta puntuación SCA, pagando precios justos que incentivan el cuidado ambiental y el relevo generacional en el campo ecuatoriano.
          </p>
        </div>
        <Link to="/menu">
          <Button variant="gold" size="lg">
            Degustar Hoy
          </Button>
        </Link>
      </div>
    </div>
  );
}
