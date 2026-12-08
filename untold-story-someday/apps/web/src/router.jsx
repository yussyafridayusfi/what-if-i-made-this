import { createBrowserRouter } from 'react-router';
import { AppLayout } from './components/AppLayout.jsx';
import { PublicOnly, RequireAuth } from './components/AuthGates.jsx';
import { ComingSoonPage } from './pages/ComingSoonPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';

export const router = createBrowserRouter([
  {
    element: <PublicOnly />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
    ],
  },
  {
    path: '/',
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <DashboardPage /> },
          {
            path: 'calendar',
            element: (
              <ComingSoonPage
                title="Calendar Notes"
                phase={3}
                description="A month calendar of your notes: tap a day to see what you wrote and add a new entry for that date."
              />
            ),
          },
          {
            path: 'moods',
            element: (
              <ComingSoonPage
                title="Master Mood Category"
                phase={2}
                description="Rename, recolor, reorder and archive your moods. Your 12 starter moods are already saved."
              />
            ),
          },
          {
            path: 'journal',
            element: (
              <ComingSoonPage
                title="My Daily Journal"
                phase={2}
                description="Write entries with a mood, intensity and tags, then search and filter them by date."
              />
            ),
          },
          {
            path: 'letters',
            element: (
              <ComingSoonPage
                title="Letter to My Future"
                phase={4}
                description="Write a letter now and seal it until a date you choose."
              />
            ),
          },
          {
            path: 'settings',
            element: (
              <ComingSoonPage
                title="Settings"
                phase={5}
                description="Display name, time zone, theme, password and exporting your data."
              />
            ),
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
