import { reactive, watch } from 'vue'
import {
  createMockPopups, dayKey, formatDateTime, parseTime,
  PopupContext, PopupEvent, PopupEventAction, PopupNotice, PopupUserState
} from './mock'

const STORAGE_KEY = 'xj-popup-demo-v1'

export interface PopupState {
  popups: PopupNotice[]
  events: PopupEvent[]
  userStates: PopupUserState[]
}

export interface ShowCheck {
  ok: boolean
  reason: string
}

function createInitialState(): PopupState {
  return { popups: createMockPopups(), events: [], userStates: [] }
}

function normalizePopup(popup: PopupNotice): PopupNotice {
  const condition = popup.show_condition
  popup.show_condition = {
    ...condition,
    triggers: Array.isArray(condition.triggers) ? condition.triggers : [],
    device_models: Array.isArray(condition.device_models) ? condition.device_models : [],
    car_models: Array.isArray(condition.car_models) ? condition.car_models : [],
    terminal_types: Array.isArray(condition.terminal_types) ? condition.terminal_types : [],
    terminal_serial_numbers: Array.isArray(condition.terminal_serial_numbers) ? condition.terminal_serial_numbers : [],
    vins: Array.isArray(condition.vins) ? condition.vins : [],
    user_tags: Array.isArray(condition.user_tags) ? condition.user_tags : [],
    user_groups: Array.isArray(condition.user_groups) ? condition.user_groups : []
  }
  return popup
}

function loadState(): PopupState {
  try {
    const cached = uni.getStorageSync(STORAGE_KEY)
    if (cached) {
      const parsed = typeof cached === 'string' ? JSON.parse(cached) : cached
      if (parsed?.popups && parsed?.events && parsed?.userStates) {
        return { ...parsed, popups: parsed.popups.map((popup: PopupNotice) => normalizePopup(popup)) }
      }
    }
  } catch { /* 缓存异常时使用初始数据 */ }
  return createInitialState()
}

export const popupState = reactive<PopupState>(loadState())

watch(popupState, (value) => {
  try { uni.setStorageSync(STORAGE_KEY, JSON.stringify(value)) } catch { /* 忽略存储失败 */ }
}, { deep: true })

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export function getPopup(id: string) {
  return popupState.popups.find((item) => item.id === id)
}

export function savePopup(draft: PopupNotice) {
  const value = clone(draft)
  const now = formatDateTime()
  if (!value.id) {
    value.id = `PN-${Date.now()}`
    value.created_at = now
  }
  value.updated_at = now
  const index = popupState.popups.findIndex((item) => item.id === value.id)
  if (index === -1) popupState.popups.push(value)
  else popupState.popups[index] = value
  return value.id
}

export function togglePopupStatus(id: string) {
  const popup = getPopup(id)
  if (!popup) return
  popup.status = popup.status === 1 ? 0 : 1
  popup.updated_at = formatDateTime()
}

export function getUserState(popupId: string, userId: string) {
  return popupState.userStates.find((item) => item.popup_id === popupId && item.user_id === userId)
}

function ensureUserState(popupId: string, userId: string) {
  let state = getUserState(popupId, userId)
  if (!state) {
    state = {
      popup_id: popupId,
      user_id: userId,
      viewed: false,
      clicked: false,
      closed: false,
      never: false,
      last_show_at: '',
      show_count_by_day: {}
    }
    popupState.userStates.push(state)
  }
  if (!state.show_count_by_day) state.show_count_by_day = {}
  return state
}

export function compareVersions(left: string, right: string) {
  if (!left && !right) return 0
  const a = left.split('.').map((part) => Number.parseInt(part, 10) || 0)
  const b = right.split('.').map((part) => Number.parseInt(part, 10) || 0)
  const length = Math.max(a.length, b.length)
  for (let index = 0; index < length; index += 1) {
    const diff = (a[index] || 0) - (b[index] || 0)
    if (diff !== 0) return diff > 0 ? 1 : -1
  }
  return 0
}

function inVersionRange(version: string, min: string, max: string) {
  if (!version) return !min && !max
  if (min && compareVersions(version, min) < 0) return false
  if (max && compareVersions(version, max) > 0) return false
  return true
}

function hasIntersection(required: string[], actual: string[]) {
  return !required.length || required.some((item) => actual.includes(item))
}

export function canShow(popup: PopupNotice, context: PopupContext): ShowCheck {
  const now = context.now ?? Date.now()
  if (popup.status !== 1) return { ok: false, reason: '弹窗未上线' }
  if (parseTime(popup.start_time) > now) return { ok: false, reason: '尚未到生效时间' }
  if (parseTime(popup.end_time) < now) return { ok: false, reason: '弹窗已过期' }
  if (!popup.show_condition.triggers.includes(context.trigger)) return { ok: false, reason: '当前触发时机不匹配' }
  if (!inVersionRange(context.app_version, popup.show_condition.app_version_min, popup.show_condition.app_version_max)) {
    return { ok: false, reason: 'APP 版本不在下发范围' }
  }
  if (popup.type === 'firmware_upgrade' && !inVersionRange(context.firmware_version, popup.show_condition.firmware_version_min, popup.show_condition.firmware_version_max)) {
    return { ok: false, reason: '固件版本不在下发范围' }
  }
  if (popup.show_condition.device_models.length && !popup.show_condition.device_models.includes(context.device_model)) {
    return { ok: false, reason: '设备型号不在下发范围' }
  }
  if (popup.show_condition.car_models.length) {
    if (!popup.show_condition.car_models.includes(context.car_model)) return { ok: false, reason: '车型不在下发范围' }
  } else if (popup.show_condition.terminal_types.length) {
    if (!popup.show_condition.terminal_types.includes(context.terminal_type)) return { ok: false, reason: '终端类型不在下发范围' }
  } else if (popup.show_condition.terminal_serial_numbers.length) {
    if (!popup.show_condition.terminal_serial_numbers.includes(context.terminal_serial_number)) return { ok: false, reason: '终端序列号不在下发范围' }
  } else if (popup.show_condition.vins.length) {
    if (!popup.show_condition.vins.includes(context.vin)) return { ok: false, reason: '车架号不在下发范围' }
  }
  if (!hasIntersection(popup.show_condition.user_groups, context.user_groups)) return { ok: false, reason: '用户分组不匹配' }

  const state = getUserState(popup.id, context.user_id)
  if (state?.never) return { ok: false, reason: '该用户已选择不再提醒' }
  const mode = popup.limit_rule.mode
  if (mode === 'always') return { ok: true, reason: '符合全部展示条件' }
  if (mode === 'once') {
    return state?.viewed
      ? { ok: false, reason: '该用户已展示过一次' }
      : { ok: true, reason: '符合全部展示条件' }
  }

  const cooldown = Math.max(0, Number(popup.limit_rule.cooldown_minutes) || 0)
  if (mode !== 'daily' && state?.last_show_at && cooldown > 0) {
    const elapsed = now - parseTime(state.last_show_at)
    if (elapsed < cooldown * 60 * 1000) {
      const remaining = Math.ceil((cooldown * 60 * 1000 - elapsed) / 60000)
      return { ok: false, reason: `冷却中，约 ${remaining} 分钟后可再次展示` }
    }
  }
  const dailyLimit = Math.max(0, Number(popup.limit_rule.daily_limit) || 0)
  if (mode !== 'interval' && dailyLimit > 0 && (state?.show_count_by_day?.[dayKey(now)] || 0) >= dailyLimit) {
    return { ok: false, reason: `已达到每日最多 ${dailyLimit} 次` }
  }
  return { ok: true, reason: '符合全部展示条件' }
}

export function selectPopup(context: PopupContext, candidates: PopupNotice[] = popupState.popups) {
  return candidates
    .filter((popup) => canShow(popup, context).ok)
    .slice()
    .sort((a, b) => b.priority - a.priority || parseTime(b.updated_at) - parseTime(a.updated_at))[0]
}

export function track(
  popup: PopupNotice,
  context: PopupContext,
  action: PopupEventAction,
  buttonAction?: PopupEvent['button_action']
) {
  const now = Date.now()
  const createdAt = formatDateTime(now)
  popupState.events.unshift({
    id: `PE-${now}-${Math.random().toString(36).slice(2, 7)}`,
    popup_id: popup.id,
    user_id: context.user_id,
    action,
    trigger: context.trigger,
    button_action: buttonAction,
    created_at: createdAt
  })
  const state = ensureUserState(popup.id, context.user_id)
  if (action === 'show') {
    state.viewed = true
    state.last_show_at = createdAt
    const key = dayKey(now)
    state.show_count_by_day[key] = (state.show_count_by_day[key] || 0) + 1
  } else if (action === 'click') state.clicked = true
  else if (action === 'close') state.closed = true
  else if (action === 'never') state.never = true
}

export function resetPopupDemo() {
  Object.assign(popupState, createInitialState())
}
