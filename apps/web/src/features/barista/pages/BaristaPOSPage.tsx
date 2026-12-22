import { useEffect, useRef, useState } from 'react';
import { useMenuProducts } from '../../menu/api/menuApi';
import type { Product } from '../../menu/types/menu';
import { fetchBaristaCategories, type BaristaCategory } from '../../categories/api/categoriesApi';
import { Button } from '../../../shared/ui';
import {
  Coffee,
  Plus,
  Minus,
  CheckCircle2,
  ShoppingBag,
  X,
  ClipboardList,
  Lock,
  ChevronDown,
  Check,
  MapPin,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  appendItemsToOrder,
  appendOrder,
  getOrderById,
  type Order,
} from '../data/ordersStore';
import { getSelectableTableOptions } from '../data/tablesStore';

interface CartItem {
  product: Product;
  quantity: number;
  notes?: string;
}

const POS_DRAFT_STORAGE_PREFIX = 'ritual_barista_pos_draft_v1:';

interface PosDraft {
  cart: CartItem[];
  customerName: string;
  tableNumber: string;
}

function getDraftKey(orderId: string | null) {
  return `${POS_DRAFT_STORAGE_PREFIX}${orderId ? `order:${orderId}` : 'new'}`;
}

function loadPosDraft(orderId: string | null): PosDraft | null {
  try {
    const raw = localStorage.getItem(getDraftKey(orderId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PosDraft>;
    return {
      cart: Array.isArray(parsed.cart) ? parsed.cart : [],
      customerName: typeof parsed.customerName === 'string' ? parsed.customerName : '',
      tableNumber:
        typeof parsed.tableNumber === 'string' && parsed.tableNumber
          ? parsed.tableNumber
          : 'Mesa 1',
    };
  } catch {
    return null;
  }
}

function savePosDraft(orderId: string | null, draft: PosDraft) {
  try {
    if (
      draft.cart.length === 0 &&
      !draft.customerName.trim() &&
      draft.tableNumber === 'Mesa 1'
    ) {
      localStorage.removeItem(getDraftKey(orderId));
      return;
    }
    localStorage.setItem(getDraftKey(orderId), JSON.stringify(draft));
  } catch {
    // Ignore storage errors
  }
}

function clearPosDraft(orderId: string | null) {
  try {
    localStorage.removeItem(getDraftKey(orderId));
  } catch {
    // Ignore storage errors
  }
}

interface TableSelectorProps {
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  bgClass?: string;
}

function TableSelector({
  value,
  disabled = false,
  onChange,
  bgClass = 'bg-forest',
}: TableSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const tableOptions = getSelectableTableOptions();

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full px-2.5 py-1.5 rounded-lg ${bgClass} border ${
          open ? 'border-gold' : 'border-forest-light'
        } text-cream text-xs flex items-center justify-between gap-1.5 hover:border-gold/70 focus:border-gold focus:outline-none transition-colors cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed`}
      >
        <span className="flex items-center gap-1.5 truncate">
          <MapPin className="w-3.5 h-3.5 text-gold shrink-0" />
          <span className="truncate">{value}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-cream/70 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-gold' : ''
          }`}
        />
      </button>

      {open && !disabled && (
        <div
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 z-50 rounded-xl bg-[#07261e] border border-gold/40 shadow-xl p-1.5 space-y-1 max-h-60 overflow-y-auto"
        >
          {tableOptions.map((option) => {
            const isSelected = value === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-gold text-forest font-semibold shadow-xs'
                    : 'text-cream hover:bg-forest-light/70'
                }`}
              >
                <span className="truncate">{option.label}</span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {option.tag && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                        isSelected
                          ? 'bg-forest/15 text-forest'
                          : 'bg-forest/70 text-cream/65'
                      }`}
                    >
                      {option.tag}
                    </span>
                  )}
                  {isSelected && <Check className="w-3.5 h-3.5" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function BaristaPOSPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const existingOrderId = searchParams.get('orderId');
  const prevOrderIdRef = useRef<string | null>(existingOrderId);

  const [existingOrder, setExistingOrder] = useState<Order | null>(() => {
    if (!existingOrderId) return null;
    const found = getOrderById(existingOrderId);
    return found && found.status !== 'paid' ? found : null;
  });

  const { products } = useMenuProducts();
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [categories, setCategories] = useState<BaristaCategory[]>([]);
  useEffect(() => { void fetchBaristaCategories().then(setCategories).catch(() => setCategories([])); }, []);
  const [cart, setCart] = useState<CartItem[]>(() => loadPosDraft(existingOrderId)?.cart ?? []);
  const [customerName, setCustomerName] = useState(
    () => existingOrder?.customerName ?? loadPosDraft(existingOrderId)?.customerName ?? '',
  );
  const [tableNumber, setTableNumber] = useState(
    () => existingOrder?.tableOrType ?? loadPosDraft(existingOrderId)?.tableNumber ?? 'Mesa 1',
  );
  const [orderCreated, setOrderCreated] = useState(false);
  const [mobileTicketOpen, setMobileTicketOpen] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [ticketNumber] = useState(() => Math.floor(Math.random() * 800) + 100);

  useEffect(() => {
    if (prevOrderIdRef.current === existingOrderId) return;
    prevOrderIdRef.current = existingOrderId;

    const draft = loadPosDraft(existingOrderId);
    if (!existingOrderId) {
      setExistingOrder(null);
      setCustomerName(draft?.customerName ?? '');
      setTableNumber(draft?.tableNumber ?? 'Mesa 1');
      setCart(draft?.cart ?? []);
      return;
    }
    const found = getOrderById(existingOrderId);
    if (found && found.status !== 'paid') {
      setExistingOrder(found);
      setCustomerName(found.customerName);
      setTableNumber(found.tableOrType);
      setCart(draft?.cart ?? []);
    } else {
      setExistingOrder(null);
      setCart([]);
    }
  }, [existingOrderId]);

  useEffect(() => {
    if (orderCreated) return;
    savePosDraft(existingOrderId, { cart, customerName, tableNumber });
  }, [cart, customerName, tableNumber, existingOrderId, orderCreated]);

  const availableProducts = products.filter(
    (p) =>
      p.isAvailable &&
      (selectedCategory === 'todos' || (p.categories?.some((category) => category.slug === selectedCategory) ?? p.category === selectedCategory)),
  );

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }
      return [...prev, { product, quantity: 1, notes: '' }];
    });
  };

  const updateQuantity = (productId: string, delta: number) => {
    const target = cart.find((item) => item.product.id === productId);
    if (!target) return;

    if (delta < 0 && target.quantity <= 1) {
      setConfirmRemoveId(productId);
      return;
    }

    setConfirmRemoveId((prev) => (prev === productId ? null : prev));
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId
          ? { ...item, quantity: item.quantity + delta }
          : item,
      ),
    );
  };

  const confirmRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
    setConfirmRemoveId((prev) => (prev === productId ? null : prev));
  };

  const updateNotes = (productId: string, notes: string) => {
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, notes } : item,
      ),
    );
  };

  const newItemsTotal = cart.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0,
  );
  const newItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const existingItemsCount = existingOrder
    ? existingOrder.items.reduce((sum, item) => sum + item.quantity, 0)
    : 0;
  const total = (existingOrder?.total ?? 0) + newItemsTotal;
  const totalItems = existingItemsCount + newItemsCount;

  const handleCreateOrder = () => {
    if (cart.length === 0) return;

    const newOrderItems = cart.map((item) => ({
      name: item.product.name,
      quantity: item.quantity,
      notes: item.notes?.trim() || undefined,
      price: item.product.price,
    }));

    if (existingOrder) {
      appendItemsToOrder(existingOrder.id, newOrderItems);
    } else {
      appendOrder({
        customerName: customerName.trim() || 'Cliente Barra',
        tableOrType: tableNumber,
        items: newOrderItems,
        total: newItemsTotal,
      });
    }

    clearPosDraft(existingOrderId);
    setOrderCreated(true);
    setTimeout(() => {
      navigate('/barista/orders');
    }, 800);
  };

  const renderCartItems = (cardBgClass: string) => {
    if (cart.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center text-center text-cream/40 py-8">
          <Coffee className="w-9 h-9 mb-2 opacity-50" />
          <p className="text-xs">
            {existingOrder
              ? 'Toca productos de la izquierda para añadirlos a la orden.'
              : 'Toca un producto para agregarlo a la orden.'}
          </p>
        </div>
      );
    }

    return cart.map((item) => {
      const isConfirmingRemove = confirmRemoveId === item.product.id;
      return (
        <div
          key={item.product.id}
          className={`${cardBgClass} p-2.5 rounded-xl border ${
            isConfirmingRemove ? 'border-red-400/70' : 'border-forest-light'
          } space-y-1.5 transition-colors`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-cream truncate pr-2">
              {item.product.name}
            </span>
            <span className="font-mono text-gold font-bold">
              ${(item.product.price * item.quantity).toFixed(2)}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <input
              type="text"
              placeholder="Nota (ej. sin azúcar, leche avena)"
              value={item.notes || ''}
              onChange={(e) => updateNotes(item.product.id, e.target.value)}
              className="text-[11px] bg-forest/80 border border-forest-light/60 px-2 py-1 rounded text-cream/80 placeholder:text-cream/30 flex-1 mr-2 focus:border-gold focus:outline-none"
            />

            <div className="flex items-center gap-1 bg-forest-light px-1.5 py-0.5 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => updateQuantity(item.product.id, -1)}
                className="w-5 h-5 flex items-center justify-center text-cream hover:text-gold cursor-pointer"
                aria-label={`Disminuir cantidad de ${item.product.name}`}
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="w-5 text-center text-xs font-mono font-bold text-cream">
                {item.quantity}
              </span>
              <button
                type="button"
                onClick={() => updateQuantity(item.product.id, 1)}
                className="w-5 h-5 flex items-center justify-center text-cream hover:text-gold cursor-pointer"
                aria-label={`Aumentar cantidad de ${item.product.name}`}
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {isConfirmingRemove && (
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-red-400/25">
              <span className="text-[11px] text-red-200 font-medium">
                ¿Quitar producto?
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmRemoveId(null)}
                  className="px-2 py-1 rounded-md bg-forest-light/80 text-cream/85 hover:text-cream text-[11px] font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => confirmRemoveItem(item.product.id)}
                  className="px-2.5 py-1 rounded-md bg-red-500/90 hover:bg-red-500 text-white text-[11px] font-semibold cursor-pointer"
                >
                  Quitar
                </button>
              </div>
            </div>
          )}
        </div>
      );
    });
  };

  const renderExistingLockedItems = () => {
    if (!existingOrder || existingOrder.items.length === 0) return null;
    return (
      <div className="space-y-1.5 pb-2.5 border-b border-forest-light/80">
        <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold text-emerald-300">
          <Lock className="w-3 h-3" />
          <span>
            {existingOrder.status === 'delivered'
              ? 'Ya entregado (no editable)'
              : 'En la orden actual (no editable)'}
          </span>
        </div>
        {existingOrder.items.map((item, idx) => (
          <div
            key={`existing-${idx}`}
            className="bg-forest/35 p-2 rounded-xl border border-forest-light/60 text-xs opacity-80"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-cream/90 truncate">
                <strong className="text-gold mr-1">{item.quantity}x</strong>
                {item.name}
              </span>
              <span className="font-mono text-cream/70 shrink-0">
                ${(item.price * item.quantity).toFixed(2)}
              </span>
            </div>
            {item.notes && (
              <p className="text-[10px] text-amber-200/70 italic mt-0.5">
                Nota: {item.notes}
              </p>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full pb-24 lg:pb-0">
      {/* Left: Product Selection Grid */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-4">
        {existingOrder && (
          <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-emerald-200">
            <span>
              Agregando productos a{' '}
              <strong className="text-gold font-mono">#{existingOrder.orderNumber}</strong> ·{' '}
              {existingOrder.customerName} ({existingOrder.tableOrType})
            </span>
            <button
              type="button"
              onClick={() => navigate('/barista/orders')}
              className="text-cream/70 hover:text-cream underline shrink-0 cursor-pointer"
            >
              Volver
            </button>
          </div>
        )}

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          {[
            { id: 'todos', label: 'Todos' },
            ...categories.filter((category) => category.isActive).map((category) => ({ id: category.slug, label: category.name })),
          ].map((cat) => (
            <button key={cat.id} onClick={() => setSelectedCategory(cat.id)} className={"px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer " + (selectedCategory === cat.id ? 'bg-gold text-forest font-bold' : 'bg-forest/60 text-cream/70 hover:bg-forest-light border border-forest-light')}>
              {cat.label}
            </button>
          ))}
        </div>
        {/* Fast touchable items grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {availableProducts.map((p) => (
            <button
              key={p.id}
              onClick={() => addToCart(p)}
              className="bg-forest/60 border border-forest-light hover:border-gold/60 active:scale-98 p-3.5 rounded-2xl flex flex-col justify-between text-left transition-all cursor-pointer group shadow-sm min-h-[110px]"
            >
              <div>
                <span className="text-[10px] text-gold uppercase tracking-wider font-semibold block">
                  {p.categories?.map((category) => category.name).join(', ') || p.category}
                </span>
                <h4 className="font-serif text-sm font-bold text-cream mt-1 line-clamp-2 group-hover:text-gold transition-colors">
                  {p.name}
                </h4>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-forest-light/60 mt-2">
                <span className="font-mono text-xs font-semibold text-cream/90">
                  ${p.price.toFixed(2)}
                </span>
                <span className="w-6 h-6 rounded-full bg-forest-light group-hover:bg-gold group-hover:text-forest flex items-center justify-center text-xs text-cream transition-colors">
                  +
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Right: Current Ticket / Bill (Desktop sticky panel) */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-4 bg-forest/80 border border-forest-light rounded-3xl p-5 shadow-2xl flex-col justify-between h-[calc(100vh-140px)] sticky top-20">
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between pb-3 border-b border-forest-light">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-gold" />
              <h2 className="font-serif text-lg font-bold text-cream">
                {existingOrder ? `Orden #${existingOrder.orderNumber}` : 'Nueva Comanda'}
              </h2>
            </div>
            <span className="text-xs bg-forest-light px-2 py-0.5 rounded text-cream/70 font-mono">
              {existingOrder ? 'Ampliación' : `Ticket #${ticketNumber}`}
            </span>
          </div>

          {/* Customer & Table details */}
          <div className="grid grid-cols-2 gap-2 py-3 border-b border-forest-light">
            <div>
              <label className="text-[10px] uppercase font-semibold text-cream/60 block mb-1">
                Cliente
              </label>
              <input
                type="text"
                placeholder="Nombre"
                value={customerName}
                disabled={Boolean(existingOrder)}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-forest border border-forest-light text-cream text-xs focus:border-gold focus:outline-none disabled:opacity-65"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase font-semibold text-cream/60 block mb-1">
                Ubicación
              </label>
              <TableSelector
                value={tableNumber}
                disabled={Boolean(existingOrder)}
                onChange={setTableNumber}
                bgClass="bg-forest"
              />
            </div>
          </div>

          {/* Cart items list */}
          <div className="flex-1 overflow-y-auto py-3 space-y-2 pr-1">
            {renderExistingLockedItems()}

            {existingOrder && (
              <div className="text-[10px] uppercase tracking-wider font-semibold text-gold pt-1">
                Nuevos por agregar
              </div>
            )}

            {renderCartItems('bg-forest/60')}
          </div>
        </div>

        {/* Footer & Checkout button */}
        <div className="pt-3 border-t border-forest-light space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-cream/70">Total Orden</span>
            <span className="font-serif text-2xl font-bold text-gold">
              ${total.toFixed(2)} USD
            </span>
          </div>

          <Button
            variant="gold"
            size="lg"
            disabled={cart.length === 0 || orderCreated}
            onClick={handleCreateOrder}
            className="w-full text-base font-bold shadow-lg"
          >
            {orderCreated ? (
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                {existingOrder ? '¡Orden Actualizada!' : '¡Comanda Guardada!'}
              </span>
            ) : existingOrder ? (
              'Guardar y Pasar a Pendiente'
            ) : (
              'Guardar Orden'
            )}
          </Button>
        </div>
      </div>

      {/* Mobile Floating Order FAB */}
      <button
        type="button"
        onClick={() => setMobileTicketOpen(true)}
        aria-label="Abrir comanda"
        className="lg:hidden fixed bottom-5 right-5 z-40 w-14 h-14 rounded-full bg-gold text-forest shadow-2xl border-2 border-forest/20 flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
      >
        <ClipboardList className="w-6 h-6 stroke-[2.2]" />
        {totalItems > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1 rounded-full bg-forest text-gold border-2 border-gold text-[11px] font-bold flex items-center justify-center shadow-sm">
            {totalItems}
          </span>
        )}
      </button>

      {/* Mobile Ticket Drawer / Modal */}
      {mobileTicketOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end">
          <div className="w-full max-h-[85vh] bg-forest border-t-2 border-gold/60 rounded-t-3xl p-5 flex flex-col justify-between shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-forest-light">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-gold" />
                <h2 className="font-serif text-lg font-bold text-cream">
                  {existingOrder ? `Orden #${existingOrder.orderNumber}` : 'Nueva Comanda'}
                </h2>
                <span className="text-[11px] bg-forest-light px-2 py-0.5 rounded text-cream/70 font-mono">
                  {existingOrder ? 'Ampliación' : `#${ticketNumber}`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileTicketOpen(false)}
                className="p-1.5 rounded-full text-cream/70 hover:text-cream hover:bg-forest-light cursor-pointer"
                aria-label="Cerrar comanda"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 py-3 border-b border-forest-light">
              <div>
                <label className="text-[10px] uppercase font-semibold text-cream/60 block mb-1">
                  Cliente
                </label>
                <input
                  type="text"
                  placeholder="Nombre"
                  value={customerName}
                  disabled={Boolean(existingOrder)}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#051c16] border border-forest-light text-cream text-xs focus:border-gold focus:outline-none disabled:opacity-65"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-cream/60 block mb-1">
                  Ubicación
                </label>
                <TableSelector
                  value={tableNumber}
                  disabled={Boolean(existingOrder)}
                  onChange={setTableNumber}
                  bgClass="bg-[#051c16]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-2 max-h-[42vh]">
              {renderExistingLockedItems()}

              {existingOrder && (
                <div className="text-[10px] uppercase tracking-wider font-semibold text-gold pt-1">
                  Nuevos por agregar
                </div>
              )}

              {renderCartItems('bg-[#051c16]/70')}
            </div>

            <div className="pt-3 border-t border-forest-light space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-cream/70">Total Orden</span>
                <span className="font-serif text-xl font-bold text-gold">
                  ${total.toFixed(2)} USD
                </span>
              </div>

              <Button
                variant="gold"
                size="lg"
                disabled={cart.length === 0 || orderCreated}
                onClick={handleCreateOrder}
                className="w-full text-base font-bold shadow-lg"
              >
                {orderCreated ? (
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5" />
                    {existingOrder ? '¡Orden Actualizada!' : '¡Comanda Guardada!'}
                  </span>
                ) : existingOrder ? (
                  'Guardar y Pasar a Pendiente'
                ) : (
                  'Guardar Orden'
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
