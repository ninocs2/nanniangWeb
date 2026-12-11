import {
  Archive,
  BookOpen,
  Camera,
  Landmark,
  Music4,
  Sparkles,
  Theater,
  UsersRound
} from 'lucide-vue-next'
import type { Component } from 'vue'

/**
 * 人物志分类的「代表符号」到图标的映射。
 *
 * 后端只存 lucide 图标名后缀（例如 `sparkles`），这里显式映射成组件，
 * 避免使用动态图标名触发运行时的图标数据加载；未知值统一回退到地标图标，
 * 保证任何分类都能渲染出稳定的视觉符号。
 */
const PEOPLE_EMBLEM_ICONS: Record<string, Component> = {
  'sparkles': Sparkles,
  'theater': Theater,
  'camera': Camera,
  'users-round': UsersRound,
  'archive': Archive,
  'book-open': BookOpen,
  'music-4': Music4
}

export function peopleEmblemIcon(emblem: string | null | undefined): Component {
  const key = (emblem ?? '').trim().toLowerCase()
  return PEOPLE_EMBLEM_ICONS[key] ?? Landmark
}
