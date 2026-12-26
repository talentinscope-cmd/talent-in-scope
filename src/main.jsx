import React, { lazy, Suspense } from 'react'
import ReactDOM from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import App from './App.jsx'
import PrivacyNotice, { NOTICE_PATHS } from './PrivacyNotice.jsx'
import './index.css'

// Presentation pages load pdf.js, so they are split out of the main bundle.
const DeckViewer = lazy(() => import('./DeckViewer.jsx'))
const DeckAdmin = lazy(() => import('./DeckAdmin.jsx'))

const path = window.location.pathname.replace(/\/+$/, '')
const deckMatch = path.match(/^\/sunum\/([A-Za-z0-9_-]{8,64})$/)

let page = <App />
if (deckMatch) page = <DeckViewer token={deckMatch[1]} />
else if (path === '/sunum-yonetim') page = <DeckAdmin />
else if (path === NOTICE_PATHS.tr) page = <PrivacyNotice initialLanguage="tr" />
else if (path === NOTICE_PATHS.en) page = <PrivacyNotice initialLanguage="en" />

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Suspense fallback={<div className="min-h-screen bg-slate-900" />}>
      {page}
    </Suspense>
    {!deckMatch && <Analytics />}
    <SpeedInsights />
  </React.StrictMode>,
)
