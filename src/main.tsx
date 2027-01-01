import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createHashRouter } from 'react-router';
import { AppShell } from './components/AppShell';
import { requestPersistentStorage } from './db/db';
import { ActiveWorkoutPage } from './pages/ActiveWorkoutPage';
import { CompetitionPage } from './pages/CompetitionPage';
import { DataPage } from './pages/DataPage';
import { ExerciseFormPage } from './pages/ExerciseFormPage';
import { ExercisePickerPage } from './pages/ExercisePickerPage';
import { ExerciseHistoryPage } from './pages/ExerciseHistoryPage';
import { ExercisesPage } from './pages/ExercisesPage';
import { HistoryPage } from './pages/HistoryPage';
import { MorePage } from './pages/MorePage';
import { SettingsPage } from './pages/SettingsPage';
import { PlannedExercisePickerPage } from './pages/PlannedExercisePickerPage';
import { ProgramDayPage } from './pages/ProgramDayPage';
import { ProgramExercisePage } from './pages/ProgramExercisePage';
import { ProgramPage } from './pages/ProgramPage';
import { ProgramWeeksPage } from './pages/ProgramWeeksPage';
import { ProgramsPage } from './pages/ProgramsPage';
import { NotFoundPage } from './pages/SimplePages';
import { TrainPage } from './pages/TrainPage';
import { WeeksExercisePickerPage } from './pages/WeeksExercisePickerPage';
import { WorkoutDetailPage } from './pages/WorkoutDetailPage';
import { WorkoutEditPage } from './pages/WorkoutEditPage';
import './styles/global.css';

/**
 * Hash-routing (adresser som .../#/historik) gör att appen fungerar på
 * GitHub Pages och offline utan någon serverkonfiguration.
 */
const router = createHashRouter([
  {
    element: <AppShell />,
    children: [
      { path: '/', element: <TrainPage /> },
      { path: '/pass/:id', element: <ActiveWorkoutPage /> },
      { path: '/pass/:id/ovning', element: <ExercisePickerPage /> },
      { path: '/historik', element: <HistoryPage /> },
      { path: '/historik/:id', element: <WorkoutDetailPage /> },
      { path: '/historik/:id/redigera', element: <WorkoutEditPage /> },
      { path: '/program', element: <ProgramsPage /> },
      { path: '/program/:id', element: <ProgramPage /> },
      { path: '/program/:id/dag/:dayId', element: <ProgramDayPage /> },
      { path: '/program/:id/dag/:dayId/ovning', element: <PlannedExercisePickerPage /> },
      { path: '/program/:id/ovning/:exerciseId', element: <ProgramExercisePage /> },
      { path: '/program/:id/alla-veckor/:slot', element: <ProgramWeeksPage /> },
      { path: '/program/:id/alla-veckor/:slot/ovning', element: <WeeksExercisePickerPage /> },
      {
        // Laddas först när fliken öppnas – diagrambiblioteket är stort.
        path: '/analys',
        lazy: () => import('./pages/AnalysisPage').then((m) => ({ Component: m.AnalysisPage })),
      },
      { path: '/mer', element: <MorePage /> },
      { path: '/ovningar', element: <ExercisesPage /> },
      { path: '/ovningar/ny', element: <ExerciseFormPage /> },
      { path: '/ovningar/:id', element: <ExerciseHistoryPage /> },
      { path: '/ovningar/:id/redigera', element: <ExerciseFormPage /> },
      { path: '/installningar', element: <SettingsPage /> },
      { path: '/tavling', element: <CompetitionPage /> },
      { path: '/data', element: <DataPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

void requestPersistentStorage();

const root = document.getElementById('root');
if (!root) throw new Error('Hittar inte #root i index.html');

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
