import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { ClipboardList, PlusCircle, UtensilsCrossed, LogOut, Users, Coffee, LayoutGrid, Tags, Layers } from 'lucide-react';
import logoImg from '../../assets/RITUAL_Coffee_Lab_LOGO.jpeg';
import { useAuth } from '../../features/auth/context/AuthContext';

const BARISTA_ROUTE_TITLES: Record<string, string> = {
  '/barista': 'Órdenes — Ritual Barista',
  '/barista/orders': 'Órdenes — Ritual Barista',
  '/barista/pos': 'Tomar Orden — Ritual Barista',
  '/barista/menu': 'Gestión de Menú — Ritual Barista',
  '/barista/categories': 'Categorías — Ritual Barista',
  '/barista/menu-groups': 'Grupos de Menú — Ritual Barista',
  '/barista/tables': 'Mesas — Ritual Barista',
  '/barista/coffee-types': 'Tipos de Café — Ritual Barista',
  '/barista/users': 'Personal — Ritual Barista',
};

export function BaristaLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  useEffect(() => {
    document.title =
      BARISTA_ROUTE_TITLES[location.pathname] ?? 'Ritual Barista — Barra & Cocina';
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const baristaNav = [
    { to: '/barista/orders', label: 'Órdenes', icon: ClipboardList },
    { to: '/barista/pos', label: 'Tomar Orden', icon: PlusCircle },
    { to: '/barista/menu', label: 'Menú', icon: UtensilsCrossed },
    { to: '/barista/tables', label: 'Mesas', icon: LayoutGrid },
    { to: '/barista/coffee-types', label: 'Tipos de café', icon: Coffee },
    { to: '/barista/categories', label: 'Categorías', icon: Tags },
    { to: '/barista/menu-groups', label: 'Grupos del menú', icon: Layers },
    ...(user?.role === 'admin'
      ? [{ to: '/barista/users', label: 'Personal', icon: Users }]
      : []),
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#051c16] text-cream overflow-x-hidden">
      {/* Barista Header Bar */}
      <header className="sticky top-0 z-40 bg-forest border-b border-forest-light shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">

            {/* Brand / Mode Indicator */}
            <div className="flex items-center gap-3">
              <Link to="/barista/orders" className="flex items-center gap-2.5">
                <div className="w-14 h-[60px] rounded-none overflow-hidden border-0 shrink-0 bg-forest flex items-center justify-center">
                  <img
                    src={logoImg}
                    alt="Ritual Coffee Lab Logo"
                    className="w-full h-full object-contain p-1"
                  />
                </div>
                <div>
                  <span className="font-serif text-lg font-bold text-cream tracking-tight block leading-none">
                    Ritual Barista
                  </span>
                  <span className="text-[10px] text-gold uppercase tracking-wider font-semibold">
                    Sistema de Barra & Cocina
                  </span>
                </div>
              </Link>
            </div>

            {/* Navigation Tabs */}
            <nav className="hidden lg:flex items-center gap-1">
              {baristaNav.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.to || (item.to === '/barista/orders' && location.pathname === '/barista');
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold tracking-wide transition-all ${isActive
                      ? 'bg-gold text-forest shadow-xs'
                      : 'text-cream/80 hover:text-cream hover:bg-forest-light'
                      }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            {/* User & Logout */}
            <div className="flex items-center gap-2.5">
              {user && (
                <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-cream/75 px-2.5 py-1 rounded-full bg-forest-light/60">
                  <span className="font-semibold text-cream">{user.name}</span>
                  <span className="text-gold uppercase text-[10px] tracking-wider">{user.role}</span>
                </span>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-1.5 text-xs text-cream/75 hover:text-red-300 transition-colors border border-forest-light hover:border-red-400/50 px-3 py-1.5 rounded-full cursor-pointer"
                title="Cerrar sesión"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Salir</span>
              </button>
            </div>

          </div>

          {/* Mobile subnavigation bar */}
          <div className="flex lg:hidden items-center justify-between gap-1 overflow-x-auto py-2 border-t border-forest-light">
            {baristaNav.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.to || (item.to === '/barista/orders' && location.pathname === '/barista');
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={`flex flex-col items-center shrink-0 py-1 px-2 rounded-lg text-[10px] font-medium whitespace-nowrap ${isActive ? 'text-gold' : 'text-cream/60'
                    }`}
                >
                  <Icon className="w-4 h-4 mb-0.5" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Barista workspace */}
      <main className="flex-1 min-w-0 max-w-7xl mx-auto w-full p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
}
