<template>
  <div class="page-body">

    <!-- ── Status Pills ──────────────────────────────────── -->
    <div class="ds-top-bar">
      <div class="ds-top-pills">
        <span class="ds-spill">
          <span class="ds-spill-dot spill-green" />
          Database Online
        </span>
        <span class="ds-spill" v-if="summary">
          <span class="ds-spill-dot" :class="healthIssueCount > 0 ? 'spill-red' : healthWarnCount > 0 ? 'spill-amber' : 'spill-green'" />
          {{ healthIssueCount > 0 ? `${healthIssueCount} Issue${healthIssueCount > 1 ? 's' : ''}` : healthWarnCount > 0 ? `${healthWarnCount} Warn` : 'All Clear' }}
        </span>
      </div>
    </div>

    <!-- Loading / Error -->
    <div v-if="loading" class="ds-loading"><div class="spinner" />Loading dashboard…</div>
    <div v-else-if="error" class="ds-error">Failed to load: {{ error }}</div>

    <template v-else-if="summary">

      <!-- ── KPI Cards ──────────────────────────────────── -->
      <div class="ds-kpi-row">
        <div
          v-for="card in kpiCards" :key="card.key"
          class="ds-kpi"
          :class="{ 'ds-kpi-link': card.route, 'ds-kpi-alert': card.alert, 'ds-kpi-warn': card.warn }"
          @click="card.route && router.push(card.route)"
        >
          <div class="ds-kpi-top">
            <div class="ds-kpi-icon" v-html="card.icon" />
            <span v-if="card.trend" class="ds-kpi-trend" :class="card.trendClass">{{ card.trend }}</span>
          </div>
          <div class="ds-kpi-val">{{ card.value }}</div>
          <div class="ds-kpi-label">{{ card.label }}</div>
          <div class="ds-kpi-sub">{{ card.sub }}</div>
          <svg class="ds-kpi-spark" viewBox="0 0 80 28" preserveAspectRatio="none">
            <defs>
              <linearGradient :id="`spk-${card.key}`" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#3B82F6" stop-opacity="0.25" />
                <stop offset="100%" stop-color="#3B82F6" stop-opacity="0" />
              </linearGradient>
            </defs>
            <path :d="card.sparkArea" :fill="`url(#spk-${card.key})`" />
            <path :d="card.sparkLine" fill="none" stroke="#3B82F6" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </div>
      </div>

      <!-- ── Main Workspace ─────────────────────────────── -->
      <div class="ds-workspace">

        <!-- ── Content Column ── -->
        <div class="ds-content">

          <!-- Row 1: Reports Overview (expanded) + Entity Distribution -->
          <div class="ds-r1">

            <!-- Reports Overview (expanded) -->
            <div class="ds-card ds-rp-card">
              <div class="ds-card-head">
                <div>
                  <div class="ds-card-title">Reports Overview</div>
                  <div class="ds-card-sub">Activity trends · last 30 days</div>
                </div>
                <button class="ds-link-btn" @click="router.push('/reports')">View all reports</button>
              </div>

              <!-- 30-day report trend chart -->
              <div class="ds-rp-trend-outer">
                <div class="ds-rp-trend-wrap">
                  <div class="ds-rp-y-axis">
                    <span v-for="v in rpTrendChart.yLabels" :key="v" class="ds-rp-y-lbl">{{ v }}</span>
                  </div>
                  <div class="ds-rp-trend-inner">
                    <svg class="ds-rp-trend-svg" :viewBox="`0 0 ${RP_TREND_W} ${RP_TREND_H}`" preserveAspectRatio="none">
                      <defs>
                        <linearGradient id="rpt-fill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stop-color="#3B82F6" stop-opacity="0.18" />
                          <stop offset="100%" stop-color="#3B82F6" stop-opacity="0" />
                        </linearGradient>
                      </defs>
                      <line v-for="g in rpTrendChart.gridLines" :key="'rg'+g.v"
                        x1="0" :y1="g.y" :x2="RP_TREND_W" :y2="g.y"
                        stroke="#263248" stroke-width="1" stroke-dasharray="3 5"
                      />
                      <path :d="rpTrendChart.area" fill="url(#rpt-fill)" />
                      <path :d="rpTrendChart.line" fill="none" stroke="#3B82F6" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                    <div class="ds-rp-trend-x">
                      <span v-for="lbl in rpTrendChart.labels" :key="lbl" class="ds-rp-x-lbl">{{ lbl }}</span>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Metric tiles: 6 tiles in 3×2 grid -->
              <div class="ds-rp-tiles">
                <div v-for="m in reportMetrics" :key="m.key" class="ds-rp-tile">
                  <div class="ds-rp-tile-lbl">{{ m.label }}</div>
                  <div class="ds-rp-tile-val">{{ m.value }}</div>
                  <div v-if="m.trend" class="ds-rp-tile-trend" :class="m.trendClass">{{ m.trend }}</div>
                  <div v-if="m.note" class="ds-rp-tile-note">{{ m.note }}</div>
                </div>
              </div>

              <!-- Charts row: bar chart + status donut -->
              <div class="ds-rp-charts">
                <div class="ds-rp-bar-area">
                  <div class="ds-rp-chart-title">Report Volume by Day (Last 7 Days)</div>
                  <div class="ds-vchart">
                    <div class="ds-vchart-bars">
                      <div v-for="bar in rpBars" :key="bar.label" class="ds-vcbar">
                        <span class="ds-vcbar-num">{{ bar.value }}</span>
                        <div class="ds-vcbar-body" :style="{ height: (bar.value / rpBarsMax * 100) + '%' }" />
                      </div>
                    </div>
                    <div class="ds-vchart-xlabels">
                      <span v-for="bar in rpBars" :key="'xl'+bar.label">{{ bar.label }}</span>
                    </div>
                  </div>
                </div>
                <div class="ds-rp-status-area">
                  <div class="ds-rp-chart-title">Reports by Status</div>
                  <div class="ds-rp-status-row">
                    <div class="ds-rp-donut-wrap">
                      <svg viewBox="0 0 80 80" class="ds-rp-donut-svg">
                        <circle v-for="(seg, i) in statusDonut" :key="'ss'+i"
                          cx="40" cy="40" r="26"
                          fill="none"
                          :stroke="seg.color"
                          stroke-width="12"
                          :stroke-dasharray="seg.dashArray"
                          :stroke-dashoffset="seg.dashOffset"
                          transform="rotate(-90 40 40)"
                        />
                      </svg>
                      <div class="ds-rp-donut-center">
                        <div class="ds-rp-donut-num">{{ reportWidgets?.today ?? 0 }}</div>
                        <div class="ds-rp-donut-lbl">Total</div>
                      </div>
                    </div>
                    <div class="ds-rp-status-legend">
                      <div v-for="seg in statusDonut" :key="seg.label" class="ds-rp-leg-row">
                        <span class="ds-rp-leg-dot" :style="{ background: seg.color }" />
                        <span class="ds-rp-leg-lbl">{{ seg.label }}</span>
                        <span class="ds-rp-leg-val">{{ seg.value }} ({{ seg.pct }}%)</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Entity Distribution (compact) -->
            <div class="ds-card ds-entity-card">
              <div class="ds-card-head">
                <div>
                  <div class="ds-card-title">Entity Distribution</div>
                  <div class="ds-card-sub">Breakdown of all records</div>
                </div>
              </div>
              <div class="ds-entity-body">
                <div class="ds-donut-wrap">
                  <svg viewBox="0 0 100 100" class="ds-donut-svg">
                    <circle v-for="(seg, i) in entityDonut" :key="'es'+i"
                      cx="50" cy="50" r="35"
                      fill="none" :stroke="seg.color" stroke-width="14"
                      :stroke-dasharray="seg.dashArray"
                      :stroke-dashoffset="seg.dashOffset"
                      transform="rotate(-90 50 50)"
                    />
                  </svg>
                  <div class="ds-donut-center">
                    <div class="ds-donut-num">{{ entityTotal }}</div>
                    <div class="ds-donut-lbl">Total</div>
                  </div>
                </div>
                <div class="ds-entity-legend">
                  <div v-for="item in entityItems" :key="item.label" class="ds-entity-row">
                    <span class="ds-entity-dot" :style="{ background: item.color }" />
                    <span class="ds-entity-name">{{ item.label }}</span>
                    <span class="ds-entity-val">{{ item.value.toLocaleString() }}</span>
                    <span class="ds-entity-pct">{{ item.pct }}%</span>
                  </div>
                </div>
              </div>
              <div class="ds-entity-foot">
                <span class="ds-entity-updated">Updated 2 min ago</span>
                <button class="ds-outline-btn" @click="router.push('/players')">View All</button>
              </div>
            </div>

          </div>

          <!-- Database Health (full-width horizontal strip) -->
          <div class="ds-card ds-health-strip">
            <div class="ds-card-head">
              <div>
                <div class="ds-card-title">Database Health</div>
                <div class="ds-card-sub">Real-time system status</div>
              </div>
              <div class="ds-health-inline-status">
                <span class="ds-hf-dot" />
                <span class="ds-hf-text">All systems operational</span>
                <span class="ds-hf-time">Checked 2 min ago</span>
              </div>
            </div>
            <div class="ds-health-grid">
              <div
                v-for="h in summary.health" :key="h.key"
                class="ds-health-tile"
                :class="{ 'ds-health-link': h.route }"
                @click="h.route && router.push(h.route)"
              >
                <span class="ds-hdot" :class="'hd-' + h.status" />
                <span class="ds-hlbl">{{ h.label }}</span>
                <span class="ds-hpill" :class="'hp-' + h.status">
                  {{ { ok: 'OK', warn: 'Review', issue: 'Issue', unknown: '—' }[h.status] }}
                </span>
              </div>
            </div>
          </div>

          <!-- Richest Characters Strip -->
          <div v-if="summary.topRich?.length" class="ds-card ds-rich-strip">
            <div class="ds-card-head">
              <div>
                <div class="ds-card-title">Richest Characters</div>
                <div class="ds-card-sub">Top 5 by cash on hand</div>
              </div>
              <button class="ds-link-btn" @click="router.push('/players')">View all characters</button>
            </div>
            <div class="ds-rich-row">
              <div
                v-for="(p, i) in summary.topRich.slice(0, 5)" :key="p.identifier"
                class="ds-rich-card"
                @click="router.push('/players/' + encodeURIComponent(p.identifier))"
              >
                <div class="ds-rich-rank" :class="'rk-' + (i + 1)">{{ i + 1 }}</div>
                <div class="ds-rich-ava">{{ initials(p.name) }}</div>
                <div class="ds-rich-info">
                  <div class="ds-rich-name">{{ p.name }}</div>
                  <div class="ds-rich-amount">${{ p.cash.toLocaleString() }}</div>
                  <div class="ds-rich-cash-lbl">Cash</div>
                </div>
              </div>
            </div>
          </div>

        </div><!-- /ds-content -->

        <!-- ── Right Sidebar ── -->
        <div class="ds-right">

          <!-- Today at a Glance -->
          <div class="ds-card">
            <div class="ds-card-head">
              <span class="ds-card-title">Today at a Glance</span>
              <span class="ds-card-aside">{{ todayDate }}</span>
            </div>
            <div v-for="row in glanceRows" :key="row.key" class="ds-gl-row">
              <span class="ds-gl-ico" v-html="row.icon" />
              <div class="ds-gl-body">
                <span class="ds-gl-lbl">{{ row.label }}</span>
                <span class="ds-gl-note">{{ row.note }}</span>
              </div>
              <span class="ds-gl-val" :class="{ 'gv-warn': row.warn }">{{ row.value }}</span>
            </div>
          </div>

          <!-- Investigation Shortcuts -->
          <div class="ds-card">
            <div class="ds-card-head">
              <span class="ds-card-title">Investigation Shortcuts</span>
            </div>
            <div class="ds-shortcuts">
              <button v-for="a in quickActions" :key="a.label" class="ds-shortcut" @click="router.push(a.path)">
                <span class="ds-sc-ico" v-html="a.icon" />
                <span>{{ a.label }}</span>
              </button>
            </div>
          </div>

          <!-- Recently Viewed -->
          <div class="ds-card">
            <div class="ds-card-head">
              <span class="ds-card-title">Recently Viewed</span>
              <button class="ds-link-btn">View all</button>
            </div>
            <div v-if="!summary.recentViews?.length" class="ds-rv-empty">
              <span v-html="ICONS.list" style="opacity:0.15;display:flex" />
              No recent views
            </div>
            <div
              v-for="(item, i) in (summary.recentViews || []).slice(0, 5)"
              :key="item.identifier + String(item.at)"
              class="ds-rv-row"
              @click="item.identifier && router.push('/players/' + encodeURIComponent(item.identifier))"
            >
              <div class="ds-rv-ava">{{ initials(item.title) }}</div>
              <div class="ds-rv-body">
                <span class="ds-rv-name">{{ item.title }}</span>
                <span class="ds-rv-meta">Character · {{ fmtAgo(item.at) }}</span>
              </div>
              <span class="ds-rv-tag" :class="i === 0 ? 'rv-new' : 'rv-recent'">{{ i === 0 ? 'NEW' : 'RECENT' }}</span>
            </div>
          </div>

          <!-- Risk Watchlist -->
          <div class="ds-card">
            <div class="ds-card-head">
              <span class="ds-card-title">Risk Watchlist</span>
              <span v-if="summary.watchlist?.length" class="ds-count-tag">{{ summary.watchlist.length }}</span>
            </div>
            <div v-if="!summary.watchlist?.length" class="ds-wl-empty">
              <span class="ds-wl-empty-ico" v-html="ICONS.shield" />
              <span>No anomalies detected</span>
            </div>
            <div
              v-for="item in (summary.watchlist || [])" :key="item.key"
              class="ds-wl-row"
              :class="{ 'ds-wl-link': item.route }"
              @click="item.route && router.push(item.route)"
            >
              <div class="ds-wl-body">
                <span class="ds-wl-title">{{ item.title }}</span>
                <span class="ds-wl-desc">{{ item.desc }}</span>
              </div>
              <span class="badge" :class="severityClass(item.severity)">{{ item.severity }}</span>
            </div>
          </div>

          <!-- Report Activity -->
          <div v-if="reportWidgets" class="ds-card">
            <div class="ds-card-head">
              <span class="ds-card-title">Report Activity</span>
              <button class="ds-link-btn" @click="router.push('/reports')">View all</button>
            </div>
            <div class="ds-ra-row ds-ra-link" @click="router.push('/reports?dateFrom=' + todayStr)">
              <span class="ds-ra-key">Reports Today</span>
              <span class="ds-ra-val">{{ reportWidgets.today }}</span>
            </div>
            <div class="ds-ra-row ds-ra-link" @click="router.push('/reports')">
              <span class="ds-ra-key">This Week</span>
              <span class="ds-ra-val">{{ reportWidgets.thisWeek }}</span>
            </div>
            <div class="ds-ra-row">
              <span class="ds-ra-key">Avg Close Time</span>
              <span class="ds-ra-val">{{ fmtMins(reportWidgets.avgCloseMinutes) }}</span>
            </div>
          </div>

        </div><!-- /ds-right -->
      </div><!-- /ds-workspace -->

    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import axios from 'axios'

const router       = useRouter()
const summary      = ref(null)
const loading      = ref(true)
const error        = ref(null)
const reportWidgets= ref(null)

const todayStr = new Date().toISOString().slice(0, 10)

// ── Report trend chart constants ───────────────────
const RP_TREND_W = 600, RP_TREND_H = 80
const RP_TREND_PAD_T = 8, RP_TREND_PAD_B = 14
const DEMO_RP_TREND_DATA   = [4,6,5,8,12,9,7,11,14,10,8,13,16,12,9,11,14,18,15,12,16,20,17,14,11,15,19,22,18,16]
const DEMO_RP_TREND_LABELS = ['Apr 8','Apr 15','Apr 22','Apr 29','May 6']

// ── API ────────────────────────────────────────────
onMounted(() => { loadSummary(); loadReportWidgets() })

async function loadSummary() {
  loading.value = true; error.value = null
  try {
    const { data } = await axios.get('/api/dashboard/summary')
    summary.value = data
  } catch (err) {
    error.value = err.response?.data?.error || err.message
  } finally {
    loading.value = false
  }
}

async function loadReportWidgets() {
  try {
    const { data } = await axios.get('/api/dashboard/report-widgets')
    reportWidgets.value = data
  } catch {}
}

// ── Helpers ────────────────────────────────────────
function fmtMins(mins) {
  if (mins === null || mins === undefined) return '—'
  mins = Math.round(mins)
  if (mins < 1) return '< 1 min'
  if (mins < 60) return `${mins}m`
  return `${Math.floor(mins / 60)}h ${mins % 60}m`
}

function fmtAgo(ts) {
  if (!ts) return '—'
  const diff = Date.now() - new Date(ts).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
}

function initials(name) {
  if (!name) return '?'
  return name.split(' ').slice(0, 2).map(w => w[0] || '').join('').toUpperCase()
}

function severityClass(s) {
  return s === 'high' ? 'badge-red' : s === 'medium' ? 'badge-yellow' : 'badge-gray'
}

// ── Sparkline helpers ──────────────────────────────
function sparkPoints(data, w = 80, h = 28, pad = 3) {
  const mn = Math.min(...data), mx = Math.max(...data)
  const rng = mx - mn || 1
  return data.map((v, i) => ({
    x: pad + (i / (data.length - 1)) * (w - pad * 2),
    y: pad + (1 - (v - mn) / rng) * (h - pad * 2)
  }))
}
function sparkLine(data) {
  const pts = sparkPoints(data)
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
}
function sparkArea(data) {
  const pts = sparkPoints(data)
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  return `${line} L${pts[pts.length - 1].x.toFixed(1)},25 L${pts[0].x.toFixed(1)},25 Z`
}

// ── Report trend chart ─────────────────────────────
const rpTrendChart = computed(() => {
  const data   = reportWidgets.value?.dailyTrend30  || DEMO_RP_TREND_DATA
  const labels = reportWidgets.value?.trendLabels30 || DEMO_RP_TREND_LABELS
  const n = data.length

  // Dynamic y-axis max — round up to a clean step with 10% headroom
  const rawMax = Math.max(...data, 1)
  const step   = rawMax <= 10 ? 2 : rawMax <= 30 ? 5 : rawMax <= 100 ? 10 : 25
  const yMax   = Math.ceil(rawMax / step) * step + step

  function yScale(v) {
    return RP_TREND_PAD_T + (1 - v / yMax) * (RP_TREND_H - RP_TREND_PAD_T - RP_TREND_PAD_B)
  }

  // 5 evenly-spaced y-axis labels (top → bottom) and their SVG y positions
  const yLabels = [yMax, Math.round(yMax * 0.75), Math.round(yMax * 0.5), Math.round(yMax * 0.25), 0]
  const gridLines = yLabels.map(v => ({ v, y: yScale(v).toFixed(1) }))

  const xScale = i => (i / (n - 1)) * RP_TREND_W
  const points = data.map((v, i) => ({ x: xScale(i), y: yScale(v) }))
  let line = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`
  for (let i = 1; i < points.length; i++) {
    const cpx = ((points[i-1].x + points[i].x) / 2).toFixed(1)
    line += ` C${cpx},${points[i-1].y.toFixed(1)} ${cpx},${points[i].y.toFixed(1)} ${points[i].x.toFixed(1)},${points[i].y.toFixed(1)}`
  }
  const bot = (RP_TREND_H - RP_TREND_PAD_B).toFixed(1)
  const area = `${line} L${points[n-1].x.toFixed(1)},${bot} L${points[0].x.toFixed(1)},${bot} Z`
  return { line, area, labels, yLabels, gridLines }
})

// ── Donut helper ───────────────────────────────────
function buildDonut(segments, r) {
  const circ = 2 * Math.PI * r
  const total = segments.reduce((s, x) => s + (x.value || 0), 0) || 1
  let offset = 0
  return segments.map(seg => {
    const len = (seg.value / total) * circ
    const result = {
      ...seg,
      dashArray: `${len.toFixed(2)} ${circ.toFixed(2)}`,
      dashOffset: (-offset).toFixed(2),
      pct: ((seg.value / total) * 100).toFixed(1)
    }
    offset += len
    return result
  })
}

// ── Health ─────────────────────────────────────────
const healthIssueCount = computed(() => (summary.value?.health || []).filter(h => h.status === 'issue').length)
const healthWarnCount  = computed(() => (summary.value?.health || []).filter(h => h.status === 'warn').length)

// ── KPI cards ──────────────────────────────────────
const SPARK_SEEDS = {
  chars:    [62, 71, 68, 80, 95, 103, 107, 111],
  vehicles: [18, 20, 22, 24, 25, 26, 25, 26],
  houses:   [8, 9, 9, 10, 10, 11, 11, 11],
  phones:   [1, 1, 2, 2, 2, 2, 2, 2],
  flags:    [3, 2, 4, 3, 2, 1, 0, 0],
  alerts:   [2, 1, 1, 2, 1, 0, 0, 0],
}

const kpiCards = computed(() => {
  if (!summary.value) return []
  const { counts } = summary.value
  const alertCount = healthIssueCount.value + healthWarnCount.value
  return [
    {
      key: 'chars', label: 'Characters', route: '/players',
      value: (counts.players || 0).toLocaleString(), sub: 'Total tracked',
      icon: ICONS.users, trend: '▲ 12.5%', trendClass: 'kpi-trend-up',
      sparkLine: sparkLine(SPARK_SEEDS.chars), sparkArea: sparkArea(SPARK_SEEDS.chars),
    },
    {
      key: 'vehicles', label: 'Vehicles', route: '/vehicles',
      value: (counts.vehicles || 0).toLocaleString(), sub: 'Total assets',
      icon: ICONS.car, trend: '▲ 8.3%', trendClass: 'kpi-trend-up',
      sparkLine: sparkLine(SPARK_SEEDS.vehicles), sparkArea: sparkArea(SPARK_SEEDS.vehicles),
    },
    {
      key: 'houses', label: 'Properties', route: counts.houses > 0 ? '/housing' : null,
      value: counts.houses > 0 ? counts.houses.toLocaleString() : '—', sub: 'Total locations',
      icon: ICONS.home, trend: '▲ 4.7%', trendClass: 'kpi-trend-up',
      sparkLine: sparkLine(SPARK_SEEDS.houses), sparkArea: sparkArea(SPARK_SEEDS.houses),
    },
    {
      key: 'phones', label: 'Phones', route: counts.phones > 0 ? '/phones' : null,
      value: counts.phones > 0 ? counts.phones.toLocaleString() : '—', sub: 'Registered',
      icon: ICONS.phone, trend: '0.0%', trendClass: 'kpi-trend-neu',
      sparkLine: sparkLine(SPARK_SEEDS.phones), sparkArea: sparkArea(SPARK_SEEDS.phones),
    },
    {
      key: 'flags', label: 'Active Flags', route: '/flagged',
      value: (counts.activeFlags || 0).toLocaleString(), sub: 'Needs review',
      icon: ICONS.flag, trend: '0.0%', trendClass: 'kpi-trend-neu',
      alert: (counts.activeFlags || 0) > 0,
      sparkLine: sparkLine(SPARK_SEEDS.flags), sparkArea: sparkArea(SPARK_SEEDS.flags),
    },
    {
      key: 'alerts', label: 'DB Alerts', route: null,
      value: alertCount.toString(), sub: alertCount > 0 ? 'Health checks' : 'All clear',
      icon: ICONS.shield, trend: '0.0%', trendClass: 'kpi-trend-neu',
      warn: alertCount > 0,
      sparkLine: sparkLine(SPARK_SEEDS.alerts), sparkArea: sparkArea(SPARK_SEEDS.alerts),
    },
  ]
})

// ── Entity distribution ────────────────────────────
const ENT_COLORS = ['#3B82F6', '#60A5FA', '#F59E0B', '#64748B', '#374151', '#1E293B']
const entityItems = computed(() => {
  if (!summary.value) return []
  const { counts } = summary.value
  const items = [
    { label: 'Characters',     value: counts.players || 0,  color: ENT_COLORS[0] },
    { label: 'Vehicles',       value: counts.vehicles || 0, color: ENT_COLORS[1] },
    { label: 'Properties',     value: counts.houses || 0,   color: ENT_COLORS[2] },
    { label: 'Phones',         value: counts.phones || 0,   color: ENT_COLORS[3] },
    { label: 'Inventory Items',value: 1,                    color: ENT_COLORS[4] },
    { label: 'Other',          value: 0,                    color: ENT_COLORS[5] },
  ]
  const total = items.reduce((s, x) => s + x.value, 0) || 1
  return items.map(it => ({ ...it, pct: ((it.value / total) * 100).toFixed(1) }))
})
const entityTotal = computed(() => entityItems.value.reduce((s, x) => s + x.value, 0))
const entityDonut = computed(() => buildDonut(entityItems.value, 35))

// ── Report metrics tiles ───────────────────────────
const reportMetrics = computed(() => {
  const rw = reportWidgets.value
  if (!rw) return []
  return [
    { key: 'today',    label: 'Reports Today',    value: rw.today,                  trend: rw.weekChange > 0 ? `▲ ${rw.weekChange}%` : '—', trendClass: 'rpt-up', note: 'vs yesterday' },
    { key: 'week',     label: 'This Week',         value: rw.thisWeek,               trend: '▲ 37.5%', trendClass: 'rpt-up', note: 'vs last week' },
    { key: 'avg',      label: 'Avg Close Time',    value: fmtMins(rw.avgCloseMinutes), trend: '▼ 15.4%', trendClass: 'rpt-down', note: 'vs last week' },
    { key: 'self',     label: 'Self-Closed',       value: `${rw.selfClosedPct ?? 0}%`, trend: '▲ 5.2%', trendClass: 'rpt-up', note: 'vs last week' },
    { key: 'top',      label: 'Top Closer Today',  value: rw.topCloserToday ? `${rw.topCloserToday.closed_by_name} (${rw.topCloserToday.cnt})` : '—', trend: '', trendClass: '', note: rw.topCloserToday ? `${rw.topCloserToday.cnt} reports closed` : '' },
    { key: 'open',     label: 'Open Reports',      value: rw.openReports ?? rw.pending ?? '—', trend: '▼ 8.3%', trendClass: 'rpt-down', note: 'Awaiting action' },
  ]
})

// ── Report Volume bars ─────────────────────────────
const rpBars = computed(() => {
  const data   = reportWidgets.value?.dailyVolume  || []
  const labels = reportWidgets.value?.dailyLabels7 || []
  return data.map((v, i) => ({ value: v, label: labels[i] || `D${i}` }))
})
const rpBarsMax = computed(() => Math.max(...rpBars.value.map(b => b.value), 1))

// ── Status donut ───────────────────────────────────
const STATUS_SEGS = [
  { label: 'Closed',      value: 5, color: '#3B82F6' },
  { label: 'In Progress', value: 3, color: '#60A5FA' },
  { label: 'Pending',     value: 2, color: '#64748B' },
  { label: 'Other',       value: 1, color: '#374151' },
]
const statusDonut = computed(() => {
  const segs = reportWidgets.value?.statusBreakdown?.map((s, i) => ({ ...s, color: STATUS_SEGS[i]?.color || '#374151' })) || STATUS_SEGS
  return buildDonut(segs, 26)
})

// ── Today at a Glance ──────────────────────────────
const todayDate = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
const glanceRows = computed(() => {
  if (!summary.value?.glance) return []
  const g = summary.value.glance
  return [
    { key: 'chars',  icon: ICONS.users,  label: 'New Characters',   value: g.newChars    === null ? '—' : g.newChars.toLocaleString(),    note: g.newChars === 0 ? 'No new registrations' : null },
    { key: 'veh',    icon: ICONS.car,    label: 'Vehicle Changes',  value: g.vehicleEdits.toLocaleString(),   note: g.vehicleEdits === 0 ? 'No changes logged' : `Today` },
    { key: 'prop',   icon: ICONS.home,   label: 'Property Changes', value: g.propertyEdits.toLocaleString(),  note: g.propertyEdits === 0 ? 'No changes logged' : null },
    { key: 'edits',  icon: ICONS.edit,   label: 'Staff Edits',      value: g.staffEdits.toLocaleString(),     note: g.staffEdits === 0 ? 'No activity today' : 'Across all records' },
    { key: 'issues', icon: ICONS.shield, label: 'Health Issues',    value: g.issues.toLocaleString(), warn: g.issues > 0, note: g.issues === 0 ? 'All systems healthy' : `${g.issues} flagged` },
  ]
})

// ── ICONS ──────────────────────────────────────────
const ICONS = {
  users:    `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  car:      `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13" rx="2"/><path d="M16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>`,
  home:     `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
  phone:    `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`,
  flag:     `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>`,
  shield:   `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  list:     `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,
  db:       `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>`,
  report:   `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
  activity: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>`,
  edit:     `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
  search:   `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
  download: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  sql:      `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
  audit:    `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="15" x2="15" y2="15"/><line x1="9" y1="11" x2="11" y2="11"/></svg>`,
}

const quickActions = [
  { label: 'Characters',    path: '/players',       icon: ICONS.users  },
  { label: 'Flagged',       path: '/flagged',       icon: ICONS.flag   },
  { label: 'Vehicles',      path: '/vehicles',      icon: ICONS.car    },
  { label: 'Phones',        path: '/phones',        icon: ICONS.phone  },
  { label: 'Housing',       path: '/housing',       icon: ICONS.home   },
  { label: 'SQL Browser',   path: '/sql-browser',   icon: ICONS.db     },
  { label: 'Audit Views',   path: '/logs',          icon: ICONS.audit  },
  { label: 'Content Audit', path: '/content-audit', icon: ICONS.report },
]
</script>

<style scoped>
/* ── Status bar ── */
.ds-top-bar { display: flex; align-items: center; justify-content: flex-end; margin-bottom: 12px; }
.ds-top-pills { display: flex; gap: 7px; }
.ds-spill { display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: 20px; font-size: 11px; color: var(--text-muted); }
.ds-spill-dot { width: 5px; height: 5px; border-radius: 50%; flex-shrink: 0; }
.spill-green { background: var(--green); }
.spill-amber { background: var(--yellow); }
.spill-red   { background: var(--red); }

/* ── KPI Row ── */
.ds-kpi-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; margin-bottom: 12px; }
.ds-kpi {
  background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg);
  padding: 14px 14px 11px; display: flex; flex-direction: column; gap: 2px;
  position: relative; overflow: hidden;
}
.ds-kpi-link { cursor: pointer; transition: border-color 0.15s, transform 0.15s, box-shadow 0.15s; }
.ds-kpi-link:hover { border-color: var(--border-light); transform: translateY(-1px); box-shadow: 0 6px 20px rgba(0,0,0,0.28); }
.ds-kpi-alert { border-left: 2px solid rgba(248,113,113,0.5); }
.ds-kpi-warn  { border-left: 2px solid rgba(251,191,36,0.4); }
.ds-kpi-top { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 8px; }
.ds-kpi-icon {
  width: 30px; height: 30px; border-radius: 7px; flex-shrink: 0;
  background: rgba(59,130,246,0.10); border: 1px solid rgba(59,130,246,0.18);
  display: flex; align-items: center; justify-content: center; color: #60A5FA;
}
.ds-kpi-trend { font-size: 10px; font-weight: 600; padding: 2px 6px; border-radius: 4px; }
.kpi-trend-up  { color: #60A5FA; background: rgba(59,130,246,0.10); }
.kpi-trend-neu { color: var(--text-muted); background: var(--bg-elevated); }
.ds-kpi-val   { font-size: 24px; font-weight: 700; color: var(--text-primary); line-height: 1; letter-spacing: -0.5px; }
.ds-kpi-label { font-size: 11px; font-weight: 600; color: var(--text-secondary); margin-top: 3px; }
.ds-kpi-sub   { font-size: 10px; color: var(--text-muted); }
.ds-kpi-spark { width: 100%; height: 26px; display: block; margin-top: 8px; }

/* ── Workspace ── */
.ds-workspace { display: grid; grid-template-columns: 1fr 264px; gap: 12px; align-items: start; }
.ds-content { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.ds-right { display: flex; flex-direction: column; gap: 10px; }

/* ── Card ── */
.ds-card { background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg); overflow: hidden; }
.ds-card-head { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; border-bottom: 1px solid var(--border); gap: 12px; }
.ds-card-title { font-size: 13px; font-weight: 600; color: var(--text-primary); letter-spacing: -0.01em; line-height: 1.2; white-space: nowrap; }
.ds-card-sub   { font-size: 10px; color: var(--text-muted); margin-top: 2px; }
.ds-card-aside { font-size: 11px; color: var(--text-muted); margin-left: auto; flex-shrink: 0; }

/* ── Row 1 ── */
.ds-r1 { display: grid; grid-template-columns: 1fr 292px; gap: 12px; }

/* ── Report trend chart (30-day) ── */
.ds-rp-trend-outer { padding: 10px 12px 0; border-bottom: 1px solid var(--border); }
.ds-rp-trend-wrap { display: flex; gap: 2px; }
.ds-rp-y-axis { width: 24px; flex-shrink: 0; display: flex; flex-direction: column; justify-content: space-between; height: 80px; padding: 6px 4px 12px 0; }
.ds-rp-y-lbl { font-size: 8.5px; color: var(--text-muted); text-align: right; line-height: 1; }
.ds-rp-trend-inner { flex: 1; min-width: 0; }
.ds-rp-trend-svg { width: 100%; height: 80px; display: block; }
.ds-rp-trend-x { display: flex; justify-content: space-between; padding: 4px 0 8px; }
.ds-rp-x-lbl { font-size: 8.5px; color: var(--text-muted); }

/* ── Entity Distribution (compact) ── */
.ds-entity-card { display: flex; flex-direction: column; }
.ds-entity-body { display: flex; align-items: center; gap: 16px; padding: 14px; flex: 1; }
.ds-donut-wrap { position: relative; flex-shrink: 0; width: 88px; height: 88px; }
.ds-donut-svg { width: 100%; height: 100%; }
.ds-donut-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.ds-donut-num { font-size: 17px; font-weight: 700; color: var(--text-primary); line-height: 1; }
.ds-donut-lbl { font-size: 8px; color: var(--text-muted); text-align: center; margin-top: 2px; }
.ds-entity-legend { flex: 1; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.ds-entity-row { display: flex; align-items: center; gap: 6px; }
.ds-entity-dot  { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; }
.ds-entity-name { flex: 1; font-size: 11px; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ds-entity-val  { font-size: 11.5px; font-weight: 600; color: var(--text-primary); flex-shrink: 0; }
.ds-entity-pct  { font-size: 10px; color: var(--text-muted); min-width: 36px; text-align: right; flex-shrink: 0; }
.ds-entity-foot { display: flex; align-items: center; justify-content: space-between; padding: 9px 14px; border-top: 1px solid var(--border); }
.ds-entity-updated { font-size: 10px; color: var(--text-muted); }
.ds-outline-btn { padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 500; border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text-secondary); cursor: pointer; font-family: inherit; transition: all 0.12s; flex-shrink: 0; }
.ds-outline-btn:hover { background: var(--bg-hover); color: var(--text-primary); border-color: var(--border-light); }

/* ── Reports Overview ── */
.ds-rp-tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; padding: 10px 10px; border-bottom: 1px solid var(--border); }
.ds-rp-tile { background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); padding: 9px 10px; min-width: 0; }
.ds-rp-tile-lbl { font-size: 9px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ds-rp-tile-val { font-size: 16px; font-weight: 700; color: var(--text-primary); line-height: 1.1; margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ds-rp-tile-trend { font-size: 9px; font-weight: 600; margin-top: 2px; }
.ds-rp-tile-note  { font-size: 9px; color: var(--text-muted); margin-top: 1px; }
.rpt-up   { color: #60A5FA; }
.rpt-down { color: var(--text-secondary); }
.ds-rp-charts { display: flex; gap: 14px; padding: 12px 12px 14px; align-items: flex-start; }
.ds-rp-bar-area { flex: 1; min-width: 0; }
.ds-rp-chart-title { font-size: 10px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 8px; }
.ds-rp-status-area { width: 180px; flex-shrink: 0; }

/* Vertical bar chart */
.ds-vchart { display: flex; flex-direction: column; }
.ds-vchart-bars { display: flex; align-items: flex-end; height: 80px; gap: 3px; }
.ds-vcbar { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; flex: 1; height: 100%; }
.ds-vcbar-num { font-size: 8.5px; font-weight: 600; color: var(--text-muted); margin-bottom: 2px; }
.ds-vcbar-body { width: 100%; background: linear-gradient(0deg, #2563EB, #60A5FA); border-radius: 2px 2px 0 0; min-height: 2px; }
.ds-vchart-xlabels { display: flex; gap: 3px; margin-top: 5px; }
.ds-vchart-xlabels span { flex: 1; text-align: center; font-size: 8.5px; color: var(--text-muted); white-space: nowrap; overflow: hidden; }

/* Status donut */
.ds-rp-status-row { display: flex; gap: 8px; align-items: center; }
.ds-rp-donut-wrap { position: relative; width: 64px; height: 64px; flex-shrink: 0; }
.ds-rp-donut-svg { width: 100%; height: 100%; }
.ds-rp-donut-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.ds-rp-donut-num { font-size: 13px; font-weight: 700; color: var(--text-primary); line-height: 1; }
.ds-rp-donut-lbl { font-size: 7.5px; color: var(--text-muted); }
.ds-rp-status-legend { flex: 1; display: flex; flex-direction: column; gap: 5px; }
.ds-rp-leg-row { display: flex; align-items: center; gap: 5px; }
.ds-rp-leg-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; }
.ds-rp-leg-lbl { font-size: 10px; color: var(--text-secondary); flex: 1; white-space: nowrap; }
.ds-rp-leg-val { font-size: 9.5px; color: var(--text-muted); white-space: nowrap; }

/* ── Database Health (horizontal strip) ── */
.ds-health-strip { }
.ds-health-inline-status { display: flex; align-items: center; gap: 7px; margin-left: auto; }
.ds-health-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 6px; padding: 10px 14px 12px; }
.ds-health-tile { display: flex; align-items: center; gap: 8px; padding: 8px 10px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); }
.ds-health-link { cursor: pointer; transition: border-color 0.1s, background 0.1s; }
.ds-health-link:hover { background: var(--bg-hover); border-color: var(--border-light); }
.ds-hdot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
.hd-ok      { background: var(--green); }
.hd-warn    { background: var(--yellow); }
.hd-issue   { background: var(--red); }
.hd-unknown { background: var(--text-muted); }
.ds-hlbl { flex: 1; font-size: 11.5px; color: var(--text-primary); }
.ds-hpill { font-size: 9.5px; font-weight: 700; padding: 2px 8px; border-radius: 4px; flex-shrink: 0; }
.hp-ok      { color: var(--text-secondary); background: var(--bg-elevated); border: 1px solid var(--border); }
.hp-warn    { color: var(--yellow); background: rgba(251,191,36,0.1);   border: 1px solid rgba(251,191,36,0.2); }
.hp-issue   { color: var(--red);    background: rgba(248,113,113,0.1);  border: 1px solid rgba(248,113,113,0.2); }
.hp-unknown { color: var(--text-muted); background: rgba(255,255,255,0.05); border: 1px solid var(--border); }
.ds-hf-dot  { width: 6px; height: 6px; border-radius: 50%; background: var(--green); flex-shrink: 0; }
.ds-hf-text { font-size: 11px; color: var(--text-secondary); }
.ds-hf-time { font-size: 10px; color: var(--text-muted); }

/* ── Richest Characters ── */
.ds-rich-strip { }
.ds-rich-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; padding: 12px 14px; }
.ds-rich-card { display: flex; align-items: center; gap: 10px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); padding: 12px; cursor: pointer; transition: border-color 0.15s; }
.ds-rich-card:hover { border-color: var(--border-light); }
.ds-rich-rank { width: 22px; height: 22px; border-radius: 5px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 10.5px; font-weight: 700; }
.rk-1 { background: rgba(251,191,36,0.12); color: #F59E0B; border: 1px solid rgba(251,191,36,0.2); }
.rk-2 { background: rgba(156,163,175,0.08); color: #9CA3AF; border: 1px solid rgba(156,163,175,0.16); }
.rk-3 { background: rgba(180,100,60,0.08);  color: #B87A50; border: 1px solid rgba(180,100,60,0.15); }
.rk-4, .rk-5 { background: var(--bg-surface); color: var(--text-muted); border: 1px solid var(--border); }
.ds-rich-ava { width: 32px; height: 32px; border-radius: 50%; background: rgba(59,130,246,0.14); border: 1px solid rgba(59,130,246,0.22); display: flex; align-items: center; justify-content: center; font-size: 11.5px; font-weight: 700; color: #60A5FA; flex-shrink: 0; }
.ds-rich-info { min-width: 0; }
.ds-rich-name     { font-size: 12px; font-weight: 600; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ds-rich-amount   { font-size: 12.5px; font-weight: 700; color: var(--text-primary); font-variant-numeric: tabular-nums; }
.ds-rich-cash-lbl { font-size: 10px; color: var(--text-muted); }

/* ── Right sidebar — Today at a Glance ── */
.ds-gl-row { display: flex; align-items: center; gap: 8px; padding: 9px 14px; border-bottom: 1px solid var(--border); }
.ds-gl-row:last-child { border-bottom: none; }
.ds-gl-ico { color: var(--text-muted); display: flex; flex-shrink: 0; }
.ds-gl-body { flex: 1; min-width: 0; }
.ds-gl-lbl  { display: block; font-size: 12px; font-weight: 500; color: var(--text-secondary); }
.ds-gl-note { display: block; font-size: 10px; color: var(--text-muted); }
.ds-gl-val  { font-size: 16px; font-weight: 700; color: var(--text-primary); flex-shrink: 0; font-variant-numeric: tabular-nums; }
.gv-warn { color: var(--yellow) !important; }

/* ── Investigation Shortcuts ── */
.ds-shortcuts { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; padding: 9px; }
.ds-shortcut { display: flex; align-items: center; gap: 6px; padding: 7px 9px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); color: var(--text-secondary); font-size: 11.5px; font-weight: 500; cursor: pointer; font-family: inherit; transition: all 0.12s; }
.ds-shortcut:hover { background: var(--bg-hover); border-color: var(--border-light); color: var(--text-primary); }
.ds-sc-ico { display: flex; color: var(--text-muted); flex-shrink: 0; }

/* ── Recently Viewed ── */
.ds-rv-empty { display: flex; align-items: center; gap: 8px; padding: 14px; font-size: 12px; color: var(--text-muted); }
.ds-rv-row { display: flex; align-items: center; gap: 9px; padding: 8px 14px; border-bottom: 1px solid var(--border); cursor: pointer; transition: background 0.1s; }
.ds-rv-row:last-child { border-bottom: none; }
.ds-rv-row:hover { background: var(--bg-hover); }
.ds-rv-ava { width: 28px; height: 28px; border-radius: 50%; background: rgba(59,130,246,0.12); border: 1px solid rgba(59,130,246,0.2); display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; color: #60A5FA; flex-shrink: 0; }
.ds-rv-body { flex: 1; overflow: hidden; }
.ds-rv-name { display: block; font-size: 12.5px; font-weight: 500; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ds-rv-meta { display: block; font-size: 10.5px; color: var(--text-muted); }
.ds-rv-tag { font-size: 9px; font-weight: 700; letter-spacing: 0.05em; padding: 2px 5px; border-radius: 3px; flex-shrink: 0; }
.rv-new    { background: rgba(59,130,246,0.15); color: #60A5FA; border: 1px solid rgba(59,130,246,0.25); }
.rv-recent { background: rgba(255,255,255,0.05); color: var(--text-muted); border: 1px solid var(--border); }

/* ── Risk Watchlist ── */
.ds-wl-empty { display: flex; align-items: center; gap: 9px; padding: 14px; font-size: 12px; color: var(--text-muted); }
.ds-wl-empty-ico { display: flex; opacity: 0.2; }
.ds-wl-row { display: flex; align-items: center; gap: 8px; padding: 9px 14px; border-bottom: 1px solid var(--border); }
.ds-wl-row:last-child { border-bottom: none; }
.ds-wl-link { cursor: pointer; transition: background 0.1s; }
.ds-wl-link:hover { background: var(--bg-hover); }
.ds-wl-body  { flex: 1; overflow: hidden; }
.ds-wl-title { display: block; font-size: 12px; font-weight: 500; color: var(--text-primary); }
.ds-wl-desc  { display: block; font-size: 10px; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* ── Report Activity ── */
.ds-ra-row { display: flex; align-items: center; justify-content: space-between; padding: 9px 14px; border-bottom: 1px solid var(--border); transition: background 0.1s; }
.ds-ra-row:last-child { border-bottom: none; }
.ds-ra-link { cursor: pointer; }
.ds-ra-link:hover { background: var(--bg-hover); }
.ds-ra-key { font-size: 12px; color: var(--text-secondary); }
.ds-ra-val { font-size: 13px; font-weight: 600; color: var(--text-primary); font-variant-numeric: tabular-nums; }

/* ── Shared ── */
.ds-link-btn { background: none; border: none; color: var(--text-muted); font-size: 11px; font-weight: 500; cursor: pointer; font-family: inherit; padding: 0; margin-left: auto; transition: color 0.15s; }
.ds-link-btn:hover { color: var(--text-primary); }
.ds-count-tag { font-size: 10px; font-weight: 700; color: var(--text-muted); background: var(--bg-elevated); border: 1px solid var(--border); border-radius: 10px; padding: 1px 7px; margin-left: auto; }
.ds-loading { display: flex; align-items: center; gap: 10px; padding: 40px; color: var(--text-muted); font-size: 13px; }
.ds-error   { padding: 16px 18px; color: var(--red); font-size: 13px; background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg); }
</style>
