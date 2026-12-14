import { lazy, Suspense } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'

const HomePage = lazy(() => import('./modes/home/HomePage'))
const PreviewPage = lazy(() => import('./modes/preview/PreviewPage'))
const ExamSetupPage = lazy(() => import('./modes/exam/ExamSetupPage'))
const ExamRunPage = lazy(() => import('./modes/exam/ExamRunPage'))
const ResultsPage = lazy(() => import('./modes/results/ResultsPage'))
const SettingsPage = lazy(() => import('./modes/settings/SettingsPage'))
const PracticePage = lazy(() => import('./modes/practice/PracticePage'))
const ProgressPage = lazy(() => import('./modes/progress/ProgressPage'))
const TrainersPage = lazy(() => import('./modes/trainers/TrainersPage'))
const CharacterTrainer = lazy(() => import('./modes/trainers/CharacterTrainer'))
const SpotTrainer = lazy(() => import('./modes/trainers/SpotTrainer'))
const FilingTrainer = lazy(() => import('./modes/trainers/FilingTrainer'))
const DrillsPage = lazy(() => import('./modes/trainers/DrillsPage'))
const MultitaskPage = lazy(() => import('./modes/multitask/MultitaskPage'))
const SheetSkillsPage = lazy(() => import('./modes/sheetskills/SheetSkillsPage'))
const LearnPage = lazy(() => import('./learn/LearnPage'))
const CustomSetsPage = lazy(() => import('./modes/custom/CustomSetsPage'))
const SandboxPage = lazy(() => import('./modes/sheetskills/SandboxPage'))

function Loading() {
  return (
    <div className="p-8 text-sm text-slate-500" role="status">
      Loading…
    </div>
  )
}

export function App() {
  return (
    <HashRouter>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="preview" element={<PreviewPage />} />
            <Route path="exam" element={<ExamSetupPage />} />
            <Route path="exam/run" element={<ExamRunPage />} />
            <Route path="results/:id" element={<ResultsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="practice" element={<PracticePage />} />
            <Route path="progress" element={<ProgressPage />} />
            <Route path="trainers" element={<TrainersPage />} />
            <Route path="trainers/characters" element={<CharacterTrainer />} />
            <Route path="trainers/spot" element={<SpotTrainer />} />
            <Route path="trainers/filing" element={<FilingTrainer />} />
            <Route path="trainers/drills" element={<DrillsPage />} />
            <Route path="multitask" element={<MultitaskPage />} />
            <Route path="sheet-skills" element={<SheetSkillsPage />} />
            <Route path="learn" element={<LearnPage />} />
            <Route path="learn/:id" element={<LearnPage />} />
            <Route path="custom" element={<CustomSetsPage />} />
            <Route path="sandbox" element={<SandboxPage />} />
            <Route path="*" element={<HomePage />} />
          </Route>
        </Routes>
      </Suspense>
    </HashRouter>
  )
}
