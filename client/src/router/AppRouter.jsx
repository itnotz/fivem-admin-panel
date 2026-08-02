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
import Jobs from '../pages/Jobs.jsx'
import AddonAccounts from '../pages/AddonAccounts.jsx'
import Housing from '../pages/Housing.jsx'
import Billing from '../pages/Billing.jsx'
import Notifications from '../pages/Notifications.jsx'
import Logs from '../pages/Logs.jsx'
import ActivityLog from '../pages/ActivityLog.jsx'
import PlayerDossier from '../pages/PlayerDossier.jsx'
import StaffReport from '../pages/StaffReport.jsx'
import Sanctions from '../pages/Sanctions.jsx'
import SQLBrowser from '../pages/SQLBrowser.jsx'
import QueryRunner from '../pages/QueryRunner.jsx'
import ContentAudit from '../pages/ContentAudit.jsx'
import Settings from '../pages/Settings.jsx'
import PlayerOutfits from '../pages/PlayerOutfits.jsx'
import VehicleCatalog from '../pages/VehicleCatalog.jsx'
import GoldDealership from '../pages/GoldDealership.jsx'
import PlatinumDealership from '../pages/PlatinumDealership.jsx'
import PhoneCalls from '../pages/PhoneCalls.jsx'
import PhoneMessages from '../pages/PhoneMessages.jsx'
import PhoneDarkchat from '../pages/PhoneDarkchat.jsx'
import PhoneTwitter from '../pages/PhoneTwitter.jsx'
import PhoneInstagram from '../pages/PhoneInstagram.jsx'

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
  '/jobs': Jobs,
  '/jobs/addon-accounts': AddonAccounts,
  '/housing': Housing,
  '/billing': Billing,
  '/notifications': Notifications,
  '/logs': Logs,
  '/activity': ActivityLog,
  '/dossier': PlayerDossier,
  '/staff-report': StaffReport,
  '/sanctions': Sanctions,
  '/sql-browser': SQLBrowser,
  '/query-runner': QueryRunner,
  '/content-audit': ContentAudit,
  '/settings': Settings,
  '/players/outfits': PlayerOutfits,
  '/vehicle-catalog': VehicleCatalog,
  '/vehicle-catalog/gold-dealership': GoldDealership,
  '/vehicle-catalog/platinum-dealership': PlatinumDealership,
  '/phones/calls': PhoneCalls,
  '/phones/messages': PhoneMessages,
  '/phones/darkchat': PhoneDarkchat,
  '/phones/twitter': PhoneTwitter,
  '/phones/instagram': PhoneInstagram,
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

        {/* A dossier on one character; /dossier itself is the picker */}
        <Route
          path="/dossier/:identifier"
          element={<RequirePage page="dossier"><PlayerDossier /></RequirePage>}
        />

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  )
}
