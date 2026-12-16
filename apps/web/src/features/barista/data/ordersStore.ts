export type OrderStatus = 'pending' | 'delivered' | 'paid';

export interface OrderItem {
  name: string;
  quantity: number;
  notes?: string;
  price: number;
  delivered?: boolean;
}

export interface Order {
  id: string;
  orderNumber: number;
  customerName: string;
  tableOrType: string;
  createdAt: string;
  status: OrderStatus;
  items: OrderItem[];
  total: number;
}

const STORAGE_KEY = 'ritual_barista_orders_v1';

const INITIAL_ORDERS: Order[] = [
  {
    id: 'ord-101',
    orderNumber: 101,
    customerName: 'Santiago Vargas',
    tableOrType: 'Mesa 3 (Barra)',
    createdAt: 'Hace 3 min',
    status: 'pending',
    items: [
      {
        name: 'V60 (250 ml)',
        quantity: 1,
        notes: 'Ratio 1:16, servir en jarra de vidrio',
        price: 3.0,
      },
      {
        name: 'Croissant Bicolor 70%',
        quantity: 1,
        notes: 'Calentar 2 minutos',
        price: 2.75,
      },
    ],
    total: 5.75,
  },
  {
    id: 'ord-102',
    orderNumber: 102,
    customerName: 'Camila Restrepo',
    tableOrType: 'Para Llevar',
    createdAt: 'Hace 8 min',
    status: 'pending',
    items: [
      {
        name: 'Flat White',
        quantity: 2,
        notes: '1 con leche de avena, 1 regular',
        price: 3.0,
      },
    ],
    total: 6.0,
  },
  {
    id: 'ord-103',
    orderNumber: 103,
    customerName: 'Mateo Gómez',
    tableOrType: 'Mesa 4 (Terraza)',
    createdAt: 'Hace 14 min',
    status: 'delivered',
    items: [
      {
        name: 'Cold Brew Ritual (30 Horas)',
        quantity: 1,
        notes: 'Hielo extra',
        price: 2.5,
        delivered: true,
      },
      {
        name: 'Espresso Doble',
        quantity: 1,
        price: 2.25,
        delivered: true,
      },
    ],
    total: 4.75,
  },
  {
    id: 'ord-104',
    orderNumber: 104,
    customerName: 'Valentina Díaz',
    tableOrType: 'Mesa 1',
    createdAt: 'Hace 25 min',
    status: 'paid',
    items: [{ name: 'Chemex (250 ml)', quantity: 1, price: 3.0, delivered: true }],
    total: 3.0,
  },
];

export function loadOrders(): Order[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_ORDERS;
    const parsed = JSON.parse(raw) as Order[];
    if (!Array.isArray(parsed)) return INITIAL_ORDERS;
    return parsed;
  } catch {
    return INITIAL_ORDERS;
  }
}

export function saveOrders(orders: Order[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
  } catch {
    // Ignore storage quota errors
  }
}

export function appendOrder(newOrder: Omit<Order, 'id' | 'orderNumber' | 'createdAt' | 'status'>): Order {
  const current = loadOrders();
  const maxNumber = current.reduce((max, o) => Math.max(max, o.orderNumber), 100);
  const created: Order = {
    ...newOrder,
    id: `ord-${Date.now()}`,
    orderNumber: maxNumber + 1,
    createdAt: 'Ahora',
    status: 'pending',
  };
  saveOrders([created, ...current]);
  return created;
}

export function getOrderById(orderId: string): Order | undefined {
  return loadOrders().find((o) => o.id === orderId);
}

export function appendItemsToOrder(orderId: string, newItems: OrderItem[]): Order | null {
  if (newItems.length === 0) return null;
  const current = loadOrders();
  let updatedOrder: Order | null = null;

  const next = current.map((order) => {
    if (order.id !== orderId || order.status === 'paid') return order;
    const lockedExisting = order.items.map((item) => ({
      ...item,
      delivered: order.status === 'delivered' ? true : item.delivered,
    }));
    const pendingNew = newItems.map((item) => ({
      ...item,
      delivered: false,
    }));
    const combinedItems = [...lockedExisting, ...pendingNew];
    const combinedTotal = combinedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
    updatedOrder = {
      ...order,
      items: combinedItems,
      total: combinedTotal,
      status: 'pending',
    };
    return updatedOrder;
  });

  if (updatedOrder) {
    saveOrders(next);
  }
  return updatedOrder;
}
