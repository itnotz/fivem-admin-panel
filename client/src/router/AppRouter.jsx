import { Routes, Route, Navigate } from 'react-router-dom'
import { AppShell } from '../components/shell/AppShell.jsx'
import RebuildPlaceholder from '../components/shell/RebuildPlaceholder.jsx'
import { RequireAuth, RequirePage, RedirectIfAuthed } from './guards.jsx'
import { DESTINATIONS, REDIRECTS } from '../lib/pageRegistry.js'

import Login from '../pages/Login.jsx'
import Dashboard from '../pages/Dashboard.jsx'
import Players from '../pages/Players.jsx'
import PlayerProfile from '../pages/PlayerProfile.jsx'
import Vehicles from '../pages/Vehicles.jsx'
import Flagged from '../pages/Flagged.jsx'
import Phones from '../pages/Phones.jsx'
import Inventory from '../pages/Inventory.jsx'
import Reports from '../pages/Reports.jsx'
import AccessControl from '../pages/AccessControl.jsx'

// Map of routes that have a real (built) React page; everything else → placeholder.
const BUILT_PAGES = {
  '/dashboard': Dashboard,
  '/players': Players,
  '/vehicles': Vehicles,
  '/flagged': Flagged,
  '/phones': Phones,
  '/inventory': Inventory,
  '/reports': Reports,
  '/access-control': AccessControl,
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<RedirectIfAuthed><Login /></RedirectIfAuthed>} />

      {/* Authenticated app shell */}
      <Route element={<RequireAuth><AppShell /></RequireAuth>}>
        {Object.entries(REDIRECTS).map(([from, to]) => (
          <Route key={from} path={from} element={<Navigate to={to} replace />} />
        ))}

        {DESTINATIONS.map((d) => {
          const Comp = BUILT_PAGES[d.path] || RebuildPlaceholder
          return (
            <Route
              key={d.key}
              path={d.path}
              element={<RequirePage page={d.page}><Comp /></RequirePage>}
            />
          )
        })}

        {/* Dynamic player profile (not a static destination) */}
        <Route
          path="/players/:identifier"
          element={<RequirePage page="players"><PlayerProfile /></RequirePage>}
        />

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  )
}
