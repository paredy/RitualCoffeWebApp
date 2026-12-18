import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  Clock,
  CheckCircle2,
  Banknote,
  ArrowRight,
  User,
  ChevronDown,
  ChevronUp,
  Plus,
} from 'lucide-react';
import { Button } from '../../../shared/ui';
import {
  loadOrders,
  saveOrders,
  type Order,
  type OrderStatus,
} from '../data/ordersStore';

type OrdersTab = 'active' | OrderStatus;

export function BaristaOrdersPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>(() => loadOrders());
  const [activeTab, setActiveTab] = useState<OrdersTab>('active');
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    saveOrders(orders);
  }, [orders]);

  const toggleCollapse = (orderId: string) => {
    setCollapsedIds((prev) => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  const advanceStatus = (orderId: string) => {
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        if (order.status === 'pending') {
          return {
            ...order,
            status: 'delivered',
            items: order.items.map((item) => ({ ...item, delivered: true })),
          };
        }
        if (order.status === 'delivered') return { ...order, status: 'paid' };
        return order;
      }),
    );
  };

  // Main tab ('active') shows Pendiente + Entregado only; Cobrado moves exclusively to 'paid' tab
  const filteredOrders = orders.filter((o) => {
    if (activeTab === 'active') return o.status !== 'paid';
    return o.status === activeTab;
  });

  const activeCount = orders.filter((o) => o.status !== 'paid').length;
  const pendingCount = orders.filter((o) => o.status === 'pending').length;
  const deliveredCount = orders.filter((o) => o.status === 'delivered').length;
  const paidCount = orders.filter((o) => o.status === 'paid').length;

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'pending':
        return (
          <span className="bg-amber-950/70 text-amber-300 border border-amber-600/40 text-xs px-2.5 py-0.5 rounded-full font-semibold flex items-center gap-1">
            <Clock className="w-3 h-3" /> Pendiente
          </span>
        );
      case 'delivered':
        return (
          <span className="bg-emerald-950/70 text-emerald-300 border border-emerald-600/40 text-xs px-2.5 py-0.5 rounded-full font-semibold flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Entregado
          </span>
        );
      case 'paid':
        return (
          <span className="bg-gold/20 text-gold border border-gold/40 text-xs px-2.5 py-0.5 rounded-full font-semibold flex items-center gap-1">
            <Banknote className="w-3 h-3" /> Cobrado
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Direct Action Bar (no descriptive header text) */}
      <div className="flex items-center justify-end">
        <Link to="/barista/pos" className="w-full sm:w-auto">
          <Button variant="gold" size="md" className="w-full sm:w-auto">
            + Tomar Nueva Orden (POS)
          </Button>
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: 'active', label: 'Activas', count: activeCount },
          { id: 'pending', label: 'Pendientes', count: pendingCount },
          { id: 'delivered', label: 'Entregadas', count: deliveredCount },
          { id: 'paid', label: 'Cobradas', count: paidCount },
        ].map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as OrdersTab)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors flex items-center gap-2 cursor-pointer ${isSelected
                  ? 'bg-gold text-forest'
                  : 'bg-forest/60 text-cream/70 hover:bg-forest-light border border-forest-light'
                }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full ${isSelected ? 'bg-forest text-gold' : 'bg-forest-light text-cream/60'
                  }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Orders Grid */}
      {filteredOrders.length === 0 ? (
        <div className="bg-forest/40 border border-forest-light rounded-3xl p-8 text-center text-cream/60 text-sm">
          No hay órdenes en esta pestaña.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredOrders.map((order) => {
            const isCollapsed = !!collapsedIds[order.id];
            const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);

            return (
              <div
                key={order.id}
                className="bg-forest/60 border border-forest-light rounded-3xl p-4 sm:p-5 shadow-lg flex flex-col justify-between space-y-3 hover:border-gold/40 transition-colors"
              >
                {/* Collapsible Card Header */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleCollapse(order.id)}
                    className="w-full text-left flex items-center justify-between gap-2 pb-2.5 border-b border-forest-light cursor-pointer"
                    aria-expanded={!isCollapsed}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-base sm:text-lg font-bold text-gold shrink-0">
                        #{order.orderNumber}
                      </span>
                      <span className="text-xs text-cream/50 truncate">
                        • {order.createdAt}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {getStatusBadge(order.status)}
                      <span className="p-1 rounded-lg bg-forest-light/70 text-cream/75">
                        {isCollapsed ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronUp className="w-4 h-4" />
                        )}
                      </span>
                    </div>
                  </button>

                  {/* Compact summary always visible */}
                  <div className="flex items-center justify-between text-xs pt-2.5 text-cream/80 gap-2">
                    <span className="font-semibold text-cream flex items-center gap-1.5 truncate">
                      <User className="w-3.5 h-3.5 text-gold shrink-0" />
                      <span className="truncate">{order.customerName}</span>
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      {isCollapsed && (
                        <span className="text-[11px] text-cream/60">
                          {itemCount} ítem{itemCount !== 1 ? 's' : ''}
                        </span>
                      )}
                      <span className="bg-forest px-2.5 py-0.5 rounded-md text-gold font-medium border border-forest-light">
                        {order.tableOrType}
                      </span>
                    </div>
                  </div>

                  {/* Expandable Order Items List */}
                  {!isCollapsed && (
                    <div className="space-y-2 mt-3">
                      {order.items.map((item, idx) => {
                        const hasMixedDelivery =
                          order.status === 'pending' &&
                          order.items.some((i) => i.delivered);
                        const isAlreadyDelivered = hasMixedDelivery && item.delivered;
                        const isNewToPrepare = hasMixedDelivery && !item.delivered;

                        return (
                          <div
                            key={idx}
                            className={`p-2.5 rounded-xl border text-xs ${
                              isAlreadyDelivered
                                ? 'bg-forest/30 border-forest-light/50 opacity-65'
                                : isNewToPrepare
                                  ? 'bg-amber-950/35 border-amber-500/50'
                                  : 'bg-forest/50 border-forest-light'
                            }`}
                          >
                            <div className="flex items-center justify-between font-medium text-cream gap-2">
                              <span className="flex items-center gap-1.5 flex-wrap">
                                <span>
                                  <strong className="text-gold mr-1.5">{item.quantity}x</strong>
                                  <span className={isAlreadyDelivered ? 'line-through text-cream/70' : ''}>
                                    {item.name}
                                  </span>
                                </span>
                                {isAlreadyDelivered && (
                                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-600/40 font-semibold">
                                    Ya entregado
                                  </span>
                                )}
                                {isNewToPrepare && (
                                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-950/90 text-amber-300 border border-amber-500/50 font-semibold">
                                    Por preparar
                                  </span>
                                )}
                              </span>
                              <span className="font-mono text-cream/70 shrink-0">
                                ${(item.price * item.quantity).toFixed(2)}
                              </span>
                            </div>
                            {item.notes && (
                              <p className="text-[11px] text-amber-200/80 italic mt-1 bg-amber-950/40 p-1.5 rounded-md">
                                Nota: {item.notes}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Bottom: Total & Actions */}
                <div className="pt-3 border-t border-forest-light flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] text-cream/50 block">Total</span>
                    <span className="font-serif text-base font-bold text-gold">
                      ${order.total.toFixed(2)} USD
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {(order.status === 'pending' || order.status === 'delivered') && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/barista/pos?orderId=${encodeURIComponent(order.id)}`)}
                        leftIcon={<Plus className="w-3.5 h-3.5" />}
                        className="border-gold/50 text-gold hover:bg-gold/10"
                      >
                        Agregar
                      </Button>
                    )}

                    {order.status === 'pending' && (
                      <Button
                        variant="gold"
                        size="sm"
                        onClick={() => advanceStatus(order.id)}
                        rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                      >
                        Entregar
                      </Button>
                    )}

                    {order.status === 'delivered' && (
                      <Button
                        variant="gold"
                        size="sm"
                        onClick={() => advanceStatus(order.id)}
                        rightIcon={<Banknote className="w-3.5 h-3.5" />}
                      >
                        Cobrar
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
