import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate, Link } from 'react-router';
import { Eye, EyeOff, Lock, User, AlertCircle, ArrowLeft } from 'lucide-react';
import { Button } from '../../../shared/ui';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { user, isLoading: authLoading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const from =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ||
    '/barista/orders';

  if (!authLoading && user) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedUsername = username.trim().toLowerCase();
    if (!trimmedUsername || !password) {
      setError('Ingresa tu usuario y contraseña.');
      return;
    }

    setIsSubmitting(true);
    try {
      await login(trimmedUsername, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-14rem)] flex items-center justify-center px-4 py-12 sm:py-16">
      <div className="w-full max-w-md">
        <div className="bg-white/80 backdrop-blur-sm border border-cream-dark rounded-3xl shadow-lg p-6 sm:p-8 space-y-6">
          <div className="space-y-2 text-center">
            <span className="inline-block text-[11px] uppercase tracking-[0.2em] font-semibold text-gold-hover bg-gold/15 px-3 py-1 rounded-full">
              Acceso del Personal
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-forest">
              Iniciar Sesión
            </h1>
            <p className="text-sm text-sage">
              Ingresa con tu usuario de barra o administración.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="login-username"
                className="block text-xs font-semibold uppercase tracking-wider text-forest/80"
              >
                Usuario
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-sage absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ej. erick"
                  disabled={isSubmitting}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-cream-dark bg-cream/40 text-forest placeholder:text-sage/60 text-sm focus:outline-none focus:ring-2 focus:ring-gold focus:border-gold transition-all"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold uppercase tracking-wider text-forest/80"
              >
                Contraseña
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-sage absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  disabled={isSubmitting}
                  className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-cream-dark bg-cream/40 text-forest placeholder:text-sage/60 text-sm focus:outline-none focus:ring-2 focus:ring-gold focus:border-gold transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-sage hover:text-forest transition-colors cursor-pointer"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              variant="gold"
              size="lg"
              className="w-full mt-2"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Ingresando...' : 'Ingresar'}
            </Button>
          </form>

          <div className="pt-2 text-center border-t border-cream-dark/70">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-sage hover:text-forest transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Volver al sitio público</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
