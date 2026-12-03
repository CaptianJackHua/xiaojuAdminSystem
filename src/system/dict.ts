import { computed, reactive, watch } from 'vue'
import { hasPermission } from './auth'

const DICT_STORAGE_KEY = 'xj-system-dict-v1'

export interface DictType {
  code: string
  name: string
  builtIn: boolean
  extensible: boolean
  enabled: boolean
}

export interface DictItem {
  id: string
  typeCode: string
  value: string
  label: string
  sort: number
  enabled: boolean
  builtIn: boolean
  extra: Record<string, string>
}

interface DictData {
  types: DictType[]
  items: DictItem[]
}

export interface ActionResult {
  ok: boolean
  message: string
}

function createInitialDict(): DictData {
  const types: DictType[] = [
    { code: 'theme_type', name: '主题类型', builtIn: true, extensible: true, enabled: true },
    { code: 'theme_platform', name: '主题平台', builtIn: true, extensible: false, enabled: true },
    { code: 'car_model', name: '车型', builtIn: true, extensible: true, enabled: true },
    { code: 'terminal', name: '终端', builtIn: true, extensible: true, enabled: true },
    { code: 'popup_type', name: '弹窗类型', builtIn: true, extensible: false, enabled: true },
    { code: 'popup_trigger', name: '弹窗触发时机', builtIn: true, extensible: false, enabled: true },
    { code: 'popup_button', name: '弹窗按钮动作', builtIn: true, extensible: false, enabled: true },
    { code: 'popup_jump', name: '弹窗跳转类型', builtIn: true, extensible: false, enabled: true },
    { code: 'user_tag', name: '用户标签', builtIn: true, extensible: true, enabled: true },
    { code: 'user_group', name: '用户分组', builtIn: true, extensible: true, enabled: true }
  ]
  const rows: Array<[string, string, string, Record<string, string>?]> = [
    ['theme_type', '节日', '节日'], ['theme_type', '活动', '活动'], ['theme_type', '季节', '季节'],
    ['theme_type', '日常', '日常'], ['theme_type', '联名', '联名'],
    ['theme_platform', 'ios', 'iOS'], ['theme_platform', 'android', 'Android'], ['theme_platform', 'all', '全平台'],
    ['car_model', 'c-m1', '绿驹 小驹 GO', { year: '2024', tags: '热门,主力' }],
    ['car_model', 'c-m2', '绿驹 极锋 Pro', { year: '2023', tags: '旗舰' }],
    ['car_model', 'c-m3', '绿驹 骑士 S3', { year: '2023', tags: '入门' }],
    ['car_model', 'c-m4', '绿驹 雷霆 X', { year: '2025', tags: '新上市' }],
    ['car_model', 'c-m5', '绿驹 自由者', { year: '2022', tags: '经典' }],
    ['terminal', 't-1', '车机中控屏', { type: '车机' }], ['terminal', 't-2', '智能仪表板', { type: '仪表' }],
    ['terminal', 't-3', '绿驹 GO App', { type: '手机' }], ['terminal', 't-4', '语音音箱', { type: '音箱' }],
    ['popup_type', 'firmware_upgrade', '固件升级'], ['popup_type', 'app_update', 'APP 更新'],
    ['popup_type', 'announcement', '功能公告'], ['popup_type', 'ad_recommend', '广告推荐'],
    ['popup_trigger', 'app_start', 'APP 启动'], ['popup_trigger', 'home_enter', '进入首页'], ['popup_trigger', 'device_connected', '设备连接成功'],
    ['popup_button', 'close', '仅关闭'], ['popup_button', 'detail', '查看详情'], ['popup_button', 'upgrade', '立即升级'],
    ['popup_button', 'later', '稍后提醒'], ['popup_button', 'never', '不再提醒'],
    ['popup_jump', 'none', '不跳转'], ['popup_jump', 'h5', 'H5 页面'], ['popup_jump', 'product', '商品页'], ['popup_jump', 'detail', '详情页'],
    ['user_tag', '骑行爱好者', '骑行爱好者'], ['user_tag', '会员', '会员'], ['user_tag', '新用户', '新用户'], ['user_tag', '高活跃', '高活跃'],
    ['user_group', '正式用户', '正式用户'], ['user_group', '内测用户', '内测用户'], ['user_group', '体验用户', '体验用户'], ['user_group', 'VIP 用户', 'VIP 用户']
  ]
  const counters: Record<string, number> = {}
  const items = rows.map(([typeCode, value, label, extra]) => {
    counters[typeCode] = (counters[typeCode] || 0) + 1
    return {
      id: `dict-${typeCode}-${counters[typeCode]}`,
      typeCode, value, label, sort: counters[typeCode] * 10,
      enabled: true, builtIn: true, extra: extra || {}
    }
  })
  return { types, items }
}

function loadDict(): DictData {
  try {
    const cached = uni.getStorageSync(DICT_STORAGE_KEY)
    if (cached) {
      const parsed = typeof cached === 'string' ? JSON.parse(cached) : cached
      if (parsed?.types && parsed?.items) return parsed
    }
  } catch { /* 缓存异常时恢复初始字典 */ }
  return createInitialDict()
}

export const dictState = reactive<DictData>(loadDict())

watch(dictState, (value) => {
  try { uni.setStorageSync(DICT_STORAGE_KEY, JSON.stringify(value)) } catch { /* 忽略存储失败 */ }
}, { deep: true })

export function getDictItems(typeCode: string, includeDisabled = false) {
  return dictState.items
    .filter((item) => item.typeCode === typeCode && (includeDisabled || item.enabled))
    .slice()
    .sort((a, b) => a.sort - b.sort)
}

export function useDictOptions(typeCode: string) {
  return computed(() => getDictItems(typeCode).map((item) => ({ ...item, text: item.label, name: item.label })))
}

export function getDictLabel(typeCode: string, value: string) {
  return dictState.items.find((item) => item.typeCode === typeCode && item.value === value)?.label || value
}

export function saveDictType(input: Partial<DictType> & { code: string; name: string }): ActionResult {
  if (!hasPermission('system.dict')) return { ok: false, message: '没有字典维护权限' }
  const code = input.code.trim()
  if (!code || !input.name.trim()) return { ok: false, message: '请填写字典编码和名称' }
  const existing = dictState.types.find((item) => item.code === code)
  if (existing) return { ok: false, message: '字典编码已存在' }
  dictState.types.push({ code, name: input.name.trim(), builtIn: false, extensible: true, enabled: true })
  return { ok: true, message: '字典类型已创建' }
}

export function updateDictType(code: string, name: string, enabled: boolean): ActionResult {
  if (!hasPermission('system.dict')) return { ok: false, message: '没有字典维护权限' }
  const type = dictState.types.find((item) => item.code === code)
  if (!type) return { ok: false, message: '字典类型不存在' }
  if (!name.trim()) return { ok: false, message: '请填写字典名称' }
  type.name = name.trim()
  type.enabled = enabled
  return { ok: true, message: '字典类型已更新' }
}

export function saveDictItem(input: Partial<DictItem> & { typeCode: string; value: string; label: string }): ActionResult {
  if (!hasPermission('system.dict')) return { ok: false, message: '没有字典维护权限' }
  const type = dictState.types.find((item) => item.code === input.typeCode)
  if (!type) return { ok: false, message: '字典类型不存在' }
  const existing = input.id ? dictState.items.find((item) => item.id === input.id) : null
  if (!existing && !type.extensible) return { ok: false, message: '该业务枚举不支持新增字典值' }
  if (!input.label.trim()) return { ok: false, message: '请填写显示名称' }
  if (!existing && !input.value.trim()) return { ok: false, message: '请填写字典值' }
  if (dictState.items.some((item) => item.typeCode === input.typeCode && item.value === input.value.trim() && item.id !== input.id)) {
    return { ok: false, message: '同一字典下的字典值不能重复' }
  }
  if (existing) {
    existing.label = input.label.trim()
    existing.sort = Number(input.sort) || 0
    existing.enabled = input.enabled ?? existing.enabled
    existing.extra = { ...(input.extra || {}) }
  } else {
    dictState.items.push({
      id: `dict-${Date.now()}`,
      typeCode: input.typeCode,
      value: input.value.trim(),
      label: input.label.trim(),
      sort: Number(input.sort) || 0,
      enabled: input.enabled ?? true,
      builtIn: false,
      extra: { ...(input.extra || {}) }
    })
  }
  return { ok: true, message: existing ? '字典项已更新' : '字典项已创建' }
}

export function toggleDictItem(id: string): ActionResult {
  if (!hasPermission('system.dict')) return { ok: false, message: '没有字典维护权限' }
  const item = dictState.items.find((entry) => entry.id === id)
  if (!item) return { ok: false, message: '字典项不存在' }
  item.enabled = !item.enabled
  return { ok: true, message: item.enabled ? '字典项已启用' : '字典项已停用，历史数据仍保留原值' }
}
