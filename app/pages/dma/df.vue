<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  DF_LAYERS,
  DF_MAP_GROUPS,
  DF_SOURCE_LABEL
} from '@/utils/df-layers'

definePageMeta({
  titleKey: 'pages.dmaTitle'
})

const { t } = useI18n()
const stage = ref<HTMLElement | null>(null)
const viewport = reactive({ w: 0, h: 0 })

const view = reactive({ zoom: 3.15, cx: 0.5, cy: 0.5, rot: 0 })
const activeMapKey = ref(DF_LAYERS[0]!.key)
const layer = computed(() => (
  DF_LAYERS.find(item => item.key === activeMapKey.value) ?? DF_LAYERS[0]!
))

const settings = reactive({
  free: true,
  grid: true,
  readout: true,
  smooth: true
})

const panel = ref(false)
const mapMenu = ref(false)

// 分组数据是静态的，直接复用 util 里的缓存结果。
const MAP_GROUPS = DF_MAP_GROUPS
const sourceLabel = DF_SOURCE_LABEL

/* ---------------- 瓦片视图 ---------------- */

const {
  level,
  scale,
  worldPx,
  tiles,
  worldStyle,
  markInteracting,
  clamp01
} = useDfTiles({ view, layer, viewport, settings, mapKey: activeMapKey })

/* ---------------- 自由视角交互 ---------------- */

const {
  zoomAt,
  onPointerDown,
  onPointerMove,
  endDrag,
  onWheel,
  onKeyDown,
  resetView,
  switchMap,
  toggleFullscreen
} = useDfControls({
  view,
  layer,
  settings,
  stage,
  scale,
  worldPx,
  mapKey: activeMapKey,
  clamp01,
  markInteracting
})

/* ---------------- HUD 数据 ---------------- */

const {
  pingText,
  pingTone,
  speedText,
  token,
  connState,
  connTone,
  submitToken
} = useDfHud()

// 连接状态文案在页面内翻译：composable 只负责状态机，标签由 i18n 决定
const connText = computed(() => {
  switch (connState.value) {
    case 'connecting':
      return t('pages.df.conn.connecting')
    case 'ready':
      return t('pages.df.conn.ready')
    case 'error':
      return t('pages.df.conn.error')
    default:
      return t('pages.df.conn.idle')
  }
})

/* ---------------- 瓦片加载兜底与菜单 ---------------- */

const onTileError = (event: Event) => {
  const el = event.target as HTMLImageElement | null
  if (el) el.style.visibility = 'hidden'
}

const onTileLoad = (event: Event) => {
  const el = event.target as HTMLImageElement | null
  if (el && el.style.visibility === 'hidden') el.style.visibility = ''
}

const pickMap = (key: string) => {
  switchMap(key)
  mapMenu.value = false
}

const closeMapMenu = (event: MouseEvent) => {
  const target = event.target as HTMLElement | null
  if (!target?.closest('.df-maps')) mapMenu.value = false
}

/* ---------------- 生命周期 ---------------- */

let observer: ResizeObserver | undefined

const onResize = () => {
  const el = stage.value
  if (!el) return
  viewport.w = el.clientWidth
  viewport.h = el.clientHeight
}

// ClientOnly 的默认插槽在父组件 onMounted 之后才挂载，必须等 ref 落位再测量尺寸。

watch(stage, (el) => {
  observer?.disconnect()
  observer = undefined
  if (!el) return
  onResize()
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(onResize)
    observer.observe(el)
  }
}, { flush: 'post' })

onMounted(() => {
  onResize()
  window.addEventListener('keydown', onKeyDown)
  document.addEventListener('click', closeMapMenu)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  window.removeEventListener('keydown', onKeyDown)
  document.removeEventListener('click', closeMapMenu)
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="df-page">
    <header class="df-hud">
      <div class="df-brand">
        <span class="df-brand-mark">DF</span>
        <span class="df-brand-copy">
          <strong>{{ layer.name }}</strong>
          <small>{{ layer.tag }}</small>
        </span>
      </div>

      <div class="df-maps">
        <button
          type="button"
          class="df-map-trigger"
          :class="{ 'is-open': mapMenu }"
          @click.stop="mapMenu = !mapMenu"
        >
          <UIcon
            name="i-lucide-map"
            class="df-map-icon"
          />
          <span class="df-map-current">{{ layer.name }}</span>
          <small>{{ layer.tag }}</small>
          <UIcon
            name="i-lucide-chevron-down"
            class="df-map-caret"
          />
        </button>

        <div
          v-if="mapMenu"
          class="df-map-menu"
          @click.stop
        >
          <div
            v-for="group in MAP_GROUPS"
            :key="group.key"
            class="df-map-group"
          >
            <h4>{{ group.title }}</h4>
            <div
              v-for="row in group.rows"
              :key="row.head.key"
              class="df-map-row"
            >
              <button
                type="button"
                class="df-map-item"
                :class="{ 'is-active': row.head.key === activeMapKey }"
                @click="pickMap(row.head.key)"
              >
                <span>{{ row.head.name }}</span>
                <small>{{ row.head.tag }}</small>
              </button>
              <div
                v-if="row.subs.length"
                class="df-map-subs"
              >
                <button
                  v-for="sub in row.subs"
                  :key="sub.key"
                  type="button"
                  class="df-map-sub"
                  :class="{ 'is-active': sub.key === activeMapKey }"
                  @click="pickMap(sub.key)"
                >
                  {{ sub.tag }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="df-stats">
        <div
          class="df-stat"
          :data-tone="pingTone"
        >
          <UIcon
            name="i-lucide-wifi"
            class="df-stat-icon"
          />
          <span class="df-stat-text">
            <small>PING</small>
            <b>{{ pingText }}<i> ms</i></b>
          </span>
        </div>

        <div
          class="df-stat"
          :data-tone="connTone"
        >
          <UIcon
            name="i-lucide-plug"
            class="df-stat-icon"
          />
          <span class="df-stat-text">
            <small>{{ t('pages.df.connection') }}</small>
            <b>{{ connText }}</b>
          </span>
        </div>

        <div
          class="df-stat"
          data-tone="mint"
        >
          <UIcon
            name="i-lucide-gauge"
            class="df-stat-icon"
          />
          <span class="df-stat-text">
            <small>{{ t('pages.df.speed') }}</small>
            <b>{{ speedText }}<i> Mbps</i></b>
          </span>
        </div>
      </div>
    </header>

    <ClientOnly>
      <section
        ref="stage"
        class="df-stage"
        :class="{ 'is-locked': !settings.free }"
        :data-kind="layer.tileSize === 512 ? 'floor' : 'map'"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="endDrag"
        @pointercancel="endDrag"
        @pointerleave="endDrag"
        @wheel="onWheel"
        @contextmenu.prevent
      >
        <div
          class="df-world"
          :style="worldStyle"
        >
          <img
            v-for="tile in tiles"
            :key="tile.key"
            class="df-tile"
            :src="tile.src"
            :style="tile.style"
            alt=""
            draggable="false"
            decoding="async"
            @load="onTileLoad"
            @error="onTileError"
          >
        </div>

        <div
          v-if="settings.grid"
          class="df-grid"
          aria-hidden="true"
        />
        <div
          class="df-vignette"
          aria-hidden="true"
        />

        <button
          class="df-icon-btn df-icon-btn--stage"
          type="button"
          :aria-label="t('pages.df.fullscreen')"
          @pointerdown.stop
          @click.stop="toggleFullscreen"
        >
          <UIcon name="i-lucide-maximize" />
        </button>

        <div
          class="df-compass"
          aria-hidden="true"
        >
          <span
            class="df-compass-needle"
            :style="{ transform: `rotate(${-view.rot}deg)` }"
          >
            <i>N</i>
          </span>
          <small>{{ Math.round(view.rot) }}°</small>
        </div>

        <div
          v-if="settings.readout"
          class="df-readout"
        >
          <span>X {{ (view.cx * 100).toFixed(2) }}%</span>
          <span>Y {{ (view.cy * 100).toFixed(2) }}%</span>
          <span>Z {{ (Math.pow(2, view.zoom - layer.minLevel)).toFixed(2) }}×</span>
          <span>L{{ level }}</span>
        </div>

        <div
          class="df-crosshair"
          :class="{ 'is-off': !settings.free }"
          aria-hidden="true"
        >
          <span /><span /><span /><span />
        </div>

        <p
          v-if="!settings.free"
          class="df-lock-hint"
        >
          {{ t('pages.df.lockHint') }}
        </p>

        <div
          class="df-zoom"
          aria-hidden="true"
        >
          <button
            type="button"
            :disabled="!settings.free"
            @pointerdown.stop
            @click="zoomAt(0, 0, 0.4)"
          >
            +
          </button>
          <button
            type="button"
            :disabled="!settings.free"
            @pointerdown.stop
            @click="zoomAt(0, 0, -0.4)"
          >
            −
          </button>
        </div>
      </section>

      <template #fallback>
        <div class="df-stage df-stage--fallback">
          <span class="df-spinner" />
          <p>{{ t('pages.df.loading') }}</p>
        </div>
      </template>
    </ClientOnly>

    <footer class="df-dock">
      <form
        class="room-composer"
        @submit.prevent="submitToken"
      >
        <UIcon
          name="i-lucide-key"
          class="df-dock-icon"
        />
        <input
          v-model="token"
          type="text"
          autocomplete="off"
          spellcheck="false"
          :placeholder="t('pages.df.tokenPlaceholder')"
        >
        <button
          type="submit"
          :aria-label="t('pages.df.tokenSubmit')"
        >
          <UIcon name="i-lucide-arrow-right" />
        </button>
      </form>

      <div class="df-dock-actions">
        <button
          class="df-action"
          :class="{ 'is-active': settings.free }"
          type="button"
          @click="settings.free = !settings.free"
        >
          <UIcon name="i-lucide-eye" />
          <span>{{ t('pages.df.freeView') }}</span>
        </button>

        <button
          class="df-action"
          type="button"
          @click="resetView"
        >
          <UIcon name="i-lucide-rotate-ccw" />
          <span>{{ t('pages.df.resetView') }}</span>
        </button>

        <button
          class="df-action"
          :class="{ 'is-active': panel }"
          type="button"
          @click="panel = !panel"
        >
          <UIcon name="i-lucide-settings" />
          <span>{{ t('pages.df.settings') }}</span>
        </button>
      </div>
    </footer>

    <aside
      v-if="panel"
      class="df-panel"
    >
      <header class="df-panel-head">
        <h2>{{ t('pages.df.settings') }}</h2>
        <button
          type="button"
          :aria-label="t('pages.df.closeSettings')"
          @click="panel = false"
        >
          <UIcon name="i-lucide-x" />
        </button>
      </header>

      <div class="df-panel-body">
        <section class="df-field">
          <h3>{{ t('pages.df.mapSwitch') }}</h3>
          <div class="df-map-list">
            <template
              v-for="group in MAP_GROUPS"
              :key="group.key"
            >
              <p class="df-map-list-title">
                {{ group.title }}
              </p>
              <div
                v-for="row in group.rows"
                :key="row.head.key"
                class="df-map-row"
              >
                <button
                  type="button"
                  class="df-map-item"
                  :class="{ 'is-active': row.head.key === activeMapKey }"
                  @click="switchMap(row.head.key)"
                >
                  <span>{{ row.head.name }}</span>
                  <small>{{ row.head.tag }}</small>
                </button>
                <div
                  v-if="row.subs.length"
                  class="df-map-subs"
                >
                  <button
                    v-for="sub in row.subs"
                    :key="sub.key"
                    type="button"
                    class="df-map-sub"
                    :class="{ 'is-active': sub.key === activeMapKey }"
                    @click="switchMap(sub.key)"
                  >
                    {{ sub.tag }}
                  </button>
                </div>
              </div>
            </template>
          </div>
        </section>

        <section class="df-field">
          <h3>{{ t('pages.df.tileSource') }}</h3>
          <p class="df-source-text">
            {{ sourceLabel }}
          </p>
        </section>

        <section class="df-field">
          <h3>{{ t('pages.df.display') }}</h3>
          <label class="df-switch">
            <input
              v-model="settings.grid"
              type="checkbox"
            >
            <span>{{ t('pages.df.tacticalGrid') }}</span>
          </label>
          <label class="df-switch">
            <input
              v-model="settings.readout"
              type="checkbox"
            >
            <span>{{ t('pages.df.readout') }}</span>
          </label>
          <label class="df-switch">
            <input
              v-model="settings.smooth"
              type="checkbox"
            >
            <span>{{ t('pages.df.smoothZoom') }}</span>
          </label>
        </section>

        <section class="df-field">
          <h3>{{ t('pages.df.controls') }}</h3>
          <ul class="df-keys">
            <li><kbd>{{ t('pages.df.keys.drag') }}</kbd> {{ t('pages.df.keys.pan') }}</li>
            <li><kbd>{{ t('pages.df.keys.wheel') }}</kbd> {{ t('pages.df.keys.zoom') }}</li>
            <li><kbd>Shift</kbd> + {{ t('pages.df.keys.shiftDrag') }}</li>
            <li><kbd>W A S D</kbd> / {{ t('pages.df.keys.arrows') }} {{ t('pages.df.keys.move') }}</li>
            <li><kbd>Q E</kbd> {{ t('pages.df.keys.rotate') }} · <kbd>R</kbd> {{ t('pages.df.keys.reset') }} · <kbd>F</kbd> {{ t('pages.df.keys.free') }}</li>
          </ul>
        </section>
      </div>
    </aside>
  </main>
</template>

<style scoped>
.df-page {
  position: relative;
  display: flex;
  box-sizing: border-box;
  height: calc(100vh - var(--nn-announcement-height, 0px));
  height: calc(100dvh - var(--nn-announcement-height, 0px));
  flex-direction: column;
  gap: 0.6rem;
  padding: clamp(0.6rem, 1.4vw, 0.95rem);
  overflow: hidden;
  color: var(--nn-room-text);
  background:
    radial-gradient(circle at 14% -10%, rgb(233 221 210 / 8%), transparent 34rem),
    radial-gradient(circle at 88% 108%, rgb(233 221 210 / 6%), transparent 30rem),
    var(--nn-room-canvas);
}

/* ---------- 顶部 HUD ---------- */
.df-hud {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  flex-wrap: wrap;
}

.df-brand {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.42rem 0.85rem 0.42rem 0.5rem;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: var(--nn-radius-md);
  box-shadow: var(--nn-room-shadow);
  backdrop-filter: blur(14px);
}

.df-brand-mark {
  display: grid;
  width: 34px;
  height: 34px;
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--nn-room-active-text);
  background: var(--nn-room-active);
  border-radius: 10px;
  place-items: center;
}

.df-brand-copy {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}

.df-brand-copy strong {
  font-size: 0.95rem;
  font-weight: 650;
  letter-spacing: 0.02em;
}

.df-brand-copy small {
  color: var(--nn-room-text-dim);
  font-size: 0.68rem;
}

/* 顶栏地图切换（下拉） */
.df-maps {
  position: relative;
  min-width: 0;
}

.df-map-trigger {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.8rem;
  color: var(--nn-room-text);
  font-size: 0.8rem;
  cursor: pointer;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: 999px;
  box-shadow: var(--nn-room-shadow);
  backdrop-filter: blur(14px);
  transition: border-color 0.2s ease, background 0.2s ease;
}

.df-map-trigger:hover,
.df-map-trigger.is-open {
  border-color: var(--nn-room-line-strong);
  background: var(--nn-room-card-hover);
}

.df-map-trigger small {
  color: var(--nn-room-text-dim);
  font-size: 0.64rem;
}

.df-map-icon {
  width: 0.95rem;
  height: 0.95rem;
  color: var(--nn-room-text-dim);
}

.df-map-current {
  white-space: nowrap;
}

.df-map-caret {
  width: 0.85rem;
  height: 0.85rem;
  color: var(--nn-room-text-dim);
  transition: transform 0.2s var(--nn-room-ease);
}

.df-map-trigger.is-open .df-map-caret {
  transform: rotate(180deg);
}

.df-map-menu {
  position: absolute;
  top: calc(100% + 0.45rem);
  left: 0;
  z-index: 30;
  display: grid;
  grid-template-columns: repeat(2, minmax(9.5rem, 1fr));
  gap: 0.5rem 0.9rem;
  width: min(760px, calc(100vw - 3rem));
  max-height: 62vh;
  padding: 0.8rem;
  overflow: auto;
  background: var(--nn-room-panel-strong);
  border: 1px solid var(--nn-room-line-strong);
  border-radius: var(--nn-radius-md);
  box-shadow: var(--nn-room-shadow-hover);
  animation: df-panel-in 0.18s var(--nn-room-ease);
}

.df-map-group {
  display: grid;
  align-content: start;
  gap: 0.15rem;
}

.df-map-group h4 {
  margin: 0.1rem 0 0.3rem;
  color: var(--nn-room-text-dim);
  font-size: 0.62rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.df-map-row {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.1rem 0;
  flex-wrap: wrap;
}

.df-map-subs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}

.df-map-sub {
  padding: 0.2rem 0.45rem;
  color: var(--nn-room-text-dim);
  font-size: 0.64rem;
  white-space: nowrap;
  cursor: pointer;
  background: rgb(240 222 207 / 6%);
  border: 1px solid var(--nn-room-line);
  border-radius: 6px;
  transition: color 0.18s ease, background 0.18s ease, border-color 0.18s ease;
}

.df-map-sub:hover {
  color: var(--nn-room-text);
  background: var(--nn-room-card-hover);
}

.df-map-sub.is-active {
  color: var(--nn-room-active-text);
  background: var(--nn-room-active);
  border-color: transparent;
}

.df-source-text {
  margin: 0;
  color: var(--nn-room-text-soft);
  font-family: ui-monospace, Consolas, monospace;
  font-size: 0.7rem;
  word-break: break-all;
}
.df-map-list-title {
  margin: 0.5rem 0 0.15rem;
  color: var(--nn-room-text-dim);
  font-size: 0.62rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.df-map-item {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.45rem;
  padding: 0.33rem 0.55rem;
  color: var(--nn-room-text-soft);
  font-size: 0.76rem;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 8px;
  transition: color 0.18s ease, background 0.18s ease;
}

.df-map-item small {
  color: var(--nn-room-text-dim);
  font-size: 0.6rem;
}

.df-map-item:hover {
  color: var(--nn-room-text);
  background: var(--nn-room-card-hover);
}

.df-map-item.is-active {
  color: var(--nn-room-active-text);
  background: var(--nn-room-active);
}

.df-map-item.is-active small {
  color: rgb(23 17 14 / 58%);
}

.df-map-list {
  display: grid;
  gap: 0.1rem;
  max-height: 42vh;
  padding-right: 0.15rem;
  overflow: auto;
}
.df-stats {
  display: flex;
  gap: 0.5rem;
  margin-left: auto;
  flex-wrap: wrap;
}

.df-stat {
  display: flex;
  min-width: 7.4rem;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 0.7rem;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: var(--nn-radius-sm);
  box-shadow: var(--nn-room-shadow);
  backdrop-filter: blur(14px);
  transition: border-color 0.2s ease, transform 0.2s var(--nn-room-ease);
}

.df-stat:hover {
  border-color: var(--nn-room-line-strong);
  transform: translateY(-1px);
}

.df-stat-icon {
  width: 1.05rem;
  height: 1.05rem;
  flex: 0 0 auto;
  color: var(--nn-room-text-soft);
}

.df-stat-text {
  display: flex;
  min-width: 0;
  flex-direction: column;
  line-height: 1.16;
}

.df-stat-text small {
  color: var(--nn-room-text-dim);
  font-size: 0.62rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.df-stat-text b {
  font-family: ui-monospace, "SFMono-Regular", "Cascadia Mono", Consolas, monospace;
  font-size: 0.98rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.df-stat-text b i {
  color: var(--nn-room-text-dim);
  font-size: 0.62rem;
  font-style: normal;
}

.df-stat[data-tone="idle"] .df-stat-icon { color: var(--nn-room-text-dim); }
.df-stat[data-tone="good"] .df-stat-icon { color: var(--nn-ok); }
.df-stat[data-tone="warn"] .df-stat-icon { color: #f5c86b; }
.df-stat[data-tone="bad"] .df-stat-icon { color: var(--nn-danger); }
.df-stat[data-tone="sky"] .df-stat-icon { color: var(--nn-sky); }
.df-stat[data-tone="mint"] .df-stat-icon { color: #9ee6c3; }
.df-stat[data-tone="rose"] .df-stat-icon { color: var(--nn-pink); }

.df-icon-btn {
  display: grid;
  width: 38px;
  height: 38px;
  color: var(--nn-room-text-soft);
  cursor: pointer;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: var(--nn-radius-sm);
  place-items: center;
  transition: color 0.2s ease, border-color 0.2s ease;
}

.df-icon-btn:hover {
  color: var(--nn-room-text);
  border-color: var(--nn-room-line-strong);
}

.df-icon-btn--stage {
  position: absolute;
  top: 0.75rem;
  left: 0.85rem;
  z-index: 2;
}

/* ---------- 地图舞台 ---------- */
.df-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  cursor: grab;
  touch-action: none;
  background: #0a0807;
  border: 1px solid var(--nn-room-line-strong);
  border-radius: var(--nn-radius-md);
  box-shadow: var(--nn-room-shadow);
}

.df-stage::before {
  position: absolute;
  z-index: 1;
  background: rgb(255 248 240 / 4%);
  content: "";
  inset: 0;
  pointer-events: none;
}

.df-stage[data-kind="floor"]::before {
  background: rgb(255 248 240 / 11%);
}

.df-stage.is-locked {
  cursor: default;
}

.df-stage:active {
  cursor: grabbing;
}

.df-stage--fallback {
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 0.7rem;
  color: var(--nn-room-text-dim);
  font-size: 0.82rem;
}

.df-world {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 0;
  height: 0;
  transform-origin: 0 0;
  will-change: transform;
  backface-visibility: hidden;
}

.df-tile {
  position: absolute;
  top: 0;
  left: 0;
  width: var(--df-tile, 256px);
  max-width: none; /* Tailwind preflight 的 img{max-width:100%} 会把 0 宽容器里的瓦片压成 0 */
  height: var(--df-tile, 256px);
  background: #0d0a09;
  user-select: none;
  pointer-events: none;
}

.df-grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    repeating-linear-gradient(0deg, rgb(240 222 207 / 9%) 0 1px, transparent 1px 64px),
    repeating-linear-gradient(90deg, rgb(240 222 207 / 9%) 0 1px, transparent 1px 64px),
    repeating-linear-gradient(0deg, rgb(240 222 207 / 16%) 0 1px, transparent 1px 256px),
    repeating-linear-gradient(90deg, rgb(240 222 207 / 16%) 0 1px, transparent 1px 256px);
  mask-image: radial-gradient(circle at 50% 50%, #000 30%, rgb(0 0 0 / 35%) 78%);
}

.df-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(circle at 50% 50%, transparent 42%, rgb(6 4 3 / 62%) 100%),
    repeating-linear-gradient(0deg, rgb(0 0 0 / 16%) 0 1px, transparent 1px 3px);
}

.df-compass {
  position: absolute;
  top: 0.75rem;
  right: 0.85rem;
  display: grid;
  width: 58px;
  height: 58px;
  color: var(--nn-room-text-soft);
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line-strong);
  border-radius: 50%;
  place-items: center;
}

.df-compass-needle {
  display: grid;
  color: var(--nn-pink);
  font-size: 0.66rem;
  font-weight: 700;
  place-items: center;
  transition: transform 0.16s linear;
}

.df-compass small {
  color: var(--nn-room-text-dim);
  font-family: ui-monospace, Consolas, monospace;
  font-size: 0.58rem;
}

.df-readout {
  position: absolute;
  bottom: 0.75rem;
  left: 0.85rem;
  display: flex;
  gap: 0.55rem;
  padding: 0.34rem 0.7rem;
  color: var(--nn-room-text-soft);
  font-family: ui-monospace, Consolas, monospace;
  font-size: 0.68rem;
  font-variant-numeric: tabular-nums;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: 999px;
}

.df-crosshair {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 46px;
  height: 46px;
  pointer-events: none;
  transform: translate(-50%, -50%);
  transition: opacity 0.2s ease;
}

.df-crosshair span {
  position: absolute;
  background: rgb(233 221 210 / 62%);
}

.df-crosshair span:nth-child(1),
.df-crosshair span:nth-child(2) {
  top: 50%;
  width: 12px;
  height: 1px;
}

.df-crosshair span:nth-child(1) { left: 0; }
.df-crosshair span:nth-child(2) { right: 0; }

.df-crosshair span:nth-child(3),
.df-crosshair span:nth-child(4) {
  left: 50%;
  width: 1px;
  height: 12px;
}

.df-crosshair span:nth-child(3) { top: 0; }
.df-crosshair span:nth-child(4) { bottom: 0; }

.df-crosshair.is-off {
  opacity: 0.2;
}

.df-lock-hint {
  position: absolute;
  top: 0.85rem;
  left: 50%;
  margin: 0;
  padding: 0.3rem 0.8rem;
  color: var(--nn-room-text-soft);
  font-size: 0.7rem;
  white-space: nowrap;
  background: var(--nn-room-panel-strong);
  border: 1px solid var(--nn-room-line-strong);
  border-radius: 999px;
  transform: translateX(-50%);
}

.df-zoom {
  position: absolute;
  right: 0.85rem;
  bottom: 0.85rem;
  display: grid;
  gap: 0.35rem;
}

.df-zoom button {
  display: grid;
  width: 30px;
  height: 30px;
  color: var(--nn-room-text-soft);
  font-size: 0.95rem;
  cursor: pointer;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line-strong);
  border-radius: 9px;
  place-items: center;
  transition: color 0.2s ease, opacity 0.2s ease;
}

.df-zoom button:hover:not(:disabled) {
  color: var(--nn-room-text);
}

.df-zoom button:disabled {
  cursor: not-allowed;
  opacity: 0.35;
}

/* ---------- 底部坞栏 ---------- */
.df-dock {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.room-composer {
  display: flex;
  min-width: 0;
  flex: 1 1 16rem;
  align-items: center;
  gap: 0.45rem;
  padding: 0.25rem 0.25rem 0.25rem 0.8rem;
  background: var(--nn-room-field);
  border: 1px solid var(--nn-room-line-strong);
  border-radius: 999px;
  box-shadow: var(--nn-room-shadow);
  transition: border-color 0.2s ease;
}

.room-composer:focus-within {
  border-color: var(--nn-room-active);
}

.df-dock-icon {
  width: 0.95rem;
  height: 0.95rem;
  flex: 0 0 auto;
  color: var(--nn-room-text-dim);
}

.room-composer input {
  min-width: 0;
  flex: 1;
  color: var(--nn-room-text);
  font: inherit;
  font-size: 0.84rem;
  background: transparent;
  border: 0;
  outline: 0;
}

.room-composer input::placeholder {
  color: var(--nn-room-text-dim);
}

.room-composer button {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  color: var(--nn-room-active-text);
  cursor: pointer;
  background: var(--nn-room-active);
  border: 0;
  border-radius: 50%;
  place-items: center;
  transition:
    filter 0.2s ease,
    transform 0.2s var(--nn-room-ease),
    opacity 0.2s ease;
}

.room-composer button:hover {
  filter: brightness(1.04);
  transform: translateY(-1px);
}

.room-composer button:active {
  transform: scale(0.96);
}

.df-dock-actions {
  display: flex;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.df-action {
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  padding: 0.55rem 0.95rem;
  color: var(--nn-room-text-soft);
  font-size: 0.82rem;
  cursor: pointer;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: 999px;
  transition:
    color 0.2s ease,
    background 0.2s ease,
    border-color 0.2s ease,
    transform 0.2s var(--nn-room-ease);
}

.df-action:hover {
  color: var(--nn-room-text);
  border-color: var(--nn-room-line-strong);
  transform: translateY(-1px);
}

.df-action.is-active {
  color: var(--nn-room-active-text);
  background: var(--nn-room-active);
  border-color: transparent;
}

/* ---------- 设置面板 ---------- */
.df-panel {
  position: absolute;
  top: 4.4rem;
  right: clamp(0.6rem, 1.4vw, 0.95rem);
  width: min(320px, calc(100% - 1.6rem));
  color: var(--nn-room-text);
  background: var(--nn-room-panel-strong);
  border: 1px solid var(--nn-room-line-strong);
  border-radius: var(--nn-radius-md);
  box-shadow: var(--nn-room-shadow-hover);
  animation: df-panel-in 0.22s var(--nn-room-ease);
}

@keyframes df-panel-in {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.df-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.7rem 0.5rem 0.7rem 1rem;
  border-bottom: 1px solid var(--nn-room-line);
}

.df-panel-head h2 {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.df-panel-head button {
  display: grid;
  width: 30px;
  height: 30px;
  color: var(--nn-room-text-dim);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 8px;
  place-items: center;
}

.df-panel-head button:hover {
  color: var(--nn-room-text);
  background: var(--nn-room-card-hover);
}

.df-panel-body {
  display: grid;
  gap: 0.9rem;
  padding: 0.85rem 1rem 1rem;
}

.df-field h3 {
  margin: 0 0 0.45rem;
  color: var(--nn-room-text-dim);
  font-size: 0.66rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.df-switch {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.28rem 0;
  color: var(--nn-room-text-soft);
  font-size: 0.8rem;
  cursor: pointer;
}

.df-switch input {
  width: 15px;
  height: 15px;
  accent-color: var(--nn-room-active);
}

.df-keys {
  display: grid;
  gap: 0.34rem;
  margin: 0;
  padding: 0;
  color: var(--nn-room-text-dim);
  font-size: 0.74rem;
  list-style: none;
}

.df-keys kbd {
  padding: 0.06rem 0.34rem;
  color: var(--nn-room-text-soft);
  font-family: ui-monospace, Consolas, monospace;
  font-size: 0.68rem;
  background: var(--nn-room-field);
  border: 1px solid var(--nn-room-line-strong);
  border-radius: 5px;
}

.df-spinner {
  width: 22px;
  height: 22px;
  border: 2px solid var(--nn-room-line-strong);
  border-top-color: var(--nn-room-active);
  border-radius: 50%;
  animation: df-spin 0.9s linear infinite;
}

@keyframes df-spin {
  to { transform: rotate(360deg); }
}

@media (max-width: 900px) {
  .df-page {
    height: calc(100dvh - var(--nn-chrome-top) - 56px - env(safe-area-inset-bottom) - var(--nn-announcement-height, 0px));
  }

  .df-maps {
    width: 100%;
    order: 2;
  }

  .df-stats {
    width: 100%;
    order: 3;
    margin-left: 0;
  }

  .df-stat {
    min-width: 0;
    flex: 1 1 calc(50% - 0.25rem);
  }

  .df-dock {
    gap: 0.45rem;
  }

  .df-dock-actions {
    width: 100%;
    /* 让开右下角浮动的「发动态」按钮 */
    padding-right: 3.4rem;
  }

  .df-action {
    flex: 1 1 auto;
    justify-content: center;
    padding: 0.5rem 0.6rem;
    font-size: 0.78rem;
  }

  .df-panel {
    top: auto;
    bottom: 4.6rem;
    right: 0.6rem;
    left: 0.6rem;
    width: auto;
  }
}
</style>
