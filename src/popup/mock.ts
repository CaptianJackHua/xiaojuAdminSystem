export type PopupType = 'firmware_upgrade' | 'app_update' | 'announcement' | 'ad_recommend'
export type PopupTrigger = 'app_start' | 'home_enter' | 'device_connected'
export type PopupButtonAction = 'close' | 'detail' | 'upgrade' | 'later' | 'never'
export type PopupEventAction = 'show' | 'click' | 'close' | 'later' | 'never'
export type JumpType = 'none' | 'h5' | 'product' | 'detail'

export interface ShowCondition {
  triggers: PopupTrigger[]
  app_version_min: string
  app_version_max: string
  firmware_version_min: string
  firmware_version_max: string
  device_models: string[]
  car_models: string[]
  terminal_types: string[]
  terminal_serial_numbers: string[]
  vins: string[]
  user_tags: string[]
  user_groups: string[]
}

export interface PopupButton {
  action: PopupButtonAction
  label: string
}

export interface JumpInfo {
  type: JumpType
  url: string
}

export interface ExtraInfo {
  target_version: string
  package_size: string
  download_url: string
  force_upgrade: boolean
  ad_slot: string
}

export type PopupLimitMode = 'always' | 'once' | 'daily' | 'interval'

export interface LimitRule {
  mode?: PopupLimitMode
  cooldown_minutes: number
  daily_limit: number
}

export interface PopupNotice {
  id: string
  title: string
  content: string
  cover_img: string
  type: PopupType
  priority: number
  status: 0 | 1
  start_time: string
  end_time: string
  show_condition: ShowCondition
  button_list: PopupButton[]
  jump_info: JumpInfo
  extra_info: ExtraInfo
  limit_rule: LimitRule
  created_at: string
  updated_at: string
}

export interface PopupEvent {
  id: string
  popup_id: string
  user_id: string
  action: PopupEventAction
  trigger: PopupTrigger
  button_action?: PopupButtonAction
  created_at: string
}

export interface PopupUserState {
  popup_id: string
  user_id: string
  viewed: boolean
  clicked: boolean
  closed: boolean
  never: boolean
  last_show_at: string
  show_count_by_day: Record<string, number>
}

export interface PopupContext {
  user_id: string
  trigger: PopupTrigger
  app_version: string
  firmware_version: string
  device_model: string
  car_model: string
  terminal_type: string
  terminal_serial_number: string
  vin: string
  user_tags: string[]
  user_groups: string[]
  now?: number
}

export const POPUP_TYPE_LABELS: Record<PopupType, string> = {
  firmware_upgrade: '固件升级',
  app_update: 'APP 更新',
  announcement: '功能公告',
  ad_recommend: '广告推荐'
}

export const POPUP_TRIGGER_LABELS: Record<PopupTrigger, string> = {
  app_start: 'APP 启动',
  home_enter: '进入首页',
  device_connected: '设备连接成功'
}

export const POPUP_BUTTON_LABELS: Record<PopupButtonAction, string> = {
  close: '仅关闭',
  detail: '查看详情',
  upgrade: '立即升级',
  later: '稍后提醒',
  never: '不再提醒'
}

export const POPUP_EVENT_LABELS: Record<PopupEventAction, string> = {
  show: '弹出',
  click: '点击',
  close: '关闭',
  later: '稍后提醒',
  never: '不再提醒'
}

export const DEFAULT_PRIORITIES: Record<PopupType, number> = {
  firmware_upgrade: 10,
  app_update: 8,
  announcement: 6,
  ad_recommend: 4
}

function pad(value: number) {
  return String(value).padStart(2, '0')
}

export function formatDateTime(value: number | Date = Date.now()) {
  const date = value instanceof Date ? value : new Date(value)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

export function parseTime(value: string) {
  if (!value) return 0
  const time = new Date(value.replace(' ', 'T')).getTime()
  return Number.isNaN(time) ? 0 : time
}

export function dayKey(value: number | string = Date.now()) {
  const time = typeof value === 'string' ? parseTime(value) : value
  const date = new Date(time)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function splitValues(value: string | string[]) {
  const values = Array.isArray(value) ? value : value.split(/[,，\n]/)
  return values.map((item) => item.trim()).filter(Boolean)
}

export function createEmptyPopup(type: PopupType = 'announcement'): PopupNotice {
  const now = Date.now()
  return {
    id: '',
    title: '',
    content: '',
    cover_img: '',
    type,
    priority: DEFAULT_PRIORITIES[type],
    status: 0,
    start_time: formatDateTime(now),
    end_time: formatDateTime(now + 30 * 24 * 60 * 60 * 1000),
    show_condition: {
      triggers: ['home_enter'],
      app_version_min: '',
      app_version_max: '',
      firmware_version_min: '',
      firmware_version_max: '',
      device_models: [],
      car_models: [],
      terminal_types: [],
      terminal_serial_numbers: [],
      vins: [],
      user_tags: [],
      user_groups: []
    },
    button_list: [{ action: 'detail', label: '查看详情' }, { action: 'close', label: '仅关闭' }],
    jump_info: { type: 'detail', url: '' },
    extra_info: { target_version: '', package_size: '', download_url: '', force_upgrade: false, ad_slot: '' },
    limit_rule: { mode: 'daily', cooldown_minutes: 0, daily_limit: 1 },
    created_at: formatDateTime(now),
    updated_at: formatDateTime(now)
  }
}

export function createMockPopups(): PopupNotice[] {
  const now = Date.now()
  const start = formatDateTime(now - 24 * 60 * 60 * 1000)
  const end = formatDateTime(now + 365 * 24 * 60 * 60 * 1000)
  const base = createEmptyPopup()
  return [
    {
      ...base,
      id: 'PN-FW-001',
      title: '控制器固件 V2.4.0 升级',
      content: '优化动力输出与蓝牙连接稳定性，升级过程约 3 分钟，请保持车辆静止且电量充足。',
      type: 'firmware_upgrade',
      priority: 10,
      status: 1,
      start_time: start,
      end_time: end,
      show_condition: { ...base.show_condition, triggers: ['device_connected'], firmware_version_max: '2.3.9', device_models: ['LJ-A2', 'LJ-S3'] },
      button_list: [{ action: 'upgrade', label: '立即升级' }, { action: 'later', label: '稍后提醒' }],
      jump_info: { type: 'none', url: '' },
      extra_info: { ...base.extra_info, target_version: '2.4.0', package_size: '18.6 MB', download_url: 'https://example.com/firmware/2.4.0.bin', force_upgrade: false },
      limit_rule: { cooldown_minutes: 60, daily_limit: 3 },
      created_at: formatDateTime(now - 5 * 24 * 60 * 60 * 1000),
      updated_at: formatDateTime(now - 60 * 60 * 1000)
    },
    {
      ...base,
      id: 'PN-APP-001',
      title: '小驹 GO 3.8.0 全新上线',
      content: '新增骑行数据周报与车辆健康检测，建议更新至最新版本获得完整体验。',
      type: 'app_update',
      priority: 8,
      status: 1,
      start_time: start,
      end_time: end,
      show_condition: { ...base.show_condition, triggers: ['app_start'], app_version_max: '3.7.9' },
      button_list: [{ action: 'upgrade', label: '立即更新' }, { action: 'later', label: '稍后提醒' }, { action: 'never', label: '不再提醒' }],
      jump_info: { type: 'h5', url: 'https://example.com/app/download' },
      extra_info: { ...base.extra_info, target_version: '3.8.0', package_size: '86.2 MB', download_url: 'https://example.com/app/3.8.0' },
      limit_rule: { cooldown_minutes: 360, daily_limit: 2 },
      created_at: formatDateTime(now - 4 * 24 * 60 * 60 * 1000),
      updated_at: formatDateTime(now - 2 * 60 * 60 * 1000)
    },
    {
      ...base,
      id: 'PN-NOTICE-001',
      title: '骑行周报功能上线',
      content: '每周一自动生成骑行里程、时长与减排报告，在「我的－骑行周报」中查看。',
      cover_img: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=modern%20electric%20scooter%20weekly%20cycling%20report%20mobile%20app%20banner%2C%20clean%20blue%20gradient%2C%20realistic%20product%20photography%2C%20no%20text&image_size=landscape_4_3',
      type: 'announcement',
      priority: 6,
      status: 1,
      start_time: start,
      end_time: end,
      show_condition: { ...base.show_condition, triggers: ['home_enter'], user_groups: ['正式用户', '内测用户'] },
      button_list: [{ action: 'detail', label: '查看功能介绍' }, { action: 'close', label: '知道了' }],
      jump_info: { type: 'detail', url: 'https://example.com/guide/weekly-report' },
      limit_rule: { cooldown_minutes: 720, daily_limit: 1 },
      created_at: formatDateTime(now - 3 * 24 * 60 * 60 * 1000),
      updated_at: formatDateTime(now - 3 * 60 * 60 * 1000)
    },
    {
      ...base,
      id: 'PN-AD-001',
      title: '冬季骑行装备焕新',
      content: '精选防风手套与骑行护具，会员可享限时组合优惠。',
      cover_img: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=premium%20winter%20cycling%20gloves%20and%20protective%20gear%20product%20banner%2C%20warm%20studio%20lighting%2C%20realistic%20commercial%20photography%2C%20no%20text&image_size=landscape_4_3',
      type: 'ad_recommend',
      priority: 4,
      status: 1,
      start_time: start,
      end_time: end,
      show_condition: { ...base.show_condition, triggers: ['home_enter'], car_models: ['c-m1', 'c-m3'], terminal_types: ['车机', '仪表'] },
      button_list: [{ action: 'detail', label: '去看看' }, { action: 'never', label: '不再提醒' }, { action: 'close', label: '关闭' }],
      jump_info: { type: 'product', url: 'https://example.com/mall/winter-kit' },
      extra_info: { ...base.extra_info, ad_slot: 'home_popup_winter' },
      limit_rule: { cooldown_minutes: 1440, daily_limit: 1 },
      created_at: formatDateTime(now - 2 * 24 * 60 * 60 * 1000),
      updated_at: formatDateTime(now - 4 * 60 * 60 * 1000)
    }
  ]
}
