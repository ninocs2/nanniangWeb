/**
 * 三角洲行动瓦片地图的图层数据与分组（纯静态，无运行时依赖）。
 * 从 `pages/dma/df.vue` 抽出，行为与原内联常量完全一致。
 */
export interface MapLayer {
  key: string
  name: string
  tag: string
  group: 'firestorm' | 'war'
  ext: 'jpg' | 'png'
  parent?: string
  minLevel: number
  maxLevel: number
  tileSize: number
  zoom: number
  cx: number
  cy: number
}

export interface MapRow {
  head: MapLayer
  subs: MapLayer[]
}

export interface MapGroup {
  key: string
  title: string
  rows: MapRow[]
}

// 瓦片源：三角洲行动地图瓦片，统一走 S3（nanniang-prod 桶）
export const DF_TILE_ROOT = 'https://s3.api.ernai.net/nanniang-prod/map/df'
export const DF_SOURCE_LABEL = DF_TILE_ROOT.replace('https://', '')
export const DF_ZOOM_MIN = 1
export const DF_ZOOM_MAX_OFFSET = 1.1

export const DF_LAYERS: MapLayer[] = [
  { key: 'map_db', name: '零号大坝', tag: '常规 / 机密 / 绝密', group: 'firestorm', minLevel: 2, maxLevel: 5, tileSize: 256, zoom: 3.09, cx: 0.5, cy: 0.5, ext: 'jpg' },
  { key: 'daba_0f', name: '零号大坝·行政辖区', tag: '行政 B1', group: 'firestorm', minLevel: 4, maxLevel: 5, tileSize: 512, zoom: 4.85, cx: 0.266, cy: 0.156, parent: 'map_db', ext: 'jpg' },
  { key: 'daba_1f', name: '零号大坝·行政辖区', tag: '行政 1F', group: 'firestorm', minLevel: 4, maxLevel: 5, tileSize: 512, zoom: 5.45, cx: 0.281, cy: 0.125, parent: 'map_db', ext: 'jpg' },
  { key: 'daba_2f', name: '零号大坝·行政辖区', tag: '行政 2F', group: 'firestorm', minLevel: 4, maxLevel: 5, tileSize: 512, zoom: 5.45, cx: 0.281, cy: 0.125, parent: 'map_db', ext: 'jpg' },
  { key: 'map_yc', name: '长弓溪谷', tag: '常规 / 机密', group: 'firestorm', minLevel: 2, maxLevel: 5, tileSize: 256, zoom: 3.09, cx: 0.5, cy: 0.5, ext: 'jpg' },
  { key: 'map_yc2', name: '长弓溪谷', tag: '随机事件', group: 'firestorm', minLevel: 2, maxLevel: 5, tileSize: 256, zoom: 3.09, cx: 0.5, cy: 0.5, parent: 'map_yc', ext: 'jpg' },
  { key: 'cgxg_1f', name: '长弓溪谷', tag: '1F', group: 'firestorm', minLevel: 5, maxLevel: 5, tileSize: 512, zoom: 6.45, cx: 0.234, cy: 0.297, parent: 'map_yc', ext: 'jpg' },
  { key: 'cgxg_2f', name: '长弓溪谷', tag: '2F', group: 'firestorm', minLevel: 5, maxLevel: 5, tileSize: 512, zoom: 6.45, cx: 0.234, cy: 0.297, parent: 'map_yc', ext: 'jpg' },
  { key: 'cgxg_ldz_b1', name: '钻石皇后酒店', tag: '钻石 B1', group: 'firestorm', minLevel: 5, maxLevel: 5, tileSize: 512, zoom: 2.98, cx: 0.203, cy: 0.234, parent: 'map_yc', ext: 'jpg' },
  { key: 'cgxg_ldz_1f', name: '钻石皇后酒店', tag: '钻石 1F', group: 'firestorm', minLevel: 5, maxLevel: 5, tileSize: 512, zoom: 2.98, cx: 0.203, cy: 0.234, parent: 'map_yc', ext: 'jpg' },
  { key: 'cgxg_ldz_2f', name: '钻石皇后酒店', tag: '钻石 2F', group: 'firestorm', minLevel: 5, maxLevel: 5, tileSize: 512, zoom: 2.98, cx: 0.203, cy: 0.234, parent: 'map_yc', ext: 'jpg' },
  { key: 'cgxg_ldz_3f', name: '钻石皇后酒店', tag: '钻石 3F', group: 'firestorm', minLevel: 5, maxLevel: 5, tileSize: 512, zoom: 2.98, cx: 0.203, cy: 0.234, parent: 'map_yc', ext: 'jpg' },
  { key: 'cgxg_ldz_4f', name: '钻石皇后酒店', tag: '钻石 4F', group: 'firestorm', minLevel: 5, maxLevel: 5, tileSize: 512, zoom: 2.98, cx: 0.203, cy: 0.234, parent: 'map_yc', ext: 'jpg' },
  { key: 'map_htjd', name: '航天基地', tag: '常规 / 绝密', group: 'firestorm', minLevel: 2, maxLevel: 5, tileSize: 256, zoom: 3.09, cx: 0.5, cy: 0.5, ext: 'jpg' },
  { key: 'map_htjd2', name: '航天基地', tag: '断桥事件', group: 'firestorm', minLevel: 2, maxLevel: 4, tileSize: 256, zoom: 3.09, cx: 0.5, cy: 0.5, parent: 'map_htjd', ext: 'jpg' },
  { key: 'map_bks2', name: '巴克什', tag: '常规 / 机密 / 绝密', group: 'firestorm', minLevel: 2, maxLevel: 5, tileSize: 256, zoom: 3.09, cx: 0.5, cy: 0.5, ext: 'jpg' },
  { key: 'bks_1f', name: '皇家博物馆', tag: '博物馆 B1', group: 'firestorm', minLevel: 4, maxLevel: 5, tileSize: 512, zoom: 4.44, cx: 0.25, cy: 0.25, parent: 'map_bks2', ext: 'jpg' },
  { key: 'bks_2f', name: '皇家博物馆', tag: '博物馆 1F', group: 'firestorm', minLevel: 4, maxLevel: 5, tileSize: 512, zoom: 4.44, cx: 0.25, cy: 0.25, parent: 'map_bks2', ext: 'jpg' },
  { key: 'bks_3f', name: '皇家博物馆', tag: '博物馆 2F', group: 'firestorm', minLevel: 4, maxLevel: 5, tileSize: 512, zoom: 4.44, cx: 0.25, cy: 0.25, parent: 'map_bks2', ext: 'jpg' },
  { key: 'map_cxjy', name: '潮汐监狱', tag: '常规 / 机密', group: 'firestorm', minLevel: 2, maxLevel: 4, tileSize: 256, zoom: 3.09, cx: 0.5, cy: 0.5, ext: 'jpg' },
  { key: 'cxjy_1f', name: '潮汐监狱', tag: '1F', group: 'firestorm', minLevel: 2, maxLevel: 4, tileSize: 512, zoom: 3.44, cx: 0.25, cy: 0.219, parent: 'map_cxjy', ext: 'jpg' },
  { key: 'cxjy_2f', name: '潮汐监狱', tag: '2F', group: 'firestorm', minLevel: 2, maxLevel: 4, tileSize: 512, zoom: 3.44, cx: 0.25, cy: 0.219, parent: 'map_cxjy', ext: 'jpg' },
  { key: 'cxjy_3f', name: '潮汐监狱', tag: '3F', group: 'firestorm', minLevel: 2, maxLevel: 4, tileSize: 512, zoom: 3.85, cx: 0.281, cy: 0.188, parent: 'map_cxjy', ext: 'jpg' },
  { key: 'cxjy_4f', name: '潮汐监狱', tag: '4F', group: 'firestorm', minLevel: 2, maxLevel: 4, tileSize: 512, zoom: 4.44, cx: 0.25, cy: 0.219, parent: 'map_cxjy', ext: 'jpg' }
]

/**
 * 注意：图层 name/tag 与分组 title 是游戏内地图与区域的**专有名词**，
 * 按「品牌名与专有名词不翻译」的约定在四种语言下保持原文，
 * 因此这里不做 i18n 键化；界面框架文字（HUD、按钮、提示）已在 pages.df.* 中多语言化。
 */
/** 把图层按「主图 + 子楼层」分组；数据是静态的，结果可安全缓存。 */
export function buildMapGroups(layers: MapLayer[] = DF_LAYERS): MapGroup[] {
  const groups: MapGroup[] = [
    { key: 'firestorm', title: '烽火地带', rows: [] },
    { key: 'war', title: '全面战场', rows: [] }
  ]
  const heads = new Map<string, MapRow>()

  for (const item of layers) {
    const target = groups.find(group => group.key === item.group) ?? groups[0]!
    if (item.parent) continue
    const row: MapRow = { head: item, subs: [] }
    heads.set(item.key, row)
    target.rows.push(row)
  }

  for (const item of layers) {
    if (!item.parent) continue
    const parentRow = heads.get(item.parent)
    if (parentRow) parentRow.subs.push(item)
  }

  return groups.filter(group => group.rows.length > 0)
}

export const DF_MAP_GROUPS = buildMapGroups()
