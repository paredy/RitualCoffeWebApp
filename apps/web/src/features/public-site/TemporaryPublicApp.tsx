import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { PublicLayout } from '../../app/layouts/PublicLayout';
import { HomePage } from './pages/HomePage';
import { OurCoffeePage } from './pages/OurCoffeePage';
import { LabPage } from './pages/LabPage';
import { WorkshopsPage } from './pages/WorkshopsPage';
import { VisitUsPage } from './pages/VisitUsPage';
import { MenuPage } from '../menu/pages/MenuPage';

const temporaryRouter = createBrowserRouter([
  {
    path: '/',
    Component: PublicLayout,
    children: [
      { index: true, Component: HomePage },
      { path: 'nuestro-cafe', Component: OurCoffeePage },
      { path: 'laboratorio', Component: LabPage },
      { path: 'talleres', Component: WorkshopsPage },
      { path: 'menu', Component: MenuPage },
      { path: 'visitanos', Component: VisitUsPage },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
], { basename: import.meta.env.BASE_URL });

export function TemporaryPublicApp() {
  return <RouterProvider router={temporaryRouter} />;
}
