<!-- Adapted from CF-Server-Monitor 2.8.7, src/frontend/views/ServerDetail.vue.
     Upstream revision 1e4931fbebb8dc82f113cd2da80b962fab646a3b, MIT. -->
<template>
  <div class="container">
    <header class="terminal-header">
      <div class="host-name">
        <span v-if="!loading" class="country-os-icons">
          <img v-if="server.region && server.region !== 'xx'"
            :src="workerAsset('flags/' + getFlagRegionCode(server.region) + '.svg')" :alt="server.region" class="flag-img">
          <span v-else class="flag-fallback">🏳️</span>
          <img v-if="getOSImage(server.os)" :key="server.os" :src="workerAsset(getOSImage(server.os))"
            :alt="getOSName(server.os)" class="os-icon-img" loading="lazy" @error="$event.target.hidden = true">
        </span>
        <h1 class="terminal-title">{{ server.name || initialServer.name }}</h1>
        <span v-if="!loading" class="status-badge" :class="{ online: isOnline, offline: !isOnline }">
          <span class="pulse-dot" :class="{ online: isOnline, offline: !isOnline }"></span>
          <span>{{ isOnline ? trans.online : trans.offline }}</span>
        </span>
      </div>
      <a class="admin-link-header" :href="adminHref" :aria-label="adminLabel" :title="adminLabel">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">
          <path d="m10 3-.6 2.1-1.6.9-2.1-.5-2 3.5 1.5 1.6v2.8L3.7 15l2 3.5 2.1-.5 1.6.9.6 2.1h4l.6-2.1 1.6-.9 2.1.5 2-3.5-1.5-1.6v-2.8L20.3 9l-2-3.5-2.1.5-1.6-.9L14 3z"/>
          <circle cx="12" cy="12" r="3.1"/>
        </svg>
      </a>
    </header>
    
    <div v-if="loading" class="loading-state">
      <div class="loading-spinner"></div>
      <div class="loading-text">{{ trans.loading }}</div>
    </div>

    <template v-else>
    
    <div class="nav-bar">
      <div class="time-selector" v-show="historyLoaded" id="time-selector">
        <button 
          v-for="option in timeOptions" 
          :key="option.hours"
          class="time-btn"
          :class="{ active: currentHours === option.hours, 'extra-time-btn': !option.common }"
          :aria-pressed="currentHours === option.hours"
          @click="setTimeRange(option.hours)"
        >{{ option.label }}</button>
        <select class="extra-time-select" :class="{ active: extraTimeValue !== '' }"
          :aria-label="farmText('更多时间范围')" :value="extraTimeValue"
          @change="setTimeRange(Number($event.target.value))">
          <option value="" disabled>{{ farmText('更多') }}</option>
          <option v-for="option in extraTimeOptions" :key="option.hours" :value="option.hours">{{ option.label }}</option>
        </select>
      </div>
      <router-link to="/" class="back-btn">{{ trans.back }}</router-link>
    </div>

    <div v-if="liveNotice" class="monitor-access">
      <span role="status">{{ farmText(liveNotice) }}</span>
      <button v-if="interrupted" type="button" @click="continueLiveConnection">{{ farmText('重新连接') }}</button>
    </div>
    <div class="host-card">
      <div class="sysinfo-grid" id="info-panel">
        <div class="sysinfo-item">
          <span class="sysinfo-label"><SysinfoIcon name="uptime" />{{ trans.uptime }}</span>
          <span class="sysinfo-value">{{ formatUptime(server.boot_time) }}</span>
        </div>
        <div class="sysinfo-item" v-if="isShown('show_expire') && server.expire_date">
          <span class="sysinfo-label"><SysinfoIcon name="expire" />{{ trans.expire }}</span>
          <span class="sysinfo-value" :class="{ 'expired': isExpired }">{{ expireDaysText }}</span>
        </div>
        <div class="sysinfo-item">
          <span class="sysinfo-label"><SysinfoIcon name="load" />{{ trans.loadAvg }}</span>
          <span class="sysinfo-value highlight">{{ server.load_avg || '—' }}</span>
        </div>
        <div class="sysinfo-item">
          <span class="sysinfo-label"><SysinfoIcon name="traffic" />{{ trans.totalTraffic }}</span>
          <span class="sysinfo-value sysinfo-small"><span class="measure">↓ {{ formatBytes(server.net_rx) }}</span> / <span class="measure">↑ {{ formatBytes(server.net_tx) }}</span></span>
        </div>
        <div class="sysinfo-item">
          <span class="sysinfo-label"><SysinfoIcon name="speed" />{{ trans.realtimeSpeed }}</span>
          <span class="sysinfo-value sysinfo-small"><span class="measure">↓ {{ formatBytes(server.net_in_speed, 1, '/s') }}</span> / <span class="measure">↑ {{ formatBytes(server.net_out_speed, 1, '/s') }}</span></span>
        </div>
        <div class="sysinfo-item" v-if="server.net_rx_monthly != null || server.net_tx_monthly != null">
          <span class="sysinfo-label"><SysinfoIcon name="monthly" />{{ farmText('本期流量') }}</span>
          <span class="sysinfo-value sysinfo-small"><span class="measure">↓ {{ formatBytes(server.net_rx_monthly) }}</span> / <span class="measure">↑ {{ formatBytes(server.net_tx_monthly) }}</span></span>
        </div>
        <div class="sysinfo-item" v-if="isShown('show_tf') && (server.net_rx_monthly != null || server.net_tx_monthly != null)">
          <span class="sysinfo-label"><SysinfoIcon name="quota" />{{ farmText('本期配额') }}</span>
          <span class="sysinfo-value sysinfo-small">
            {{ formatBytes(trafficUsageBytes) }}
            /
            {{ reading(server.traffic_limit) === 0 ? '∞' : formatBytes(server.traffic_limit, 1024 ** 3) }}
          </span>
        </div>
        <div class="sysinfo-item">
          <span class="sysinfo-label"><SysinfoIcon name="updated" />{{ trans.lastUpdate }}</span>
          <span class="sysinfo-value sysinfo-small">{{ lastUpdateText }}</span>
        </div>
      </div>
      <section class="hardware-details" aria-labelledby="hardware-heading">
        <h2 id="hardware-heading">{{ farmText('硬件与系统') }}</h2>
        <div class="sysinfo-grid">
          <div class="sysinfo-item sysinfo-wide">
            <span class="sysinfo-label"><SysinfoIcon name="os" />{{ trans.os }} / {{ trans.architecture }}</span>
            <span class="sysinfo-value sysinfo-small">{{ server.os || '—' }} / {{ server.arch || '—' }}</span>
          </div>
          <div class="sysinfo-item" v-if="server.kernel_version">
            <span class="sysinfo-label"><SysinfoIcon name="kernel" />{{ trans.kernelVersion || 'Kernel' }}</span>
            <span class="sysinfo-value sysinfo-small">{{ server.kernel_version }}</span>
          </div>
          <div class="sysinfo-item sysinfo-wide">
            <span class="sysinfo-label"><SysinfoIcon name="cpu" />{{ trans.cpuInfo }}</span>
            <span class="sysinfo-value sysinfo-small">{{ server.cpu_info || '—' }} x {{ server.cpu_cores || '—' }}</span>
          </div>
          <div class="sysinfo-item" v-if="hasGpuData">
            <span class="sysinfo-label"><SysinfoIcon name="gpu" />{{ trans.gpuInfo || 'GPU Info' }}</span>
            <span class="sysinfo-value sysinfo-small">{{ gpuInfoText }}</span>
          </div>
          <div class="sysinfo-item">
            <span class="sysinfo-label"><SysinfoIcon name="storage" />{{ trans.totalDiskRam }}</span>
            <span class="sysinfo-value">{{ formatBytes(server.disk_total, 1024 ** 2) }} / {{ formatBytes(server.ram_total, 1024 ** 2) }}</span>
          </div>
          <div class="sysinfo-item">
            <span class="sysinfo-label"><SysinfoIcon name="boot" />{{ trans.bootTime }}</span>
            <span class="sysinfo-value sysinfo-small">{{ formatTimestamp(server.boot_time) }}</span>
          </div>
        </div>
      </section>
    </div>

    <p v-if="historyMessage" class="history-note" role="status">{{ historyMessage }}</p>
    <div v-if="hasNetworkTab" class="detail-chart-tabs" role="tablist" :aria-label="farmText('图表分类')">
      <button
        type="button"
        role="tab"
        class="detail-tab-btn"
        :class="{ active: activeDetailTab === 'load' }"
        :aria-selected="activeDetailTab === 'load'"
        @click="setDetailTab('load')"
      >{{ farmText('系统负载') }}</button>
      <button
        type="button"
        role="tab"
        class="detail-tab-btn"
        :class="{ active: activeDetailTab === 'network' }"
        :aria-selected="activeDetailTab === 'network'"
        @click="setDetailTab('network')"
      >{{ farmText('延迟与丢包') }}</button>
    </div>
    <div class="charts-container" v-show="!hasNetworkTab || activeDetailTab === 'load'">
      <div class="chart-card" :class="{ 'full-width': isChartExpanded('cpu') }">
        <div class="chart-card-header">
          <span class="chart-title">
            <span class="chart-title-icon">▸</span>
            {{ trans.cpuUsage }}
          </span>
          <div class="chart-header-actions">
            <span class="chart-current-value">{{ cpuPercent }}</span>
            <ChartExpandButton :expanded="isChartExpanded('cpu')" @toggle="toggleChartExpanded('cpu')" />
          </div>
        </div>
        <div class="chart-body">
          <canvas ref="cpuChartRef"></canvas>
        </div>
      </div>

      <div class="chart-card" :class="{ 'full-width': isChartExpanded('ram') }">
        <div class="chart-card-header">
          <span class="chart-title">
            <span class="chart-title-icon">▸</span>
            {{ trans.memoryUsage }}
          </span>
          <div class="chart-header-actions">
            <div class="chart-current-value-container">
              <span class="chart-current-value">{{ ramPercent }}</span>
              <div class="chart-subtitle">{{ trans.swap }}: {{ reading(server.swap_used) ?? '—' }} / {{ reading(server.swap_total) ?? '—' }} MiB</div>
            </div>
            <ChartExpandButton :expanded="isChartExpanded('ram')" @toggle="toggleChartExpanded('ram')" />
          </div>
        </div>
        <div class="chart-body">
          <canvas ref="ramChartRef"></canvas>
        </div>
      </div>

      <div class="chart-card" :class="{ 'full-width': isChartExpanded('net') }">
        <div class="chart-card-header">
          <span class="chart-title">
            <span class="chart-title-icon">▸</span>
            {{ trans.networkTraffic }}
          </span>
          <div class="chart-header-actions">
            <div class="net-indicator">
              <span class="net-down">▼ {{ formatBytes(server.net_in_speed, 1, '/s') }}</span>
              <span class="net-up">▲ {{ formatBytes(server.net_out_speed, 1, '/s') }}</span>
            </div>
            <ChartExpandButton :expanded="isChartExpanded('net')" @toggle="toggleChartExpanded('net')" />
          </div>
        </div>
        <div class="chart-body">
          <canvas ref="netChartRef"></canvas>
        </div>
      </div>

      <div class="chart-card" :class="{ 'full-width': isChartExpanded('load') }">
        <div class="chart-card-header">
          <span class="chart-title">
            <span class="chart-title-icon">▸</span>
            {{ trans.loadAvgMonitor }}
          </span>
          <div class="chart-header-actions">
            <div class="load-avg-row">
              <span class="load-1m">{{ trans.load1m }} <b>{{ fixed(parseLoadAvg(server.load_avg)[0], 2) }}</b></span>
              <span class="load-5m">{{ trans.load5m }} <b>{{ fixed(parseLoadAvg(server.load_avg)[1], 2) }}</b></span>
              <span class="load-15m">{{ trans.load15m }} <b>{{ fixed(parseLoadAvg(server.load_avg)[2], 2) }}</b></span>
            </div>
            <ChartExpandButton :expanded="isChartExpanded('load')" @toggle="toggleChartExpanded('load')" />
          </div>
        </div>
        <div class="chart-body">
          <canvas ref="loadChartRef"></canvas>
        </div>
      </div>

      <div class="chart-card" :class="{ 'full-width': isChartExpanded('disk') }">
        <div class="chart-card-header">
          <span class="chart-title">
            <span class="chart-title-icon">▸</span>
            {{ trans.diskUsage }}
          </span>
          <div class="chart-header-actions">
            <div class="chart-current-value-container">
              <span class="chart-current-value">{{ diskPercent }}</span>
              <div class="chart-subtitle">{{ trans.used }} {{ formatBytes(server.disk_used, 1024 ** 2) }} / {{ formatBytes(server.disk_total, 1024 ** 2) }}</div>
            </div>
            <ChartExpandButton :expanded="isChartExpanded('disk')" @toggle="toggleChartExpanded('disk')" />
          </div>
        </div>
        <div class="chart-body">
          <canvas ref="diskChartRef"></canvas>
        </div>
      </div>

      <div class="chart-card" :class="{ 'full-width': isChartExpanded('diskIo') }" v-show="hasDiskIoData">
        <div class="chart-card-header disk-io-header">
          <span class="chart-title">
            <span class="chart-title-icon">▸</span>
            {{ trans.diskIo || 'Disk IO' }}
          </span>
          <div class="chart-header-actions">
            <div class="ping-indicator">
              <span class="net-down">R <b>{{ formatBytes(diskIo.read_bps, 1, '/s') }}</b></span>
              <span class="net-up">W <b>{{ formatBytes(diskIo.write_bps, 1, '/s') }}</b></span>
              <span class="conn-tcp">IOPS <b>{{ formatDiskIoNumber(diskIo.read_iops) }}/{{ formatDiskIoNumber(diskIo.write_iops) }}</b></span>
              <span class="conn-udp">await <b>{{ formatDiskIoNumber(diskIo.await_ms, 'ms') }}</b></span>
              <span>util <b>{{ formatDiskIoNumber(diskIo.util, '%') }}</b></span>
            </div>
            <ChartExpandButton :expanded="isChartExpanded('diskIo')" @toggle="toggleChartExpanded('diskIo')" />
          </div>
        </div>
        <div class="chart-body">
          <canvas ref="diskIoChartRef"></canvas>
        </div>
      </div>

      <div class="chart-card" :class="{ 'full-width': isChartExpanded('gpu') }" v-show="hasGpuData">
        <div class="chart-card-header">
          <span class="chart-title">
            <span class="chart-title-icon">▸</span>
            {{ trans.gpuUsage || 'GPU Usage' }}
          </span>
          <div class="chart-header-actions">
            <span class="chart-current-value">{{ gpuPercentText }}</span>
            <ChartExpandButton :expanded="isChartExpanded('gpu')" @toggle="toggleChartExpanded('gpu')" />
          </div>
        </div>
        <div class="chart-body">
          <canvas ref="gpuChartRef"></canvas>
        </div>
      </div>

      <div class="chart-card" :class="{ 'full-width': isChartExpanded('gpuMem') }" v-show="hasGpuMemData">
        <div class="chart-card-header">
          <span class="chart-title">
            <span class="chart-title-icon">▸</span>
            {{ trans.gpuMemory || 'GPU Memory' }}
          </span>
          <div class="chart-header-actions">
            <span class="chart-current-value">{{ gpuMemText }}</span>
            <ChartExpandButton :expanded="isChartExpanded('gpuMem')" @toggle="toggleChartExpanded('gpuMem')" />
          </div>
        </div>
        <div class="chart-body">
          <canvas ref="gpuMemChartRef"></canvas>
        </div>
      </div>

      <div class="chart-card" :class="{ 'full-width': isChartExpanded('gpuClock') }" v-show="hasGpuClockData">
        <div class="chart-card-header">
          <span class="chart-title">
            <span class="chart-title-icon">▸</span>
            {{ trans.gpuClock || 'GPU SM Clock' }}
          </span>
          <div class="chart-header-actions">
            <span class="chart-current-value">{{ gpuClockText }}</span>
            <ChartExpandButton :expanded="isChartExpanded('gpuClock')" @toggle="toggleChartExpanded('gpuClock')" />
          </div>
        </div>
        <div class="chart-body">
          <canvas ref="gpuClockChartRef"></canvas>
        </div>
      </div>

      <div class="chart-card" :class="{ 'full-width': isChartExpanded('gpuPower') }" v-show="hasGpuPowerData">
        <div class="chart-card-header">
          <span class="chart-title">
            <span class="chart-title-icon">▸</span>
            {{ trans.gpuPower || 'GPU Power' }}
          </span>
          <div class="chart-header-actions">
            <span class="chart-current-value">{{ gpuPowerText }}</span>
            <ChartExpandButton :expanded="isChartExpanded('gpuPower')" @toggle="toggleChartExpanded('gpuPower')" />
          </div>
        </div>
        <div class="chart-body">
          <canvas ref="gpuPowerChartRef"></canvas>
        </div>
      </div>

      <div class="chart-card" :class="{ 'full-width': isChartExpanded('proc') }">
        <div class="chart-card-header">
          <span class="chart-title">
            <span class="chart-title-icon">▸</span>
            {{ trans.processes }}
          </span>
          <div class="chart-header-actions">
            <span class="chart-current-value">{{ reading(server.processes) ?? '—' }}</span>
            <ChartExpandButton :expanded="isChartExpanded('proc')" @toggle="toggleChartExpanded('proc')" />
          </div>
        </div>
        <div class="chart-body">
          <canvas ref="procChartRef"></canvas>
        </div>
      </div>

      <div class="chart-card" :class="{ 'full-width': isChartExpanded('conn') }">
        <div class="chart-card-header">
          <span class="chart-title">
            <span class="chart-title-icon">▸</span>
            {{ trans.connections }}
          </span>
          <div class="chart-header-actions">
            <div class="net-indicator">
              <span class="conn-tcp">TCP <b>{{ reading(server.tcp_conn) ?? '—' }}</b></span>
              <span class="conn-udp">UDP <b>{{ reading(server.udp_conn) ?? '—' }}</b></span>
            </div>
            <ChartExpandButton :expanded="isChartExpanded('conn')" @toggle="toggleChartExpanded('conn')" />
          </div>
        </div>
        <div class="chart-body">
          <canvas ref="connChartRef"></canvas>
        </div>
      </div>
    </div>

    <div class="network-charts-view" v-show="hasNetworkTab && activeDetailTab === 'network'">
      <div class="probe-filter-panel">
        <div class="probe-toggle-list">
          <button
            v-for="item in probeFilterItems"
            :key="item.field"
            type="button"
            class="probe-toggle-btn"
            :class="{ inactive: !item.visible }"
            :aria-pressed="item.visible"
            :style="{ borderColor: item.visible ? item.color : undefined }"
            @click="toggleProbeField(item.field)"
          >
            <span class="probe-toggle-dot" :style="{ backgroundColor: item.color }" aria-hidden="true"></span>
            <span class="probe-toggle-name">{{ item.label }}</span>
            <span class="probe-toggle-latency">{{ item.pingValue !== null ? item.pingValue + ' ms' : trans.timeout }}</span>
            <span v-if="item.lossValue !== null" class="probe-toggle-loss">{{ item.lossValue }}%</span>
          </button>
        </div>
        <div class="probe-filter-actions">
          <button type="button" class="probe-action-btn" @click="toggleAllProbes">
            {{ hiddenProbeCount === 0 ? farmText('隐藏全部') : farmText('显示全部') }}
          </button>
        </div>
      </div>

      <div class="charts-container network-charts-grid">
        <div class="chart-card full-width" v-show="hasPingData">
          <div class="chart-card-header">
            <span class="chart-title">
              <span class="chart-title-icon">▸</span>
              {{ trans.latencyMonitor }}
            </span>
            <div class="chart-header-actions">
              <div class="ping-indicator">
                <span v-for="item in visiblePingStats" :key="item.field" :class="item.className">
                  {{ item.label }} <b>{{ item.value !== null ? item.value + 'ms' : 'Timeout' }}</b>
                </span>
              </div>
            </div>
          </div>
          <div class="chart-body">
            <canvas ref="pingChartRef" v-show="!allProbesHidden"></canvas>
            <div v-show="allProbesHidden" class="probe-empty-state">
              {{ farmText('当前已隐藏全部线路，点击上方线路可恢复显示') }}
            </div>
          </div>
        </div>

        <div class="chart-card full-width" v-show="hasLossData">
          <div class="chart-card-header">
            <span class="chart-title">
              <span class="chart-title-icon">▸</span>
              {{ trans.packetLoss || 'Packet Loss' }}
            </span>
            <div class="chart-header-actions">
              <div class="ping-indicator">
                <span v-for="item in visibleLossStats" :key="item.field" :class="item.className">
                  {{ item.label }} <b>{{ item.value }}%</b>
                </span>
              </div>
            </div>
          </div>
          <div class="chart-body">
            <canvas ref="lossChartRef" v-show="!allProbesHidden"></canvas>
            <div v-show="allProbesHidden" class="probe-empty-state">
              {{ farmText('当前已隐藏全部线路，点击上方线路可恢复显示') }}
            </div>
          </div>
        </div>
      </div>
    </div>
    </template>

    <Footer />

    <div id="loginRequiredModal" class="modal-overlay" :class="{ active: showLoginModal }">
      <div class="modal-dialog">
        <div class="modal-header">
          <div class="modal-title">{{ trans.login }}</div>
          <button class="modal-close" @click="showLoginModal = false">✕</button>
        </div>
        <div class="modal-body-content">
          <p class="modal-body-text">{{ trans.loginRequired }}</p>
        </div>
        <div class="modal-footer flex-justify-between">
          <button @click="goToLogin" class="btn btn-primary">{{ trans.login }}</button>
          <button @click="showLoginModal = false" class="btn">{{ trans.cancel }}</button>
        </div>
      </div>
    </div>

    <LiveConnectionTimeoutModal
      :show="showLiveTimeoutModal"
      :trans="trans"
      @close="closeLiveConnection"
      @continue="continueLiveConnection"
    />

    <Teleport to="body">
      <div
        ref="tooltipElRef"
        class="farm-chart-tooltip"
        :class="{ visible: chartTooltip.show, animated: chartTooltip.animated }"
        :style="{ transform: `translate3d(${chartTooltip.left}px, ${chartTooltip.top}px, 0)` }"
        aria-hidden="true"
      >
        <div class="farm-chart-tooltip-time">{{ chartTooltip.time }}</div>
        <div
          v-for="(row, idx) in chartTooltip.rows"
          :key="idx + '-' + row.label"
          class="farm-chart-tooltip-row"
        >
          <span class="farm-chart-tooltip-dot" :style="{ backgroundColor: row.color }"></span>
          <span class="farm-chart-tooltip-label">{{ row.label }}</span>
          <strong class="farm-chart-tooltip-value">{{ row.value }}</strong>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { Teleport, ref, computed, inject, onMounted, onUnmounted, watch, nextTick, h } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Footer from '@cfsm/components/Footer.vue'
import LiveConnectionTimeoutModal from '@cfsm/components/LiveConnectionTimeoutModal.vue'
import { formatBytes as formatKnownBytes, getFlagRegionCode, isServerOnline, normalizeLiveSocketTimeoutMinutes } from '@cfsm/utils/api.js'
import { getTrafficUsageBytes } from '@cfsm/composables/useServerCardData'
import { getOSImage, getOSName } from '@cfsm/utils/osIcon.js'
import Chart from 'chart.js/auto'
import { t, useTranslation } from '@cfsm/utils/i18n'
import { CHART, HISTORY } from '@cfsm/utils/constants'
import { formatDateTime, normalizeTimestamp as normalizeMetricTimestamp } from '@cfsm/utils/time.js'
import {onFarmThemeChange} from './detail-theme.js'
import { isDisabledProbeMetric } from '@cfsm/utils/server.js'
import { resolvePlaybackCursor } from '@cfsm/utils/playback.js'
import { apiBases, requestWorker, workerHistory, workerToken } from './monitor-runtime.js'

const route = useRoute()
const router = useRouter()
const emit = defineEmits(['reauth'])
const appConfig = inject('appConfig', null)
const initialServer = inject('initialServer')
const adminOrigin = apiBases[Number(route.query.apiIndex)] || apiBases[0]
const adminHref = (adminOrigin === location.origin ? '' : adminOrigin) + '/admin#/admin'
const adminLabel = window.farmText('管理后台')
const demoHistory = inject('demoHistory', null)
const isShown = key => ![false, 0, '0', 'false'].includes(initialServer.sysConfig?.[key] ?? appConfig?.[key])
const historyMessage = ref('')
let historyRequest = 0
let disposed = false
let chartTimer

let serverId = route.params.id
if (!serverId) {
  const urlParams = new URLSearchParams(window.location.search)
  serverId = urlParams.get('id')
}

if (!serverId) {
  router.push('/')
}

const apiIndex = apiBases.indexOf(adminOrigin)
const workerAsset = path => new URL('/' + path, adminOrigin).href

const server = ref({})
const REALTIME_HISTORY_HOURS = 0.167
const LATEST_REPORT_MAX_REPLAY_DELAY = 120000
const REPORT_CHART_UPDATE_INTERVAL_MS = 30000
const currentHours = ref(REALTIME_HISTORY_HOURS)
const lastUpdateText = ref('—')
const config = ref(null)
const showLoginModal = ref(false)
const showLiveTimeoutModal = ref(false)
const frontendWsTimeoutMinutes = ref(0)
const loading = ref(true)

const trans = useTranslation()

const SYSINFO_ICON_PATHS = {
  uptime: 'M6 2h12v2H6V2ZM4 4h2v2H4V4Zm14 0h2v2h-2V4ZM2 6h2v12H2V6Zm18 0h2v12h-2V6ZM4 18h2v2H4v-2Zm14 0h2v2h-2v-2ZM6 20h12v2H6v-2Zm5-14h2v7h-2V6Zm0 5h6v2h-6v-2Z',
  expire: 'M6 2h2v2H6V2Zm10 0h2v2h-2V2ZM2 4h20v2H2V4Zm0 2h2v14H2V6Zm18 0h2v14h-2V6ZM4 8h16v2H4V8ZM2 20h20v2H2v-2Zm4-8h4v2H6v-2Zm8 0h4v2h-4v-2Zm-8 4h4v2H6v-2Z',
  load: 'M10 4h4v14h-4V4Zm6 6h4v8h-4v-8ZM4 12h4v6H4v-6ZM2 18h20v2H2v-2Z',
  traffic: 'M6 2h12v2H6V2ZM4 4h2v2H4V4Zm14 0h2v2h-2V4ZM2 6h2v12H2V6Zm18 0h2v12h-2V6ZM4 18h2v2H4v-2Zm14 0h2v2h-2v-2ZM6 20h12v2H6v-2ZM8 4h2v16H8V4Zm6 0h2v16h-2V4ZM4 8h16v2H4V8Zm0 6h16v2H4v-2Z',
  speed: 'M12 2h4v2h-4V2Zm-2 2h4v2h-4V4ZM8 6h4v2H8V6ZM6 8h4v2H6V8Zm-2 2h14v2H4v-2Zm2 2h14v2H6v-2Zm8 2h4v2h-4v-2Zm-2 2h4v2h-4v-2Zm-2 2h4v2h-4v-2ZM8 20h4v2H8v-2Z',
  monthly: 'M6 2h2v18H6V2ZM4 4h2v2H4V4Zm4 0h2v2H8V4ZM2 6h2v2H2V6Zm8 0h2v2h-2V6Zm6-2h2v18h-2V4Zm-4 12h2v2h-2v-2Zm8 0h2v2h-2v-2Zm-6 2h2v2h-2v-2Zm4 0h2v2h-2v-2Z',
  quota: 'M2 4h20v2H2V4Zm0 2h2v2H2V6Zm18 0h2v2h-2V6ZM2 8h20v2H2V8Zm2 2h2v8H4v-8Zm14 0h2v8h-2v-8ZM4 18h16v2H4v-2Zm6-8h4v4h-4v-4Z',
  updated: 'M16 2h2v2h-2V2ZM4 4h16v2H4V4Zm0 2h2v6H4V6Zm12 0h2v2h-2V6Zm2 6h2v6h-2v-6ZM6 16h2v2H6v-2Zm-2 2h16v2H4v-2Zm2 2h2v2H6v-2Z',
  os: 'M2 4h20v2H2V4Zm0 2h2v8H2V6Zm18 0h2v8h-2V6ZM2 14h20v2H2v-2Zm8 2h4v2h-4v-2Zm-4 2h12v2H6v-2Z',
  kernel: 'M8 2h8v2H8V2ZM4 4h4v2H4V4Zm12 0h4v2h-4V4ZM2 6h2v2H2V6Zm18 0h2v2h-2V6ZM4 8h4v2H4V8Zm12 0h4v2h-4V8Zm-8 2h8v2H8v-2Zm-6 4h4v2H2v-2Zm16 0h4v2h-4v-2ZM6 16h12v2H6v-2Zm-4 2h4v2H2v-2Zm16 0h4v2h-4v-2ZM6 20h12v2H6v-2Z',
  cpu: 'M6 2h2v2H6V2Zm10 0h2v2h-2V2ZM4 4h16v2H4V4ZM2 6h2v2H2V6Zm18 0h2v2h-2V6ZM4 6h2v12H4V6Zm14 0h2v12h-2V6Zm-8 4h4v4h-4v-4Zm-8 6h2v2H2v-2Zm18 0h2v2h-2v-2ZM4 18h16v2H4v-2Zm2 2h2v2H6v-2Zm10 0h2v2h-2v-2Z',
  gpu: 'M2 6h20v2H2V6Zm0 2h2v8H2V8Zm18 0h2v8h-2V8ZM2 16h20v2H2v-2Zm4-6h4v4H6v-4Zm8 0h4v4h-4v-4Zm-8 8h6v2H6v-2Zm8 0h4v2h-4v-2Z',
  storage: 'M4 4h16v2H4V4ZM2 6h2v12H2V6Zm18 0h2v12h-2V6ZM4 12h16v2H4v-2Zm2 4h2v2H6v-2Zm4 0h2v2h-2v-2Zm6 0h2v2h-2v-2ZM2 18h20v2H2v-2Z',
  boot: 'M11 2h2v10h-2V2ZM6 4h2v2H6V4Zm10 0h2v2h-2V4ZM4 6h2v2H4V6Zm14 0h2v2h-2V6ZM2 8h2v8H2V8Zm18 0h2v8h-2V8ZM4 16h2v2H4v-2Zm14 0h2v2h-2v-2ZM6 18h2v2H6v-2Zm10 0h2v2h-2v-2ZM8 20h8v2H8v-2Z'
}

const SysinfoIcon = {
  props: { name: { type: String, required: true } },
  setup(props) {
    return () => h('svg', {
      class: 'sysinfo-icon',
      viewBox: '0 0 24 24',
      width: '16',
      height: '16',
      fill: 'currentColor',
      'aria-hidden': 'true'
    }, [h('path', { d: SYSINFO_ICON_PATHS[props.name] || '' })])
  }
}

const ChartExpandButton = {
  props: {
    expanded: { type: Boolean, default: false }
  },
  emits: ['toggle'],
  setup(props, { emit }) {
    const getLabel = () => props.expanded ? trans.value.collapseChart : trans.value.expandChart

    return () => h('button', {
      type: 'button',
      class: ['chart-expand-btn', { active: props.expanded }],
      title: getLabel(),
      'aria-label': getLabel(),
      'aria-pressed': props.expanded ? 'true' : 'false',
      onClick: () => emit('toggle')
    }, [
      h('svg', {
        viewBox: '0 0 24 24',
        width: '16',
        height: '16',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '2',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'aria-hidden': 'true'
      }, props.expanded
        ? [
            h('polyline', { points: '4 14 10 14 10 20' }),
            h('polyline', { points: '20 10 14 10 14 4' })
          ]
        : [
            h('polyline', { points: '15 3 21 3 21 9' }),
            h('polyline', { points: '9 21 3 21 3 15' }),
            h('line', { x1: '21', y1: '3', x2: '14', y2: '10' }),
            h('line', { x1: '3', y1: '21', x2: '10', y2: '14' })
          ])
    ])
  }
}

const PING_FIELD_DEFS = [
  { field: 'ping_ct', lossField: 'loss_ct', className: 'ping-ct', datasetIndex: 0, color: '#00d4aa' },
  { field: 'ping_cu', lossField: 'loss_cu', className: 'ping-cu', datasetIndex: 1, color: '#ffb870' },
  { field: 'ping_cm', lossField: 'loss_cm', className: 'ping-cm', datasetIndex: 2, color: '#4da6ff' },
  { field: 'ping_bd', lossField: 'loss_bd', className: 'ping-bd', datasetIndex: 3, color: '#b392f0' },
  { field: 'ping_node_1', lossField: 'loss_node_1', className: 'ping-node-1', datasetIndex: 4, color: '#ff7b72' },
  { field: 'ping_node_2', lossField: 'loss_node_2', className: 'ping-node-2', datasetIndex: 5, color: '#79c0ff' },
  { field: 'ping_node_3', lossField: 'loss_node_3', className: 'ping-node-3', datasetIndex: 6, color: '#7ee787' },
  { field: 'ping_node_4', lossField: 'loss_node_4', className: 'ping-node-4', datasetIndex: 7, color: '#ffa657' }
]
const pingLabel = (key) => String(appConfig?.[key.startsWith('node_') ? `${key}_name` : `custom_${key}_name`] || (key === 'bd' ? 'BGP' : trans.value[`custom${key.toUpperCase().charAt(0)}${key.slice(1)}`]) || key.toUpperCase())

const DISK_IO_FIELDS = ['read_bps', 'write_bps', 'read_iops', 'write_iops', 'await_ms', 'util']
const EMPTY_DISK_IO = Object.freeze(Object.fromEntries(DISK_IO_FIELDS.map(field => [field, null])))
const hasOwn = (source, key) => Object.prototype.hasOwnProperty.call(source, key)
const isPlainObject = (value) => value && typeof value === 'object' && !Array.isArray(value)
const parseDiskIoValue = (value) => {
  if (value === null || value === undefined || value === '') return null
  const number = Number.parseFloat(value)
  return Number.isFinite(number) ? number : null
}

const isValidDiskIoObject = (disk) => {
  if (!isPlainObject(disk)) return false
  return DISK_IO_FIELDS.some(field => hasOwn(disk, field) && parseDiskIoValue(disk[field]) !== null)
}

const hasValidDiskIoPayload = (source) => {
  if (!isPlainObject(source)) return false
  return isValidDiskIoObject(source.disk)
}

const isDiskIoField = (key) => key === 'disk'

const getDiskIoNumber = (source, field) => {
  if (!source || typeof source !== 'object' || !isValidDiskIoObject(source.disk)) return null
  const raw = hasOwn(source.disk, field) ? source.disk[field] : null
  return parseDiskIoValue(raw)
}

const normalizeDiskIo = (source) => Object.fromEntries(
  DISK_IO_FIELDS.map(field => [field, getDiskIoNumber(source, field)])
)

const diskIoAccessor = (field) => (row) => getDiskIoNumber(row, field)
const formatDiskIoNumber = (value, unit = '') => fixed(value, 1, unit)
const formatDiskIoAxisTick = (value) => {
  const number = Number.parseFloat(value)
  if (!Number.isFinite(number)) return '0'
  const abs = Math.abs(number)
  if (abs >= 10000) return `${(number / 1000).toFixed(0)}k`
  if (abs >= 1000) return `${(number / 1000).toFixed(1)}k`
  if (abs >= 100) return number.toFixed(0)
  return number.toFixed(1)
}

const timeOptions = [
    { hours: REALTIME_HISTORY_HOURS, label: '10m', common: true },
    { hours: 0.5, label: '30m' },
    { hours: 1, label: '1h', common: true },
    { hours: 6, label: '6h' },
    { hours: 12, label: '12h' },
    { hours: 24, label: '24h', common: true },
    { hours: 48, label: '2d' },
    { hours: 96, label: '4d' },
    { hours: 168, label: '7d' },
]
const extraTimeOptions = timeOptions.filter(option => !option.common)
const extraTimeValue = computed(() => extraTimeOptions.some(option => option.hours === currentHours.value) ? currentHours.value : '')

const isOnline = computed(() => server.value.is_online == null ? isServerOnline(server.value)
  : ![false, 0, 'false', '0'].includes(server.value.is_online))
const liveNotice = ref('')
const farmText = window.farmText

function reading(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : null
}
function fixed(value, digits, unit = '') {
  const n = reading(value)
  return n === null ? '—' : n.toFixed(digits) + unit
}
function formatBytes(value, scale = 1, suffix = '') {
  const n = reading(value)
  return n === null ? '—' : formatKnownBytes(n * scale).replace(' ', '\u00a0') + suffix
}
function percentage(used, total) {
  const n = reading(used), capacity = reading(total)
  return n === null || !capacity ? null : 100 * n / capacity
}
const cpuPercent = computed(() => fixed(server.value.cpu, 1, '%'))

const parseGpuInfo = (raw) => {
  if (!raw) return []
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch { return [] }
  }
  return []
}

const gpuInfoList = computed(() => parseGpuInfo(server.value.gpu_info))

const gpuInfoText = computed(() => {
  const list = gpuInfoList.value
  if (list.length === 0) return server.value.gpu_info || '—'
  return list.map(g => g.name || g.id || 'GPU').join(' / ')
})

const gpuPercentText = computed(() => {
  const list = gpuInfoList.value
  if (list.length === 0) return '—'
  const formatUtil = (info) => {
    if (info === null || info === undefined) return '—'
    const v = parseFloat(info)
    return Number.isNaN(v) ? '—' : `${v.toFixed(1)}%`
  }
  if (list.length === 1) return formatUtil(list[0].info)
  return list.map(g => formatUtil(g.info)).join(' / ')
})

const gpuDetailValue = (g, field) => {
  if (!g) return null
  const v = parseFloat(g[field])
  return Number.isNaN(v) ? null : v
}

// 旧版 Agent 不上报这些扩展字段，缺失时隐藏对应图表
const hasGpuMemData = computed(() => gpuInfoList.value.some(g => gpuDetailValue(g, 'mem_used') !== null))
const hasGpuClockData = computed(() => gpuInfoList.value.some(g => gpuDetailValue(g, 'sm_clock') !== null))
const hasGpuPowerData = computed(() => gpuInfoList.value.some(g => gpuDetailValue(g, 'power') !== null))

const gpuMemText = computed(() => {
  const list = gpuInfoList.value
  if (list.length === 0) return '—'
  return list.map(g => {
    const used = gpuDetailValue(g, 'mem_used')
    if (used === null) return '—'
    const total = gpuDetailValue(g, 'mem_total')
    return total !== null ? `${formatBytes(used * 1024 * 1024)} / ${formatBytes(total * 1024 * 1024)}` : formatBytes(used * 1024 * 1024)
  }).join(' / ')
})

const gpuClockText = computed(() => {
  const list = gpuInfoList.value
  if (list.length === 0) return '—'
  return list.map(g => {
    const v = gpuDetailValue(g, 'sm_clock')
    return v === null ? '—' : `${Math.round(v)} MHz`
  }).join(' / ')
})

const gpuPowerText = computed(() => {
  const list = gpuInfoList.value
  if (list.length === 0) return '—'
  return list.map(g => {
    const v = gpuDetailValue(g, 'power')
    return v === null ? '—' : `${v.toFixed(1)} W`
  }).join(' / ')
})

const ramPercent = computed(() => fixed(percentage(server.value.ram_used, server.value.ram_total), 2, '%'))
const diskPercent = computed(() => fixed(percentage(server.value.disk_used, server.value.disk_total), 2, '%'))
const diskIo = computed(() => hasValidDiskIoPayload(server.value) ? normalizeDiskIo(server.value) : EMPTY_DISK_IO)
const hasGpuData = computed(() => gpuInfoList.value.length > 0)

const daysRemaining = computed(() => {
  const today = new Date()
  const expiry = String(server.value.expire_date || '').slice(0, 10)
  return (Date.parse(expiry + 'T00:00:00Z') - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000
})
const isExpired = computed(() => daysRemaining.value < 0)
const expireDaysText = computed(() => Number.isFinite(daysRemaining.value)
  ? window.farmText(daysRemaining.value < 0 ? '已过期 {n} 天' : daysRemaining.value === 0 ? '今天到期' : '剩余 {n} 天', {n: Math.abs(daysRemaining.value)})
  : '—')

const cpuChartRef = ref(null)
const gpuChartRef = ref(null)
const gpuMemChartRef = ref(null)
const gpuClockChartRef = ref(null)
const gpuPowerChartRef = ref(null)
const ramChartRef = ref(null)
const diskChartRef = ref(null)
const diskIoChartRef = ref(null)
const netChartRef = ref(null)
const procChartRef = ref(null)
const connChartRef = ref(null)
const pingChartRef = ref(null)
const lossChartRef = ref(null)
const loadChartRef = ref(null)
const historyLoaded = ref(false)
const hasDiskIoData = ref(false)

const charts = {}
const chartsReady = ref(false)
const isNightTheme = ref(typeof document !== 'undefined' && document.body.classList.contains('night'))
const tooltipElRef = ref(null)
const chartTooltip = ref({ show: false, animated: false, left: 0, top: 0, time: '', rows: [] })
const pointerPositions = new WeakMap()
let pointerCleanups = []
let tooltipRevealRaf = 0
const expandedCharts = ref({})
const activeDetailTab = ref(route.query.tab === 'network' ? 'network' : 'load')
const hiddenProbeFields = ref({})
const lossHistoryFields = ref({})
const avgPingCt = ref(null)
const avgPingCu = ref(null)
const avgPingCm = ref(null)
const avgPingBd = ref(null)
const avgPingNode1 = ref(null)
const avgPingNode2 = ref(null)
const avgPingNode3 = ref(null)
const avgPingNode4 = ref(null)
const avgLossCt = ref(null)
const avgLossCu = ref(null)
const avgLossCm = ref(null)
const avgLossBd = ref(null)
const avgLossNode1 = ref(null)
const avgLossNode2 = ref(null)
const avgLossNode3 = ref(null)
const avgLossNode4 = ref(null)
let isInitializingCharts = false
let databaseUpgradeAlertShown = false
let lastReportChartUpdateTime = 0

const isChartExpanded = (key) => !!expandedCharts.value[key]

const resizeChartAfterLayout = (key) => {
  nextTick(() => {
    requestAnimationFrame(() => {
      const chart = charts[key]
      if (!chart) return
      if (typeof chart.resize === 'function') chart.resize()
      chart.update('none')
    })
  })
}

const toggleChartExpanded = (key) => {
  expandedCharts.value = {
    ...expandedCharts.value,
    [key]: !expandedCharts.value[key]
  }
  resizeChartAfterLayout(key)
}

const showDiskIoChart = () => {
  if (hasDiskIoData.value) return
  hasDiskIoData.value = true
  nextTick(() => {
    if (!charts.diskIo) return
    if (typeof charts.diskIo.resize === 'function') charts.diskIo.resize()
    charts.diskIo.update('none')
  })
}

const markDiskIoDataAvailable = (source) => {
  const hasReadableData = hasValidDiskIoPayload(source)
  if (hasReadableData) showDiskIoChart()
  return hasReadableData
}

const avgPingRefs = {
  ping_ct: avgPingCt,
  ping_cu: avgPingCu,
  ping_cm: avgPingCm,
  ping_bd: avgPingBd,
  ping_node_1: avgPingNode1,
  ping_node_2: avgPingNode2,
  ping_node_3: avgPingNode3,
  ping_node_4: avgPingNode4
}

const avgLossRefs = {
  loss_ct: avgLossCt,
  loss_cu: avgLossCu,
  loss_cm: avgLossCm,
  loss_bd: avgLossBd,
  loss_node_1: avgLossNode1,
  loss_node_2: avgLossNode2,
  loss_node_3: avgLossNode3,
  loss_node_4: avgLossNode4
}

// The built-in series colors are designed for a dark canvas. Keep their hues on the paper canvas.
const seriesColor = color => document.body.classList.contains('night') ? color :
  '#' + color.slice(1).match(/../g).map(channel => Math.round(parseInt(channel, 16) * 0.54).toString(16).padStart(2, '0')).join('')
const probeColor = color => {
  void isNightTheme.value
  return seriesColor(color)
}
const isLossValid = (value) => !isDisabledProbeMetric(value) && value !== null && value !== undefined && value !== '' && !Number.isNaN(parseFloat(value))
const formatLoss = (value) => isLossValid(value) ? `${Math.max(0, Math.min(100, parseFloat(value))).toFixed(0)}%` : ''
const formatPing = (value) => (value === null || value === undefined || value === '' || value === 'null') ? 'Timeout' : `${value}ms`

const isProbeVisible = (field) => !hiddenProbeFields.value[field]
const visiblePingFields = computed(() => PING_FIELD_DEFS.filter(item => {
  const value = server.value[item.field]
  return value !== undefined && !isDisabledProbeMetric(value)
}))
const hasPingData = computed(() => visiblePingFields.value.length > 0)
const visiblePingStats = computed(() => visiblePingFields.value.filter(item => isProbeVisible(item.field)).map(item => ({
  ...item,
  label: pingLabel(item.field.replace('ping_', '')),
  value: avgPingRefs[item.field].value
})))
const visibleLossFields = computed(() => PING_FIELD_DEFS.filter(item => (
  server.value[item.field] !== undefined &&
  !isDisabledProbeMetric(server.value[item.field]) &&
  (lossHistoryFields.value[item.lossField] || isLossValid(server.value[item.lossField]))
)))
const hasLossData = computed(() => visibleLossFields.value.length > 0)
const visibleLossStats = computed(() => visibleLossFields.value.filter(item => isProbeVisible(item.field)).map(item => ({
  ...item,
  field: item.lossField,
  label: pingLabel(item.field.replace('ping_', '')),
  value: avgLossRefs[item.lossField].value
})).filter(item => item.value !== null))
const hasNetworkTab = computed(() => hasPingData.value || hasLossData.value)
const probeFilterItems = computed(() => visiblePingFields.value.map(item => ({
  field: item.field,
  lossField: item.lossField,
  label: pingLabel(item.field.replace('ping_', '')),
  color: probeColor(item.color),
  pingValue: avgPingRefs[item.field].value,
  lossValue: avgLossRefs[item.lossField].value,
  visible: isProbeVisible(item.field)
})))
const hiddenProbeCount = computed(() => probeFilterItems.value.filter(item => !item.visible).length)
const allProbesHidden = computed(() => probeFilterItems.value.length > 0 && hiddenProbeCount.value === probeFilterItems.value.length)

watch(hasNetworkTab, (available) => {
  if (!available && activeDetailTab.value === 'network') {
    activeDetailTab.value = 'load'
  }
})

const setDetailTab = (tab) => {
  if (activeDetailTab.value === tab) return
  hideChartTooltip()
  activeDetailTab.value = tab
  nextTick(() => {
    requestAnimationFrame(() => {
      const keys = tab === 'network'
        ? ['ping', 'loss']
        : Object.keys(charts).filter(k => k !== 'ping' && k !== 'loss')
      for (const key of keys) {
        const chart = charts[key]
        if (!chart) continue
        if (typeof chart.resize === 'function') chart.resize()
        chart.update('none')
      }
    })
  })
}

const toggleProbeField = (field) => {
  hideChartTooltip()
  hiddenProbeFields.value = {
    ...hiddenProbeFields.value,
    [field]: !hiddenProbeFields.value[field]
  }
  syncProbeChartVisibility()
}

const toggleAllProbes = () => {
  hideChartTooltip()
  if (hiddenProbeCount.value === 0) {
    hiddenProbeFields.value = Object.fromEntries(visiblePingFields.value.map(item => [item.field, true]))
  } else {
    hiddenProbeFields.value = {}
  }
  syncProbeChartVisibility()
}

const trafficUsageBytes = computed(() => {
  const {net_rx_monthly:rx, net_tx_monthly:tx, traffic_calc_type:mode} = server.value
  if ((mode !== 'ul' && reading(rx) === null) || (mode !== 'dl' && reading(tx) === null)) return null
  return getTrafficUsageBytes(server.value)
})

const hideChartTooltip = () => {
  if (tooltipRevealRaf) {
    cancelAnimationFrame(tooltipRevealRaf)
    tooltipRevealRaf = 0
  }
  if (chartTooltip.value.show || chartTooltip.value.animated) {
    chartTooltip.value.show = false
    chartTooltip.value.animated = false
  }
}

const bindCanvasPointer = (canvas) => {
  const onPointerMove = (event) => {
    pointerPositions.set(canvas, { clientX: event.clientX, clientY: event.clientY })
  }
  const onTouch = (event) => {
    const touch = event.touches?.[0]
    if (touch) pointerPositions.set(canvas, { clientX: touch.clientX, clientY: touch.clientY })
  }
  const onLeave = () => {
    pointerPositions.delete(canvas)
    hideChartTooltip()
  }
  canvas.addEventListener('pointermove', onPointerMove, { passive: true })
  canvas.addEventListener('touchstart', onTouch, { passive: true })
  canvas.addEventListener('touchmove', onTouch, { passive: true })
  canvas.addEventListener('pointerleave', onLeave)
  canvas.addEventListener('mouseleave', onLeave)
  pointerCleanups.push(() => {
    canvas.removeEventListener('pointermove', onPointerMove)
    canvas.removeEventListener('touchstart', onTouch)
    canvas.removeEventListener('touchmove', onTouch)
    canvas.removeEventListener('pointerleave', onLeave)
    canvas.removeEventListener('mouseleave', onLeave)
  })
}

const safeDestroyCharts = () => {
  hideChartTooltip()
  for (const cleanup of pointerCleanups) cleanup()
  pointerCleanups = []
  try {
    for (const key of Object.keys(charts)) {
      if (charts[key]) { charts[key].destroy(); charts[key] = null }
    }
  } catch (e) { /* ignore */ }
}

const parseLoadAvg = value => {
  const parts = Array.isArray(value) ? value : String(value ?? '').trim().split(/[ ,]+/)
  return [0, 1, 2].map(index => reading(parts[index]))
}

const parseBootTimeToMs = (bootTime) => {
  if (!bootTime) return null
  
  if (typeof bootTime === 'string' && !/^\d+$/.test(bootTime)) {
    const date = new Date(bootTime)
    if (isNaN(date.getTime())) return null
    return date.getTime()
  } else {
    let timestamp = parseInt(bootTime)
    if (isNaN(timestamp)) return null
    if (timestamp < 1000000000000) {
      timestamp *= 1000
    }
    return timestamp
  }
}

const formatUptime = (bootTime) => {
  const bootTimeMs = parseBootTimeToMs(bootTime)
  if (!bootTimeMs) return '—'
  
  const diffMs = Date.now() - bootTimeMs
  
  if (diffMs < 0) return '—'
  
  const seconds = Math.floor(diffMs / 1000)
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  
  const hoursStr = String(hours).padStart(2, '0')
  const minutesStr = String(minutes).padStart(2, '0')
  
  if (days > 0) {
    return `${days}${days === 1 ? trans.value.day : trans.value.days}, ${hoursStr}:${minutesStr}`
  } else {
    return `${hoursStr}:${minutesStr}`
  }
}

const formatTimestamp = (bootTime) => {
  const bootTimeMs = parseBootTimeToMs(bootTime)
  if (!bootTimeMs) return '—'
  return formatDateTime(bootTimeMs)
}

const hexToRgba = (hex, alpha) => {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

const getChartTimestamp = (point) => {
  const ts = Number(point?.x ?? point)
  return Number.isFinite(ts) ? ts : 0
}

const createChartPoint = (timestamp, y) => ({
  x: String(timestamp),
  y
})

const formatChartAxisTime = (value) => {
  const ts = Number(value)
  if (!Number.isFinite(ts)) return String(value || '')
  const date = new Date(ts)
  const pad = (num) => String(num).padStart(2, '0')
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  if (currentHours.value <= 1) return `${time}:${pad(date.getSeconds())}`
  if (currentHours.value <= 3) return time
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${time}`
}

const syncChartLabels = (chart) => {
  if (!chart) return
  const seen = new Set()
  const labels = []
  for (const dataset of chart.data.datasets || []) {
    for (const point of dataset.data || []) {
      const ts = getChartTimestamp(point)
      if (!ts) continue
      const label = String(ts)
      if (!seen.has(label)) {
        seen.add(label)
        labels.push(label)
      }
    }
  }
  labels.sort((a, b) => Number(a) - Number(b))
  chart.data.labels = labels
}

const ds = (label, color, opts = {}) => {
  const resolved = seriesColor(color)
  return {
    label, data: [], farmColor: color, borderColor: resolved,
    backgroundColor: opts.fill ? hexToRgba(resolved, 0.05) : 'transparent',
    pointBackgroundColor: resolved,
    pointBorderColor: resolved,
    pointHoverBackgroundColor: resolved,
    pointHoverBorderColor: resolved,
    fill: !!opts.fill, tension: opts.tension ?? 0.4, borderWidth: 1.5,
    pointRadius: 0, hoverRadius: 4.5, spanGaps: false, ...opts
  }
}

const GPU_COLORS = ['#ff7b72', '#79c0ff', '#d2a8ff', '#7ee787', '#ffa657', '#ff7b72', '#56d4dd', '#e3b341']

const GPU_DETAIL_CHART_KEYS = ['gpu', 'gpuMem', 'gpuClock', 'gpuPower']

const GPU_CHART_FIELD = {
  gpu: 'info',
  gpuMem: 'mem_used',
  gpuClock: 'sm_clock',
  gpuPower: 'power'
}

const gpuFieldAccessor = (gpuId, chartKey) => (d) => {
  const list = parseGpuInfo(d.gpu_info)
  const found = list.find(g => String(g.id) === String(gpuId))
  if (!found) return null
  return gpuDetailValue(found, GPU_CHART_FIELD[chartKey])
}

const CHART_DEFS = [
  { key: 'cpu', ref: () => cpuChartRef.value, datasets: [ds('CPU', '#00d4aa', { fill: true })], unit: '%' },
  { key: 'gpu', ref: () => gpuChartRef.value, datasets: [], unit: '%', legend: true },
  { key: 'gpuMem', ref: () => gpuMemChartRef.value, datasets: [], legend: true, tickFormat: (v) => formatBytes(v * 1024 * 1024) },
  { key: 'gpuClock', ref: () => gpuClockChartRef.value, datasets: [], unit: ' MHz', legend: true },
  { key: 'gpuPower', ref: () => gpuPowerChartRef.value, datasets: [], unit: ' W', legend: true },
  { key: 'ram', ref: () => ramChartRef.value, datasets: [ds('Memory', '#b392f0', { fill: true }), ds('Swap', '#ffb870', { fill: true })], unit: '%', legend: true },
  { key: 'disk', ref: () => diskChartRef.value, datasets: [ds('Disk', '#39d2c0', { fill: true })], unit: '%' },
  {
    key: 'diskIo',
    ref: () => diskIoChartRef.value,
    datasets: [
      ds('Read', '#00d4aa', { fill: true, yAxisID: 'y', formatValue: (v) => formatBytes(v) + '/s' }),
      ds('Write', '#ffb870', { fill: true, yAxisID: 'y', formatValue: (v) => formatBytes(v) + '/s' }),
      ds('Read IOPS', '#4da6ff', { yAxisID: 'y1', borderDash: [5, 4], formatValue: (v) => `${formatDiskIoNumber(v)} ops/s` }),
      ds('Write IOPS', '#b392f0', { yAxisID: 'y1', borderDash: [5, 4], formatValue: (v) => `${formatDiskIoNumber(v)} ops/s` }),
      ds('await', '#f778ba', { yAxisID: 'y1', borderDash: [2, 4], formatValue: (v) => `${formatDiskIoNumber(v)} ms` }),
      ds('util', '#ff7b72', { yAxisID: 'y1', borderDash: [8, 4], formatValue: (v) => `${formatDiskIoNumber(v)}%` })
    ],
    legend: true,
    tickFormat: (v) => formatBytes(v),
    extraScales: (chartTheme) => ({
      y1: {
        beginAtZero: true,
        position: 'right',
        grid: { color: chartTheme.grid, drawBorder: false, drawOnChartArea: false, tickLength: 0 },
        ticks: {
          color: chartTheme.axis,
          font: { size: 11 },
          padding: 8,
          callback: formatDiskIoAxisTick
        }
      }
    })
  },
  { key: 'proc', ref: () => procChartRef.value, datasets: [ds('Processes', '#f778ba', { fill: true })] },
  { key: 'net', ref: () => netChartRef.value, datasets: [ds('Download', '#00d4aa', { fill: true }), ds('Upload', '#4da6ff', { fill: true })], legend: true, formatValue: (v) => formatBytes(v) + '/s', tickFormat: (v) => formatBytes(v) },
  { key: 'conn', ref: () => connChartRef.value, datasets: [ds('TCP', '#b392f0'), ds('UDP', '#f778ba')], legend: true },
  { key: 'ping', ref: () => pingChartRef.value, datasets: PING_FIELD_DEFS.map(item => ds(pingLabel(item.field.replace('ping_', '')), item.color, { tension: 0.3 })), unit: ' ms', legend: false },
  { key: 'loss', ref: () => lossChartRef.value, datasets: PING_FIELD_DEFS.map(item => ds(pingLabel(item.field.replace('ping_', '')), item.color, { tension: 0.3 })), unit: '%', legend: false },
  { key: 'load', ref: () => loadChartRef.value, datasets: [ds(trans.value.load1m || '1 Min', '#00d4aa', { tension: 0.3 }), ds(trans.value.load5m || '5 Min', '#ffb870', { tension: 0.3 }), ds(trans.value.load15m || '15 Min', '#4da6ff', { tension: 0.3 })], legend: true }
]

const syncProbeChartVisibility = () => {
  for (const chartKey of ['ping', 'loss']) {
    const chart = charts[chartKey]
    if (!chart) continue

    for (const item of PING_FIELD_DEFS) {
      const dataset = chart.data.datasets[item.datasetIndex]
      if (!dataset) continue
      const value = server.value[item.field]
      const disabled = isDisabledProbeMetric(value)
      // 与 WSS 保持一致：字段不存在(undefined)或为 false 时不显示；
      // null 表示超时，仍需保留在图表中，不能当作“无数据”隐藏。
      const noReport = value === undefined
      dataset.disabledProbe = disabled
      dataset.noDataProbe = noReport
      const hidden = disabled || noReport || !!hiddenProbeFields.value[item.field]
      dataset.hidden = hidden
      if (typeof chart.setDatasetVisibility === 'function') {
        chart.setDatasetVisibility(item.datasetIndex, !hidden)
      }
    }
    chart.update('none')
  }
}

let lastGpuSignature = ''

const rebuildGpuChartDatasets = () => {
  const list = gpuInfoList.value
  const signature = list.map(g => String(g.id ?? '')).join(',')
  if (signature === lastGpuSignature) return
  lastGpuSignature = signature

  for (const chartKey of GPU_DETAIL_CHART_KEYS) {
    const chart = charts[chartKey]
    if (!chart) continue
    let newDatasets = list.map((g, i) => {
      const opts = chartKey === 'gpuMem'
        ? { fill: true, formatValue: (v) => formatBytes(v * 1024 * 1024) }
        : { fill: true }
      const dataset = ds(g.name || `GPU ${i}`, GPU_COLORS[i % GPU_COLORS.length], opts)
      dataset.gpuId = String(g.id ?? i)
      return dataset
    })
    if (newDatasets.length === 0) {
      newDatasets.push(ds('GPU', '#ff7b72', { fill: true }))
    }
    chart.data.datasets = newDatasets
    chart.update('none')
  }
}

const getCssVar = (name, fallback) => {
  if (typeof window === 'undefined') return fallback
  const value = window.getComputedStyle(document.body).getPropertyValue(name).trim()
  return value || fallback
}

const isLightBodyTheme = () => typeof document !== 'undefined' && document.body.classList.contains('light')

const getChartThemeColors = () => ({
  axis: getCssVar('--text-muted', isLightBodyTheme() ? 'rgba(10, 14, 20, 0.8)' : 'rgba(211, 218, 227, 0.8)'),
  grid: getCssVar('--border-color', 'rgba(30, 42, 58, 0.5)'),
  tooltipBg: getCssVar('--bg-primary', 'rgba(10, 14, 20, 0.95)'),
  tooltipTitle: getCssVar('--accent-green', '#00d4aa'),
  tooltipBody: getCssVar('--text-primary', '#d3dae3'),
  tooltipBorder: getCssVar('--border-color', '#1e2a3a')
})

const crosshairPlugin = {
  id: 'farmCrosshair',
  afterDatasetsDraw(chart) {
    const tooltip = chart.tooltip
    if (!tooltip || tooltip.opacity === 0 || tooltip.caretX == null) return
    const { ctx, chartArea } = chart
    if (!chartArea) return
    const x = Math.round(tooltip.caretX) + 0.5
    if (x < chartArea.left || x > chartArea.right) return
    ctx.save()
    ctx.beginPath()
    ctx.setLineDash([3, 3])
    ctx.lineWidth = 1
    ctx.strokeStyle = document.body.classList.contains('night')
      ? 'rgba(246, 238, 223, 0.28)'
      : 'rgba(62, 48, 38, 0.26)'
    ctx.moveTo(x, chartArea.top)
    ctx.lineTo(x, chartArea.bottom)
    ctx.stroke()
    ctx.restore()
  }
}

const formatTooltipTimestamp = (item) => {
  if (!item) return ''
  const label = item.raw?.x ?? item.chart?.data?.labels?.[item.dataIndex]
  if (label == null) return ''
  const date = new Date(Number(label))
  if (Number.isNaN(date.getTime())) return String(label)
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  })
}

const formatTooltipSeriesValue = (context, chartKey, unit, formatCallback) => {
  const value = context.parsed?.y
  const datasetFormatter = context.dataset?.formatValue
  if (value === null || value === undefined) return trans.value.timeout
  if (typeof datasetFormatter === 'function') return datasetFormatter(value)
  if (formatCallback) return formatCallback(value)
  if (chartKey === 'ping' && typeof value === 'number') {
    return (Number.isInteger(value) ? String(value) : value.toFixed(1)) + unit
  }
  return (typeof value === 'number' ? value.toFixed(2) : value) + unit
}

const computeTooltipPosition = ({ anchorX, anchorY, canvasRect, chartArea, width, height }) => {
  const margin = 10
  const offsetX = 18
  const offsetY = 16
  const vw = window.innerWidth
  const vh = window.innerHeight
  const maxLeft = Math.max(margin, vw - width - margin)
  const maxTop = Math.max(margin, vh - height - margin)
  const rightLimit = Math.min(vw - margin, canvasRect.right + 16)
  const leftLimit = Math.max(margin, canvasRect.left - 16)

  let left = anchorX + width + offsetX <= rightLimit
    ? anchorX + offsetX
    : anchorX - width - offsetX
  if (left < leftLimit && anchorX + width + offsetX <= vw - margin) {
    left = anchorX + offsetX
  }
  left = Math.min(Math.max(left, margin), maxLeft)

  let top = anchorY - height - offsetY
  if (top < margin) {
    top = anchorY + offsetY
  }
  const xAxisTop = canvasRect.top + (chartArea?.bottom ?? canvasRect.height)
  if (top + height > xAxisTop - 2 && anchorY - height - offsetY >= margin) {
    top = anchorY - height - offsetY
  }
  top = Math.min(Math.max(top, margin), maxTop)
  return { left: Math.round(left), top: Math.round(top) }
}

const updateExternalTooltip = (context, { chartKey, unit, formatCallback }) => {
  const { chart, tooltip: tooltipModel } = context
  if (!tooltipModel || tooltipModel.opacity === 0 || !tooltipModel.dataPoints?.length) {
    hideChartTooltip()
    return
  }

  const visiblePoints = tooltipModel.dataPoints.filter(dp =>
    chart.isDatasetVisible(dp.datasetIndex) &&
    !dp.dataset?.disabledProbe &&
    !dp.dataset?.noDataProbe
  )
  if (!visiblePoints.length) {
    hideChartTooltip()
    return
  }

  const mappedRows = visiblePoints.map(dp => {
    const rawVal = dp.parsed?.y
    const numericVal = typeof rawVal === 'number' && Number.isFinite(rawVal) ? rawVal : null
    return {
      label: dp.dataset?.label || '',
      value: formatTooltipSeriesValue(dp, chartKey, unit, formatCallback),
      color: dp.dataset?.borderColor || '#00d4aa',
      numericVal
    }
  })
  if (chartKey === 'ping') {
    mappedRows.sort((a, b) => {
      if (a.numericVal === null && b.numericVal === null) return 0
      if (a.numericVal === null) return 1
      if (b.numericVal === null) return -1
      return b.numericVal - a.numericVal
    })
  }
  const rows = mappedRows.map(({ label, value, color }) => ({ label, value, color }))
  const time = formatTooltipTimestamp(visiblePoints[0])

  const canvasRect = chart.canvas.getBoundingClientRect()
  const pointer = pointerPositions.get(chart.canvas)
  const anchorX = canvasRect.left + (tooltipModel.caretX ?? 0)
  const anchorY = pointer?.clientY ?? (canvasRect.top + (tooltipModel.caretY ?? canvasRect.height * 0.5))

  const wasVisible = chartTooltip.value.show
  const prevRowCount = chartTooltip.value.rows.length
  const el = tooltipElRef.value
  const estimatedWidth = el?.offsetWidth || 188
  const estimatedHeight = el?.offsetHeight || (34 + rows.length * 22)
  const pos = computeTooltipPosition({
    anchorX,
    anchorY,
    canvasRect,
    chartArea: chart.chartArea,
    width: estimatedWidth,
    height: estimatedHeight
  })

  if (!wasVisible) {
    if (tooltipRevealRaf) cancelAnimationFrame(tooltipRevealRaf)
    chartTooltip.value = { show: true, animated: false, left: pos.left, top: pos.top, time, rows }
    tooltipRevealRaf = requestAnimationFrame(() => {
      tooltipRevealRaf = 0
      if (chartTooltip.value.show) {
        chartTooltip.value.animated = true
      }
    })
  } else {
    chartTooltip.value.time = time
    chartTooltip.value.rows = rows
    chartTooltip.value.left = pos.left
    chartTooltip.value.top = pos.top
  }

  if (!wasVisible || prevRowCount !== rows.length) {
    nextTick(() => {
      if (!chartTooltip.value.show || !tooltipElRef.value) return
      const measuredW = tooltipElRef.value.offsetWidth || estimatedWidth
      const measuredH = tooltipElRef.value.offsetHeight || estimatedHeight
      const refined = computeTooltipPosition({
        anchorX,
        anchorY,
        canvasRect,
        chartArea: chart.chartArea,
        width: measuredW,
        height: measuredH
      })
      chartTooltip.value.left = refined.left
      chartTooltip.value.top = refined.top
    })
  }
}

const initCharts = () => {
  safeDestroyCharts()
  isNightTheme.value = document.body.classList.contains('night')

  const chartTheme = getChartThemeColors()

  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily
  Chart.defaults.font.size = 11
  Chart.defaults.color = chartTheme.axis

  const createChartOptions = (chartKey, unit = '', showLegend = false, formatCallback = null, tickFormat = null, extraScales = null) => {
    const resolvedExtraScales = typeof extraScales === 'function'
      ? extraScales(chartTheme)
      : (extraScales || {})

    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: CHART.ANIMATION_DURATION, easing: 'easeOutCubic' },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: showLegend,
          position: 'top',
          labels: {
            boxWidth: 6,
            boxHeight: 5,
            pointStyleWidth: 8,
            padding: 12,
            font: { size: 11 },
            usePointStyle: true,
            color: chartTheme.axis,
            filter: (legendItem, chartData) => {
              const dataset = chartData.datasets[legendItem.datasetIndex]
              return !dataset?.disabledProbe && !dataset?.noDataProbe
            }
          }
        },
        tooltip: {
          enabled: false,
          external: (context) => updateExternalTooltip(context, { chartKey, unit, formatCallback })
        }
      },
      scales: {
        x: {
          type: 'category',
          title: {
            display: false,
            text: '',
            color: chartTheme.axis,
            font: { size: 11 }
          },
          ticks: {
            maxTicksLimit: CHART.MAX_TICKS,
            autoSkipPadding: 16,
            color: chartTheme.axis,
            font: { size: 11 },
            maxRotation: 0,
            padding: 8,
            callback: function(value) {
              return formatChartAxisTime(this.getLabelForValue(value))
            }
          },
          grid: { color: chartTheme.grid, drawBorder: false, tickLength: 0 }
        },
        y: {
          beginAtZero: true,
          grid: { color: chartTheme.grid, drawBorder: false, tickLength: 0 },
          ticks: {
            color: chartTheme.axis,
            font: { size: 11 },
            padding: 8,
            callback: tickFormat || function(value) { return value + unit; }
          }
        },
        ...resolvedExtraScales
      },
      elements: {
        point: { radius: 0, hoverRadius: 4.5, hitRadius: 10, borderWidth: 0, hoverBorderWidth: 0 },
        line: { tension: 0.4, borderWidth: 1.5, fill: false, spanGaps: false }
      }
    }
  }

  for (const def of CHART_DEFS) {
    const ref = def.ref()
    if (!ref) continue
    bindCanvasPointer(ref)
    charts[def.key] = new Chart(ref.getContext('2d'), {
      type: 'line',
      data: { labels: [], datasets: def.datasets.map(d => ({ ...d })) },
      options: createChartOptions(def.key, def.unit || '', def.legend, def.formatValue, def.tickFormat, def.extraScales),
      plugins: [crosshairPlugin]
    })
  }

  rebuildGpuChartDatasets()
  syncProbeChartVisibility()
}

const updateChartsTheme = () => {
  isNightTheme.value = document.body.classList.contains('night')
  const chartTheme = getChartThemeColors()

  Chart.defaults.color = chartTheme.axis

  Object.values(charts).forEach(chart => {
    if (!chart) return

    if (chart.options.plugins.legend.labels) {
      chart.options.plugins.legend.labels.color = chartTheme.axis
    }
    for (const dataset of chart.data.datasets) {
      const resolved = seriesColor(dataset.farmColor)
      dataset.borderColor = resolved
      dataset.pointBackgroundColor = resolved
      dataset.pointBorderColor = resolved
      dataset.pointHoverBackgroundColor = resolved
      dataset.pointHoverBorderColor = resolved
      if (dataset.fill) dataset.backgroundColor = hexToRgba(resolved, 0.05)
    }

    for (const scale of Object.values(chart.options.scales || {})) {
      if (scale.title) {
        scale.title.color = chartTheme.axis
      }
      if (scale.ticks) {
        scale.ticks.color = chartTheme.axis
      }
      if (scale.grid) {
        scale.grid.color = chartTheme.grid
      }
    }

    chart.update('none')
  })
}

onFarmThemeChange(updateChartsTheme)

// ≤1h: gap超过5分钟断线; >1h: 按 long_history_points 计算采样间隔，允许点落在桶内不同位置造成的正常漂移
const getHistoryGapBreakMs = (hours = currentHours.value) => {
  if (hours <= 1) return 5 * 60 * 1000
  const configuredPoints = Number(config.value?.long_history_points)
  const samplePoints = HISTORY.LONG_RANGE_POINT_OPTIONS.includes(configuredPoints)
    ? configuredPoints
    : HISTORY.DEFAULT_LONG_RANGE_POINTS
  const expectedIntervalMs = Math.ceil(hours * 60 * 60 * 1000 / samplePoints)
  return Math.max(5 * 60 * 1000, expectedIntervalMs * 1.9)
}

const shouldBreakGap = (prevPoint, nextPoint) => {
  if (!prevPoint || !nextPoint) return false
  const prevTime = Number(prevPoint.x)
  const nextTime = Number(nextPoint.x)
  if (!Number.isFinite(prevTime) || !Number.isFinite(nextTime)) return false
  const gap = nextTime - prevTime
  const breakThreshold = getHistoryGapBreakMs()
  return gap > breakThreshold
}

const applyGapBreak = (data) => {
  if (!data || data.length < 2) return data
  
  const result = []
  for (let i = 0; i < data.length; i++) {
    result.push(data[i])
    if (i < data.length - 1) {
      if (shouldBreakGap(data[i], data[i + 1])) {
        const currentTime = getChartTimestamp(data[i])
        const nextTime = getChartTimestamp(data[i + 1])
        const gap = nextTime - currentTime
        result.push(createChartPoint(currentTime + gap / 2, null))
      }
    }
  }
  return result
}

const appendPointWithGapBreak = (data, point) => {
  if (!Array.isArray(data)) return [point]
  let lastPoint = null
  for (let i = data.length - 1; i >= 0; i--) {
    const item = data[i]
    if (item && item.y !== null && item.y !== undefined) {
      lastPoint = item
      break
    }
  }
  if (lastPoint && shouldBreakGap(lastPoint, point)) {
    const lastTime = getChartTimestamp(lastPoint)
    const pointTime = getChartTimestamp(point)
    data.push(createChartPoint(lastTime + (pointTime - lastTime) / 2, null))
  }
  data.push(point)
  return data
}

const getLastDatasetTimestamp = (data) => {
  if (!Array.isArray(data)) return 0
  for (let i = data.length - 1; i >= 0; i--) {
    const x = getChartTimestamp(data[i])
    if (Number.isFinite(x)) return x
  }
  return 0
}

const updateChartDataset = (chart, datasetIndex, dataPoints, yAccessor) => {
  if (!chart) return

  const dataset = chart.data.datasets[datasetIndex]
  if (!dataset) return

  let processedData = []
  if (dataPoints && dataPoints.length > 0) {
    processedData = dataPoints.map(d => {
      return createChartPoint(new Date(d.timestamp).getTime(), yAccessor(d))
    })

    processedData.sort((a, b) => getChartTimestamp(a) - getChartTimestamp(b))
    processedData = applyGapBreak(processedData)
  }

  dataset.data = processedData
  syncChartLabels(chart)
  chart.update('none')
}

const percentAccessor = (usedField, totalField) => row => percentage(row[usedField], row[totalField])

const fieldAccessor = (field, allowZero = false) => (d) => {
  const val = parseFloat(d[field])
  if (Number.isNaN(val)) return null
  return allowZero ? val : (val > 0 ? val : null)
}

const updateLoadChart = (chart, dataPoints) => {
  if (!chart) return

  let processedData = []
  if (dataPoints && dataPoints.length > 0) {
    processedData = dataPoints.map(d => {
      const loads = parseLoadAvg(d.load_avg)
      return { 
        x: new Date(d.timestamp).getTime(), 
        load1: loads[0],
        load5: loads[1],
        load15: loads[2]
      }
    })

    processedData.sort((a, b) => a.x - b.x)
  }

  const load1Data = processedData.map(d => createChartPoint(d.x, d.load1))
  const load5Data = processedData.map(d => createChartPoint(d.x, d.load5))
  const load15Data = processedData.map(d => createChartPoint(d.x, d.load15))
  
  chart.data.datasets[0].data = applyGapBreak(load1Data)
  chart.data.datasets[1].data = applyGapBreak(load5Data)
  chart.data.datasets[2].data = applyGapBreak(load15Data)
  syncChartLabels(chart)
  chart.update('none')
}

const clearDiskIoChart = () => {
  const chart = charts.diskIo
  if (!chart) return
  for (const dataset of chart.data.datasets || []) {
    dataset.data = []
  }
  chart.data.labels = []
  chart.update('none')
}

const loadAllHistory = async (hours) => {
  const request = ++historyRequest
  try {
    const allData = demoHistory ? demoHistory(hours) : await workerHistory(adminOrigin, serverId, hours)
    if (request !== historyRequest) return
    historyMessage.value = allData.length ? '' : trans.value.noData
    if (!allData.length) {
      for (const chart of Object.values(charts)) {
        chart.data.labels = []
        for (const dataset of chart.data.datasets) dataset.data = []
      }
    }
    lastReportChartUpdateTime = 0
    lossHistoryFields.value = Object.fromEntries(PING_FIELD_DEFS.map(item => [
      item.lossField,
      allData.some(row => isLossValid(row[item.lossField]))
    ]))

    if (allData.length > 0) {
      lastReportChartUpdateTime = allData.reduce((latest, row) => {
        const rowTime = new Date(row.timestamp).getTime()
        return Number.isFinite(rowTime) ? Math.max(latest, rowTime) : latest
      }, 0)
      updateChartDataset(charts.cpu, 0, allData, fieldAccessor('cpu', true))
      rebuildGpuChartDatasets()
      for (const chartKey of GPU_DETAIL_CHART_KEYS) {
        const chart = charts[chartKey]
        if (!chart) continue
        for (let i = 0; i < chart.data.datasets.length; i++) {
          const dataset = chart.data.datasets[i]
          const gpuId = dataset.gpuId
          const accessor = gpuId ? gpuFieldAccessor(gpuId, chartKey) : () => null
          updateChartDataset(chart, i, allData, accessor)
        }
      }
      updateChartDataset(charts.ram, 0, allData, percentAccessor('ram_used', 'ram_total'))
      updateChartDataset(charts.ram, 1, allData, percentAccessor('swap_used', 'swap_total'))
      updateChartDataset(charts.disk, 0, allData, percentAccessor('disk_used', 'disk_total'))
      const diskIoRows = allData.filter(hasValidDiskIoPayload)
      if (diskIoRows.length > 0) {
        markDiskIoDataAvailable(diskIoRows[0])
        DISK_IO_FIELDS.forEach((field, index) => {
          updateChartDataset(charts.diskIo, index, allData, diskIoAccessor(field))
        })
      } else {
        clearDiskIoChart()
        hasDiskIoData.value = false
        if (hasValidDiskIoPayload(server.value) && server.value.last_updated) {
          appendDiskIoChart(server.value, new Date(server.value.last_updated).getTime())
        }
      }
      updateChartDataset(charts.proc, 0, allData, fieldAccessor('processes', true))
      updateChartDataset(charts.net, 0, allData, fieldAccessor('net_in_speed', true))
      updateChartDataset(charts.net, 1, allData, fieldAccessor('net_out_speed', true))
      updateChartDataset(charts.conn, 0, allData, fieldAccessor('tcp_conn', true))
      updateChartDataset(charts.conn, 1, allData, fieldAccessor('udp_conn', true))
      updateChartDataset(charts.ping, 0, allData, fieldAccessor('ping_ct', true))
      updateChartDataset(charts.ping, 1, allData, fieldAccessor('ping_cu', true))
      updateChartDataset(charts.ping, 2, allData, fieldAccessor('ping_cm', true))
      updateChartDataset(charts.ping, 3, allData, fieldAccessor('ping_bd', true))
      updateChartDataset(charts.ping, 4, allData, fieldAccessor('ping_node_1', true))
      updateChartDataset(charts.ping, 5, allData, fieldAccessor('ping_node_2', true))
      updateChartDataset(charts.ping, 6, allData, fieldAccessor('ping_node_3', true))
      updateChartDataset(charts.ping, 7, allData, fieldAccessor('ping_node_4', true))
      updateChartDataset(charts.loss, 0, allData, fieldAccessor('loss_ct', true))
      updateChartDataset(charts.loss, 1, allData, fieldAccessor('loss_cu', true))
      updateChartDataset(charts.loss, 2, allData, fieldAccessor('loss_cm', true))
      updateChartDataset(charts.loss, 3, allData, fieldAccessor('loss_bd', true))
      updateChartDataset(charts.loss, 4, allData, fieldAccessor('loss_node_1', true))
      updateChartDataset(charts.loss, 5, allData, fieldAccessor('loss_node_2', true))
      updateChartDataset(charts.loss, 6, allData, fieldAccessor('loss_node_3', true))
      updateChartDataset(charts.loss, 7, allData, fieldAccessor('loss_node_4', true))
      updateLoadChart(charts.load, allData)

      const avg = (arr, field, skipZero = true) => {
        const vals = arr.map(d => parseFloat(d[field])).filter(v => !isNaN(v) && (skipZero ? v !== 0 : true))
        return vals.length ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length) : null
      }
      avgPingCt.value = avg(allData, 'ping_ct')
      avgPingCu.value = avg(allData, 'ping_cu')
      avgPingCm.value = avg(allData, 'ping_cm')
      avgPingBd.value = avg(allData, 'ping_bd')
      avgPingNode1.value = avg(allData, 'ping_node_1')
      avgPingNode2.value = avg(allData, 'ping_node_2')
      avgPingNode3.value = avg(allData, 'ping_node_3')
      avgPingNode4.value = avg(allData, 'ping_node_4')
      avgLossCt.value = avg(allData, 'loss_ct', false)
      avgLossCu.value = avg(allData, 'loss_cu', false)
      avgLossCm.value = avg(allData, 'loss_cm', false)
      avgLossBd.value = avg(allData, 'loss_bd', false)
      avgLossNode1.value = avg(allData, 'loss_node_1', false)
      avgLossNode2.value = avg(allData, 'loss_node_2', false)
      avgLossNode3.value = avg(allData, 'loss_node_3', false)
      avgLossNode4.value = avg(allData, 'loss_node_4', false)
      syncProbeChartVisibility()
    }

    updateAllChartTimeUnits(hours)
    historyLoaded.value = true

    await nextTick()

    requestAnimationFrame(() => {
      Object.values(charts).forEach(chart => {
        chart.resize()
        chart.update('none')
      })
    })
  } catch (e) {
    if (disposed || request !== historyRequest) return
    if (e?.status === 401) { authPending = true; stopStream(); return window.openMonitorLogin(adminOrigin) }
    if (e?.status === 403) {
      historyLoaded.value = true
      return requireAccess(() => {
        if (!disposed && hours === currentHours.value) return loadAllHistory(hours)
      })
    }

    if (e && e.message === 'databaseUpgradeRequired') {
      if (!databaseUpgradeAlertShown) {
        databaseUpgradeAlertShown = true
        alert(t(e.message))
      }
      return
    }
    historyLoaded.value = true
    historyMessage.value = window.farmText('历史数据读取失败')
    console.error('[ERROR] Load history failed:', e)
  }
}

const updateAllChartTimeUnits = (hours) => {
  const maxTicks = hours <= 3 ? CHART.MAX_TICKS : CHART.MAX_TICKS_HOUR

  Object.values(charts).forEach(chart => {
    if (chart?.options?.scales?.x) {
      chart.options.scales.x.ticks.maxTicksLimit = maxTicks
      delete chart.options.scales.x.min
      delete chart.options.scales.x.max
    }
    if (chart) {
      syncChartLabels(chart)
      chart.update('none')
    }
  })
}

const appendDataToChart = (chart, datasetIndex, timestamp, value, isPing = false, emptyAsNull = false) => {
  if (!chart) return
  
  const dataset = chart.data.datasets[datasetIndex]
  if (!dataset) return
  
  const time = new Date(timestamp).getTime()
  const lastTime = getLastDatasetTimestamp(dataset.data)
  if (lastTime && time <= lastTime) return

  const startTime = Date.now() - currentHours.value * 60 * 60 * 1000

  let yVal
  if (isPing) {
    const val = parseFloat(value)
    yVal = (val > 0) ? val : null
  } else if (emptyAsNull && !isLossValid(value)) {
    yVal = null
  } else {
    yVal = reading(value)
  }
  
  dataset.data = appendPointWithGapBreak(dataset.data, createChartPoint(time, yVal))
  
  while (dataset.data.length > CHART.MAX_DATA_POINTS) {
    dataset.data.shift()
  }
  
  dataset.data = dataset.data.filter(d => getChartTimestamp(d) >= startTime)
  syncChartLabels(chart)
  
  chart.update('none')
}

const STATIC_FIELDS = ['id', 'name', 'region', 'arch', 'os', 'kernel_version', 'cpu_info', 'cpu_cores', 'gpu_info', 'expire_date', 'server_group', 'traffic_limit', 'boot_time', 'timestamp', 'ip_v4', 'ip_v6']
let latestReading = 0

const appendLoadChartData = (timestamp, loadAvg) => {
  const chart = charts.load
  if (!chart) return

  const loads = parseLoadAvg(loadAvg)
  const time = new Date(timestamp).getTime()
  const lastTime = getLastDatasetTimestamp(chart.data.datasets[0]?.data)
  if (lastTime && time <= lastTime) return

  const startTime = Date.now() - currentHours.value * 60 * 60 * 1000

  for (let i = 0; i < 3; i++) {
    chart.data.datasets[i].data = appendPointWithGapBreak(chart.data.datasets[i].data, createChartPoint(time, loads[i]))
    while (chart.data.datasets[i].data.length > CHART.MAX_DATA_POINTS) {
      chart.data.datasets[i].data.shift()
    }
    chart.data.datasets[i].data = chart.data.datasets[i].data.filter(d => getChartTimestamp(d) >= startTime)
  }

  syncChartLabels(chart)
  chart.update('none')
}

const isRealtimeHistoryRange = () => Math.abs(Number(currentHours.value) - REALTIME_HISTORY_HOURS) < 0.001

let latestReportReplayTimers = new Set()

const clearLatestReportReplayTimers = () => {
  latestReportReplayTimers.forEach(timer => clearTimeout(timer))
  latestReportReplayTimers.clear()
}

const getReplaySampleData = (sample) => {
  if (!sample || typeof sample !== 'object') return null
  return sample.data || sample.payload || sample.metrics || null
}

const scheduleLatestReportReplay = (event, delay) => {
  const timer = setTimeout(() => {
    latestReportReplayTimers.delete(timer)
    if (!disposed && !document.hidden && chartsReady.value && isRealtimeHistoryRange()) {
      appendRealtimeSampleCharts(event.data, event.ts)
    }
  }, delay)
  latestReportReplayTimers.add(timer)
}

const toReplayEvents = (update, messageTs) => {
  if (!update || String(update.serverId) !== String(serverId)) return []
  const samples = Array.isArray(update.samples) ? update.samples : []
  return samples
    .map(sample => {
      const data = getReplaySampleData(sample)
      if (!data || !Object.keys(data).length) return null
      const ts = normalizeMetricTimestamp(
        sample.ts ?? sample.timestamp ?? data.sample_timestamp ?? data.report_timestamp ?? data.last_updated ?? data.timestamp ?? update.reportTs ?? update.ts,
        null
      )
      if (ts) return {ts, data, stamped: true}
      // Legacy reports can omit sample times. Only changed readings count as activity.
      return Object.keys(data).some(key => JSON.stringify(data[key]) !== JSON.stringify(server.value[key]))
        ? {ts: messageTs || Date.now(), data, stamped: false} : null
    })
    .filter(Boolean)
    .sort((a, b) => a.ts - b.ts)
}

const replayReportUpdate = (update, { messageTs = Date.now(), replayCachedReport = false } = {}) => {
  let events = toReplayEvents(update, messageTs)
  const newEvents = events.filter(event => !event.stamped || event.ts > latestReading)
  if (!replayCachedReport) events = newEvents
  if (!events.length) return false
  if (newEvents.length) {
    const newest = newEvents[newEvents.length - 1]
    const data = Object.assign({}, ...newEvents.map(event => event.data))
    if (newest.stamped) {
      latestReading = newest.ts
      data.last_updated = newest.ts
      if (Date.now() - newest.ts < 300000 && data.is_online == null) data.is_online = true
    }
    fetchCurrentStatus(data, {chartMode:'report'})
  }
  if (!isRealtimeHistoryRange()) return true

  const reportTs = normalizeMetricTimestamp(update.reportTs ?? update.report_timestamp, messageTs)
  const reportAge = Number(update.reportAgeMs)
  const reportAgeMs = Math.max(0, Number.isFinite(reportAge)
    ? reportAge
    : (reportTs ? Date.now() - reportTs : 0))
  const playbackStartTs = replayCachedReport
    ? resolvePlaybackCursor(events[0].ts, null, { replayCachedReport: true, reportAgeMs })
    : events[0].ts
  if (playbackStartTs === null) return true

  let immediateEvent = null
  const futureEvents = []
  for (const event of events) {
    if (event.ts <= playbackStartTs) {
      immediateEvent = event
    } else {
      futureEvents.push(event)
    }
  }

  if (immediateEvent) {
    scheduleLatestReportReplay(immediateEvent, 0)
  }

  for (const event of futureEvents) {
    const delay = Math.max(0, Math.min(event.ts - playbackStartTs, LATEST_REPORT_MAX_REPLAY_DELAY))
    scheduleLatestReportReplay(event, delay)
  }
  return true
}

const replayLatestReportUpdates = (detailData) => {
  clearLatestReportReplayTimers()
  const updates = Array.isArray(detailData?.latestReportUpdates) ? detailData.latestReportUpdates : []
  for (const update of updates) {
    replayReportUpdate(update, {
      messageTs: Date.now(),
      replayCachedReport: true
    })
  }
}

const appendRealtimeSampleCharts = (data, dataTimestamp) => {
  appendDataToChart(charts.cpu, 0, dataTimestamp, data.cpu)
  const ramPercent = percentage(data.ram_used, data.ram_total)
  appendDataToChart(charts.ram, 0, dataTimestamp, ramPercent)
  const swapPercent = percentage(data.swap_used, data.swap_total)
  appendDataToChart(charts.ram, 1, dataTimestamp, swapPercent)
  appendDataToChart(charts.net, 0, dataTimestamp, data.net_in_speed)
  appendDataToChart(charts.net, 1, dataTimestamp, data.net_out_speed)
}

const appendDiskIoChart = (data, dataTimestamp) => {
  if (!markDiskIoDataAvailable(data)) return
  const io = normalizeDiskIo(data)
  DISK_IO_FIELDS.forEach((field, index) => {
    appendDataToChart(charts.diskIo, index, dataTimestamp, io[field])
  })
}

const appendReportCharts = (data, dataTimestamp) => {
  rebuildGpuChartDatasets()
  const latestGpuList = parseGpuInfo(data.gpu_info)
  for (const chartKey of GPU_DETAIL_CHART_KEYS) {
    const chart = charts[chartKey]
    if (!chart) continue
    for (let i = 0; i < chart.data.datasets.length; i++) {
      const dataset = chart.data.datasets[i]
      const gpuId = dataset.gpuId
      const found = latestGpuList.find(g => String(g.id) === String(gpuId))
      const gpuVal = found ? gpuDetailValue(found, GPU_CHART_FIELD[chartKey]) : null
      if (gpuVal === null || gpuVal === undefined) {
        appendDataToChart(chart, i, dataTimestamp, null, false, true)
      } else {
        appendDataToChart(chart, i, dataTimestamp, gpuVal)
      }
    }
  }
  const diskPercent = percentage(data.disk_used, data.disk_total)
  appendDataToChart(charts.disk, 0, dataTimestamp, diskPercent)
  appendDiskIoChart(data, dataTimestamp)
  appendDataToChart(charts.proc, 0, dataTimestamp, data.processes)
  appendDataToChart(charts.conn, 0, dataTimestamp, data.tcp_conn)
  appendDataToChart(charts.conn, 1, dataTimestamp, data.udp_conn)

  // 与 WSS 一致：字段不存在(undefined)或为 false 时不产生图表点，
  // null 表示超时，保留为断点/超时提示。
  for (const item of PING_FIELD_DEFS) {
    const appendProbe = (chart, field, isPing) => {
      if (!hasOwn(data, field)) return
      if (isDisabledProbeMetric(data[field])) return
      appendDataToChart(chart, item.datasetIndex, dataTimestamp, data[field], isPing, !isPing)
    }
    appendProbe(charts.ping, item.field, true)
    appendProbe(charts.loss, item.lossField, false)
  }

  appendLoadChartData(dataTimestamp, data.load_avg)
}

const appendReportChartsThrottled = (data, dataTimestamp) => {
  if (!Number.isFinite(dataTimestamp)) return
  if (lastReportChartUpdateTime && dataTimestamp - lastReportChartUpdateTime < REPORT_CHART_UPDATE_INTERVAL_MS) {
    return
  }
  appendReportCharts(data, dataTimestamp)
  lastReportChartUpdateTime = dataTimestamp
}

const fetchCurrentStatus = async (incomingData, options = {}) => {
  try {
    const {
      chartMode = 'all'
    } = options
    let data = incomingData
    if (!data) {
      data = initialServer
      if (!data) return
    }
    if (!data) return

    if (incomingData) {
      const newServer = { ...server.value }
      const hasValidIncomingDiskIo = markDiskIoDataAvailable(data)
      for (const key of Object.keys(data)) {
        if (STATIC_FIELDS.includes(key)) {
          continue
        }
        if (isDiskIoField(key) && !hasValidIncomingDiskIo) {
          continue
        }
        newServer[key] = data[key]
      }
      server.value = newServer
    } else {
      config.value = data.sysConfig || null
      server.value = data
      latestReading = normalizeMetricTimestamp(data.report_timestamp ?? data.last_updated ?? data.timestamp, 0)
      markDiskIoDataAvailable(data)
      loading.value = false
    }
    syncProbeChartVisibility()

    if (data.last_updated && chartsReady.value && isRealtimeHistoryRange()) {
      const dataTimestamp = new Date(data.last_updated).getTime()
      if (chartMode === 'sample' || chartMode === 'all') appendRealtimeSampleCharts(data, dataTimestamp)
      if (chartMode === 'report' || chartMode === 'all') appendReportChartsThrottled(data, dataTimestamp)
    }

    if (data.last_updated) {
      lastUpdateText.value = formatTimestamp(data.last_updated)
    }
    return data
  } catch (e) {
    console.error('[ERROR] Update status failed:', e)
    return null
  }
}

const setTimeRange = (hours) => {
  if (currentHours.value === hours) return
  hideChartTooltip()
  clearLatestReportReplayTimers()
  if (hours > 24 && !workerToken(adminOrigin)) {
    showLoginModal.value = true
    return
  }
  currentHours.value = hours
  loadAllHistory(hours)
}

const goToLogin = () => {
  showLoginModal.value = false
  router.push({
    path: '/admin',
    query: { apiIndex: String(apiIndex) }
  })
}

let liveSocket = null
let liveConnectionClosedByUser = false

const initChartsOnMount = async () => {
  if (disposed || isInitializingCharts || chartsReady.value) return
  isInitializingCharts = true

  await nextTick()
  
  const allRefsReady = cpuChartRef.value && gpuChartRef.value && gpuMemChartRef.value && gpuClockChartRef.value && gpuPowerChartRef.value && ramChartRef.value && diskChartRef.value && diskIoChartRef.value &&
    netChartRef.value && procChartRef.value && connChartRef.value && pingChartRef.value && lossChartRef.value && loadChartRef.value
  
  if (allRefsReady) {
    try {
      initCharts()
      chartsReady.value = true
    } finally {
      isInitializingCharts = false
    }
  } else {
    isInitializingCharts = false
    chartTimer = setTimeout(initChartsOnMount, 30)
  }
}

const interrupted = ref(false)
let authPending = false
let snapshotPending = false

function stopStream() {
  clearLatestReportReplayTimers()
  liveSocket?.stop()
}
function requireAccess(resume) {
  authPending = true
  stopStream()
  emit('reauth', async () => {
    if (disposed) return
    authPending = false
    await resume()
    handleVisibility()
  })
}
function handleVisibility() {
  if (!liveSocket || disposed) return
  if (document.hidden || navigator.onLine === false) {
    stopStream()
    interrupted.value = true
    liveNotice.value = '连接中断，显示上次同步的数据。'
  } else if (!authPending && !showLiveTimeoutModal.value && !liveConnectionClosedByUser) {
    liveSocket.start()
  }
}
async function loadFallback() {
  if (snapshotPending) return
  const session = liveSocket.session
  const valid = () => !disposed && !document.hidden && session === liveSocket.session
  snapshotPending = true
  try {
    const response = await requestWorker(adminOrigin, '/api/server?id=' + encodeURIComponent(serverId))
    if (!valid()) return
    if (response.status === 401) { authPending = true; stopStream(); return window.openMonitorLogin(adminOrigin) }
    if (response.status === 403) return requireAccess(loadFallback)
    if (!response.ok) return
    const data = await response.json()
    if (!valid() || String(data?.id) !== String(serverId)) return
    const stamp = normalizeMetricTimestamp(data.report_timestamp ?? data.last_updated ?? data.timestamp, 0)
    if (stamp && stamp > latestReading || !stamp && !latestReading) {
      latestReading = stamp
      await fetchCurrentStatus(data)
    }
    for (const update of data.latestReportUpdates || []) replayReportUpdate(update)
  } catch { /* The socket supervisor will retry while this view stays active. */ }
  finally { snapshotPending = false }
}
const closeLiveConnection = () => {
  showLiveTimeoutModal.value = false
  liveConnectionClosedByUser = true
  interrupted.value = true
  liveNotice.value = '实时连接已按站点设置暂停。'
  stopStream()
}
const continueLiveConnection = () => {
  showLiveTimeoutModal.value = false
  liveConnectionClosedByUser = false
  stopStream()
  liveNotice.value = '正在等待首条实时数据。'
  interrupted.value = false
  handleVisibility()
}
const handleLiveMessage = msg => {
  if (msg?.type !== 'batchUpdate' || !Array.isArray(msg.updates)) return false
  let fresh = false
  for (const update of msg.updates) {
    if (replayReportUpdate(update, {messageTs: normalizeMetricTimestamp(msg.ts, Date.now())})) fresh = true
  }
  if (fresh) { interrupted.value = false; liveNotice.value = '' }
  return fresh
}

const getInjectedRuntimeConfig = () => {
  return appConfig
}

const loadThemeOptionsFromConfig = async () => {
  try {
    const runtimeConfig = getInjectedRuntimeConfig()
    frontendWsTimeoutMinutes.value = normalizeLiveSocketTimeoutMinutes(runtimeConfig?.frontend_ws_timeout_minutes)
  } catch (e) {
    console.log('[INFO] Detail theme config pending...', e)
  }
}

const init = async () => {
  const [initialData] = await Promise.all([
    fetchCurrentStatus(),
    loadThemeOptionsFromConfig()
  ])
  await initChartsOnMount()

  if (disposed) return
  if (!document.hidden) replayLatestReportUpdates(initialData)
  if (demoHistory) return loadAllHistory(currentHours.value)

  liveNotice.value = '正在等待首条实时数据。'
  liveSocket = window.createReportStream({
    base: adminOrigin,
    token: () => workerToken(adminOrigin),
    subscription: () => ({type:'subscribe', scope:String(serverId), ids:[]}),
    silence: () => Math.max(15000, Math.min(300000, 3000 * (Number(server.value.wss_report_interval) || Number(server.value.report_interval) || 10))),
    minutes: () => frontendWsTimeoutMinutes.value,
    message: handleLiveMessage,
    snapshot: loadFallback,
    onStale: () => {
      interrupted.value = true
      liveNotice.value = '连接中断，显示上次同步的数据。'
    },
    onTimeout: () => { stopStream(); showLiveTimeoutModal.value = true }
  })
  handleVisibility()
  await loadAllHistory(currentHours.value)
}

watch([cpuChartRef, gpuChartRef, gpuMemChartRef, gpuClockChartRef, gpuPowerChartRef, ramChartRef, diskChartRef, diskIoChartRef, netChartRef, procChartRef, connChartRef, pingChartRef, lossChartRef, loadChartRef], () => {
  if (!chartsReady.value) {
    initChartsOnMount()
  }
})

onMounted(() => {
  document.addEventListener('visibilitychange', handleVisibility)
  window.addEventListener('online', handleVisibility)
  window.addEventListener('offline', handleVisibility)
  window.addEventListener('scroll', hideChartTooltip, { passive: true })
  window.addEventListener('blur', hideChartTooltip)
  init()
})

onUnmounted(() => {
  disposed = true
  historyRequest += 1
  clearTimeout(chartTimer)
  hideChartTooltip()
  document.removeEventListener('visibilitychange', handleVisibility)
  window.removeEventListener('online', handleVisibility)
  window.removeEventListener('offline', handleVisibility)
  window.removeEventListener('scroll', hideChartTooltip)
  window.removeEventListener('blur', hideChartTooltip)
  stopStream()
  clearLatestReportReplayTimers()
  lastGpuSignature = ''
  safeDestroyCharts()
})
</script>
