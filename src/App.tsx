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
            <Route path="sandbox" element={<SandboxPage />} />
            <Route path="*" element={<HomePage />} />
          </Route>
        </Routes>
      </Suspense>
    </HashRouter>
  )
}
