/**
 * 简体中文语言包（默认语言，URL 不带前缀）。
 *
 * 翻译按业务模块拆分到 `locales/zh-CN/*.json`，此文件只负责聚合，
 * 新增语言或新增模块时只需要改这里的 import 列表，页面无需改动。
 */
import auth from './auth.json'
import category from './category.json'
import circles from './circles.json'
import common from './common.json'
import content from './content.json'
import discover from './discover.json'
import dynamics from './dynamics.json'
import error from './error.json'
import footer from './footer.json'
import landing from './landing.json'
import locale from './locale.json'
import map from './map.json'
import message from './message.json'
import misc from './misc.json'
import navigation from './navigation.json'
import notifications from './notifications.json'
import pages from './pages.json'
import people from './people.json'
import profile from './profile.json'
import seo from './seo.json'
import settings from './settings.json'
import space from './space.json'

export default {
  auth,
  category,
  circles,
  common,
  content,
  discover,
  dynamics,
  error,
  footer,
  landing,
  locale,
  map,
  message,
  misc,
  navigation,
  notifications,
  pages,
  people,
  profile,
  seo,
  settings,
  space
}
