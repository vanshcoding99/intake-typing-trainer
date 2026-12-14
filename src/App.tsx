import { lazy, Suspense } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'

const HomePage = lazy(() => import('./modes/home/HomePage'))
const PreviewPage = lazy(() => import('./modes/preview/PreviewPage'))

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
            <Route path="*" element={<HomePage />} />
          </Route>
        </Routes>
      </Suspense>
    </HashRouter>
  )
}
