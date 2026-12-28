import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter basename="/unjazz">
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)

// Cache the app shell for offline use (production builds only)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller)
  let reloadingForUpdate = false

  // When an updated service worker takes over an already-running app, reload
  // once so the fresh HTML/JS shell is shown.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloadingForUpdate) return
    reloadingForUpdate = true
    window.location.reload()
  })

  window.addEventListener('load', () => {
    const baseUrl = import.meta.env.BASE_URL

    navigator.serviceWorker
      .register(`${baseUrl}sw.js`, {
        scope: baseUrl,
        updateViaCache: 'none',
      })
      .then((registration) => {
        const checkForUpdate = () => {
          registration.update().catch(() => {})
        }

        // Check for new deployments whenever the app is brought back to life
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') checkForUpdate()
        })
        window.addEventListener('focus', checkForUpdate)
        window.addEventListener('online', checkForUpdate)
        // Also check periodically while the app stays open
        setInterval(checkForUpdate, 30 * 60 * 1000)
      })
      .catch((error) => {
        console.warn('Service worker registration failed:', error)
      })
  })
}
