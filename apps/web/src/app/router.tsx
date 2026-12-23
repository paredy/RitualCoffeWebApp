import { createBrowserRouter, Navigate } from 'react-router';
import { PublicLayout } from './layouts/PublicLayout';
import { BaristaLayout } from './layouts/BaristaLayout';
import { RequireAuth } from '../features/auth/components/RequireAuth';
import { LoginPage } from '../features/auth/pages/LoginPage';

// Public pages
import { HomePage } from '../features/public-site/pages/HomePage';
import { OurCoffeePage } from '../features/public-site/pages/OurCoffeePage';
import { LabPage } from '../features/public-site/pages/LabPage';
import { WorkshopsPage } from '../features/public-site/pages/WorkshopsPage';
import { VisitUsPage } from '../features/public-site/pages/VisitUsPage';
import { NotFoundPage } from '../features/public-site/pages/NotFoundPage';
import { MenuPage } from '../features/menu/pages/MenuPage';

// Barista pages
import { BaristaOrdersPage } from '../features/barista/pages/BaristaOrdersPage';
import { BaristaPOSPage } from '../features/barista/pages/BaristaPOSPage';
import { BaristaMenuPage } from '../features/barista/pages/BaristaMenuPage';
import { BaristaTablesPage } from '../features/barista/pages/BaristaTablesPage';
import { AdminUsersPage } from '../features/admin/pages/AdminUsersPage';
import { CoffeeTypesPage } from '../features/coffee-types/pages/CoffeeTypesPage';
import { BaristaCategoriesPage } from '../features/categories/pages/BaristaCategoriesPage';
import { BaristaMenuGroupsPage } from '../features/menu-groups/pages/BaristaMenuGroupsPage';

export const router = createBrowserRouter([
  {
    path: '/',
    Component: PublicLayout,
    children: [
      {
        index: true,
        Component: HomePage,
      },
      {
        path: 'nuestro-cafe',
        Component: OurCoffeePage,
      },
      {
        path: 'laboratorio',
        Component: LabPage,
      },
      {
        path: 'talleres',
        Component: WorkshopsPage,
      },
      {
        path: 'menu',
        Component: MenuPage,
      },
      {
        path: 'visitanos',
        Component: VisitUsPage,
      },
      {
        path: 'login',
        Component: LoginPage,
      },
      {
        path: '*',
        Component: NotFoundPage,
      },
    ],
  },
  {
    path: '/barista',
    element: (
      <RequireAuth>
        <BaristaLayout />
      </RequireAuth>
    ),
    children: [
      {
        index: true,
        element: <Navigate to="/barista/orders" replace />,
      },
      {
        path: 'orders',
        Component: BaristaOrdersPage,
      },
      {
        path: 'pos',
        Component: BaristaPOSPage,
      },
      {
        path: 'menu',
        Component: BaristaMenuPage,
      },
      {
        path: 'categories',
        Component: BaristaCategoriesPage,
      },
      {
        path: 'menu-groups',
        Component: BaristaMenuGroupsPage,
      },
      {
        path: 'tables',
        Component: BaristaTablesPage,
      },
      {
        path: 'users',
        Component: AdminUsersPage,
      },
      {
        path: 'coffee-types',
        Component: CoffeeTypesPage,
      },
    ],
  },
], { basename: import.meta.env.BASE_URL });
