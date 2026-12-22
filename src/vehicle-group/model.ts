import { createFeatureCategories, featureKey, type Category, type FeatureOption } from '@/app-feature/catalog'

export interface VehicleTerminal {
  id: string
  name: string
  model: string
  imei: string
}

export interface VehicleImage {
  id: string
  color: string
  size: VehicleImageSize
  name: string
  url: string
  updated_at: string
}

export type VehicleImageSize = 'single' | 'large' | 'medium' | 'small'

export type VehicleImageMode = 'single' | 'multi'

export const VEHICLE_COLORS = ['曜石黑', '珍珠白', '星空灰', '青柠绿', '熔岩橙']

export const IMAGE_SIZE_OPTIONS: Array<{ value: VehicleImageSize; label: string; spec: string }> = [
  { value: 'single', label: '单图', spec: '800 × 450' },
  { value: 'large', label: '大图', spec: '1920 × 1080' },
  { value: 'medium', label: '中图', spec: '960 × 540' },
  { value: 'small', label: '小图', spec: '320 × 180' }
]

// 默认单图模式：每个颜色只维护 1 张通用图；复杂场景可切换为大中小三图
export const IMAGE_MODE_SIZES: Record<VehicleImageMode, VehicleImageSize[]> = {
  single: ['single'],
  multi: ['large', 'medium', 'small']
}

export const IMAGE_MODE_OPTIONS: Array<{ value: VehicleImageMode; label: string; desc: string }> = [
  { value: 'single', label: '单图模式', desc: '每个颜色维护 1 张通用图片，适用于绝大多数车型' },
  { value: 'multi', label: '分尺寸模式', desc: '同一颜色维护大图 / 中图 / 小图，适配复杂展示场景' }
]

export interface VehicleGroup {
  id: string
  name: string
  remark: string
  is_default: boolean
  enabled: boolean
  created_at: string
  updated_at: string
  images: VehicleImage[]
  image_modes: Record<string, VehicleImageMode>
  colors: string[]
}

export interface Vehicle {
  id: string
  name: string
  brand: string
  series: string
  color: string
  product_name: string
  model_code: string
  anti_fake_code: string
  battery_type: string
  battery_spec: string
  created_at: string
  terminals: VehicleTerminal[]
  group_id: string
  independent: boolean
  images: VehicleImage[]
  feature_values: Record<string, TemplateValue>
  image_mode?: VehicleImageMode
  image_colors: string[]
}

export interface TemplateValue {
  owner_shown: boolean
  guest_shown: boolean
  options?: FeatureOption[]
}

export interface GroupTemplate {
  group_id: string
  values: Record<string, TemplateValue>
  updated_at: string
}

export interface VehicleGroupState {
  groups: VehicleGroup[]
  vehicles: Vehicle[]
  templates: GroupTemplate[]
}

export function formatGroupTime(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function defaultTemplateValues(): Record<string, TemplateValue> {
  const values: Record<string, TemplateValue> = {}
  createFeatureCategories().forEach((category) => {
    category.features.forEach((feature, index) => {
      values[featureKey(category.id, index)] = {
        owner_shown: feature.ownerShown,
        guest_shown: feature.guestShown,
        options: feature.options ? feature.options.map((option) => ({ ...option })) : undefined
      }
    })
  })
  return values
}

export function mergeTemplateValues(values: Record<string, TemplateValue> | undefined) {
  return { ...defaultTemplateValues(), ...(values || {}) }
}

export const VEHICLE_TOTAL = 714

const GROUPS: Array<Pick<VehicleGroup, 'id' | 'name' | 'remark' | 'is_default'>> = [
  {
    id: 'VG-TUN',
    name: '绿豚轻享组',
    remark: '小精灵、麒麟等绿豚系列轻享车型，按车型勾选归组',
    is_default: false
  },
  {
    id: 'VG-LEX',
    name: '乐享车型组',
    remark: '乐享系列车型统一 APP 功能模板',
    is_default: false
  },
  {
    id: 'VG-DEFAULT',
    name: '默认车型组',
    remark: '未匹配到分组规则的车型自动进入此组，套用全局默认模板',
    is_default: true
  }
]

const VEHICLE_NAMES = [
  '小精灵轻享版S',
  '小精灵X默认',
  '小精灵(S8)',
  '麒麟轻享版',
  '暴风轻享版',
  '乐享轻享版',
  '乐享轻享版（加长）',
  '乐享轻享版（家庭定制）',
  '乐享轻享版（长少快电）'
]

const SERIES = ['绿豚系列', '麒麟系列', '乐享系列']
const MODEL_CODES = ['TDT2549Z', 'TDT2549Z-1', 'TDT2549Z-2', 'TDT2650Z', 'TDT2552Z', 'TDT2553Z']
const BATTERY_TYPES = ['铅酸', '锂电']
const BATTERY_SPECS = ['48V20Ah', '60V20Ah', '60V32Ah', '72V20Ah']
const TERMINAL_MODELS = ['T-Box-M1', 'T-Box-M2', 'Meter-B2', 'Meter-C1']

function pad(value: number, length = 3) {
  return String(value).padStart(length, '0')
}

function createTerminals(index: number): VehicleTerminal[] {
  const primary: VehicleTerminal = {
    id: `T-${pad(index, 4)}-A`,
    name: '中控终端',
    model: TERMINAL_MODELS[index % 2],
    imei: `8611120${pad(index, 6)}1`
  }
  // 约 1/3 车型同时配备仪表终端，用于展示单终端 / 双终端差异
  if (index % 3 === 0) {
    return [
      primary,
      {
        id: `T-${pad(index, 4)}-B`,
        name: '仪表终端',
        model: TERMINAL_MODELS[2 + (index % 2)],
        imei: `8611120${pad(index, 6)}2`
      }
    ]
  }
  return [primary]
}

const COLOR_STYLES: Record<string, { bg: string; fg: string }> = {
  曜石黑: { bg: '#1f1f1f', fg: '#ffffff' },
  珍珠白: { bg: '#f2f2f2', fg: '#8c8c8c' },
  星空灰: { bg: '#5a5a5a', fg: '#ffffff' },
  青柠绿: { bg: '#f6ffed', fg: '#52c41a' },
  熔岩橙: { bg: '#fff2e8', fg: '#fa541c' }
}

const SIZE_DIMENSIONS: Record<VehicleImageSize, { width: number; height: number }> = {
  single: { width: 800, height: 450 },
  large: { width: 1920, height: 1080 },
  medium: { width: 960, height: 540 },
  small: { width: 320, height: 180 }
}

export function imageSizeLabel(size: VehicleImageSize) {
  return IMAGE_SIZE_OPTIONS.find((item) => item.value === size)?.label || size
}

export function createGroupImage(
  color: string,
  size: VehicleImageSize,
  id = `IMG-${Date.now()}-${Math.floor(Math.random() * 1000)}`
): VehicleImage {
  const style = COLOR_STYLES[color] || { bg: '#f5f5f5', fg: '#595959' }
  const { width, height } = SIZE_DIMENSIONS[size]
  const bodyY = Math.round(height * 0.52)
  const bodyH = Math.round(height * 0.2)
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<rect width="${width}" height="${height}" fill="${style.bg}"/>` +
    `<rect x="${Math.round(width * 0.18)}" y="${bodyY}" width="${Math.round(width * 0.64)}" height="${bodyH}" rx="${Math.round(bodyH / 2)}" fill="${style.fg}" opacity="0.2"/>` +
    `<text x="${Math.round(width / 2)}" y="${Math.round(height * 0.42)}" text-anchor="middle" font-size="${Math.round(height * 0.11)}" fill="${style.fg}" font-family="Arial, sans-serif">${color}</text>` +
    `<text x="${Math.round(width / 2)}" y="${Math.round(height * 0.86)}" text-anchor="middle" font-size="${Math.round(height * 0.07)}" fill="${style.fg}" opacity="0.7" font-family="Arial, sans-serif">${imageSizeLabel(size)} ${width}×${height}</text>` +
    `</svg>`
  return {
    id,
    color,
    size,
    name: `${color} · ${imageSizeLabel(size)}`,
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    updated_at: formatGroupTime()
  }
}

// 演示数据：默认单图，个别颜色切换为大中小分尺寸；故意留几处缺图用于展示待补充状态
const MOCK_GROUP_IMAGES: Record<string, Array<{ color: string; mode: VehicleImageMode; sizes?: VehicleImageSize[] }>> = {
  'VG-TUN': [
    { color: '曜石黑', mode: 'multi' },
    { color: '珍珠白', mode: 'single' },
    { color: '青柠绿', mode: 'single', sizes: [] }
  ],
  'VG-LEX': [
    { color: '曜石黑', mode: 'single' },
    { color: '星空灰', mode: 'single', sizes: [] }
  ],
  'VG-DEFAULT': [
    { color: '曜石黑', mode: 'single' },
    { color: '珍珠白', mode: 'single' },
    { color: '星空灰', mode: 'multi' },
    { color: '青柠绿', mode: 'single' },
    { color: '熔岩橙', mode: 'single', sizes: [] }
  ]
}

function createMockGroupImageData(groupId: string) {
  const plan = MOCK_GROUP_IMAGES[groupId] || []
  const images: VehicleImage[] = []
  const image_modes: Record<string, VehicleImageMode> = {}
  plan.forEach((item, colorIndex) => {
    image_modes[item.color] = item.mode
    const sizes = item.sizes === undefined ? IMAGE_MODE_SIZES[item.mode] : item.sizes
    sizes.forEach((size, sizeIndex) => {
      images.push(createGroupImage(item.color, size, `IMG-${groupId.replace('VG-', '')}-${colorIndex + 1}-${sizeIndex + 1}`))
    })
  })
  return { images, image_modes }
}

function groupIdFor(index: number) {
  if (index >= VEHICLE_TOTAL - 12) return ''
  if (index < 321) return 'VG-TUN'
  if (index < 535) return 'VG-LEX'
  return 'VG-DEFAULT'
}

function createInitialVehicles(): Vehicle[] {
  return Array.from({ length: VEHICLE_TOTAL }, (_, i) => {
    const index = i + 1
    const name = VEHICLE_NAMES[i % VEHICLE_NAMES.length]
    const color = VEHICLE_COLORS[i % VEHICLE_COLORS.length]
    return {
      id: `V-${pad(index, 4)}`,
      name,
      brand: '绿驹',
      series: name.startsWith('乐享') ? '乐享系列' : SERIES[i % SERIES.length],
      product_name: '电动自行车',
      model_code: `${MODEL_CODES[i % MODEL_CODES.length]}`,
      anti_fake_code: `A1651642532${pad(4900 + i, 4)}`,
      battery_type: BATTERY_TYPES[i % BATTERY_TYPES.length],
      battery_spec: BATTERY_SPECS[i % BATTERY_SPECS.length],
      created_at: `2026-11-${pad((i % 19) + 11, 2)} ${pad((i % 12) + 8, 2)}:${pad((i * 7) % 60, 2)}:${pad((i * 13) % 60, 2)}`,
      terminals: createTerminals(index),
      color,
      group_id: groupIdFor(i),
      independent: false,
      images: [],
      feature_values: {},
      image_colors: [color]
    }
  })
}

const NOW = formatGroupTime()

export function createMockGroups(): VehicleGroup[] {
  return GROUPS.map((group) => {
    const imageData = createMockGroupImageData(group.id)
    return {
      ...group,
      enabled: true,
      created_at: '2026-09-01 10:00',
      updated_at: NOW,
      images: imageData.images,
      image_modes: imageData.image_modes,
      colors: [...VEHICLE_COLORS]
    }
  })
}

export function createMockVehicles(): Vehicle[] {
  return createInitialVehicles()
}

export function createMockTemplates(): GroupTemplate[] {
  const templates: GroupTemplate[] = GROUPS.map((group) => ({
    group_id: group.id,
    values: defaultTemplateValues(),
    updated_at: NOW
  }))

  // 绿豚轻享组做少量差异化，体现组模板独立维护
  const tun = templates.find((item) => item.group_id === 'VG-TUN')
  if (tun) {
    tun.values['vehicle-5'] = { owner_shown: false, guest_shown: false }
    tun.values['vehicle-6'] = { owner_shown: false, guest_shown: false }
    tun.values['mode-10'] = { owner_shown: false, guest_shown: false }
  }
  return templates
}

export function createEmptyGroup(): VehicleGroup {
  return {
    id: '',
    name: '',
    remark: '',
    is_default: false,
    enabled: true,
    created_at: '',
    updated_at: '',
    images: [],
    image_modes: {},
    colors: []
  }
}

export function groupFeatureCategories(): Category[] {
  return createFeatureCategories()
}

export function terminalSummary(vehicle: Vehicle) {
  if (!vehicle.terminals.length) return '无终端'
  return vehicle.terminals.map((terminal) => `${terminal.name} ${terminal.model}`).join(' / ')
}

export function terminalCountText(vehicle: Vehicle) {
  return `${vehicle.terminals.length} 个终端`
}
