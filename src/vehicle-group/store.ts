import { computed, reactive, watch } from 'vue'
import {
  createEmptyGroup,
  createGroupImage,
  createMockGroups,
  createMockTemplates,
  createMockVehicles,
  defaultTemplateValues,
  formatGroupTime,
  IMAGE_MODE_SIZES,
  mergeTemplateValues,
  VEHICLE_COLORS,
  type GroupTemplate,
  type TemplateValue,
  type Vehicle,
  type VehicleGroup,
  type VehicleGroupState,
  type VehicleImage,
  type VehicleImageMode,
  type VehicleImageSize
} from './model'

const STORAGE_KEY = 'xj-vehicle-group-demo-v8'

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function normalizeState(parsed: Partial<VehicleGroupState>): VehicleGroupState {
  const groups = Array.isArray(parsed.groups) ? parsed.groups : createMockGroups()
  const vehicles = Array.isArray(parsed.vehicles) ? parsed.vehicles : createMockVehicles()
  const templates = Array.isArray(parsed.templates) ? parsed.templates : createMockTemplates()
  return {
    groups: groups.map((group) => {
      const images = Array.isArray(group.images) ? group.images : []
      const seeded = Array.from(new Set([
        ...(vehicles.filter((vehicle) => vehicle.group_id === group.id && vehicle.color).map((vehicle) => vehicle.color)),
        ...images.map((image) => image.color)
      ]))
      return {
        ...group,
        is_default: !!group.is_default,
        enabled: group.enabled !== false,
        images,
        image_modes: group.image_modes && typeof group.image_modes === 'object' ? group.image_modes : {},
        colors: Array.isArray(group.colors) && group.colors.length ? group.colors : seeded
      }
    }),
    vehicles: vehicles.map((vehicle) => ({
      ...vehicle,
      terminals: Array.isArray(vehicle.terminals) ? vehicle.terminals : [],
      color: typeof vehicle.color === 'string' && vehicle.color ? vehicle.color : VEHICLE_COLORS[0],
      group_id: typeof vehicle.group_id === 'string' ? vehicle.group_id : '',
      independent: !!vehicle.independent,
      images: Array.isArray(vehicle.images) ? vehicle.images : [],
      feature_values: vehicle.feature_values && typeof vehicle.feature_values === 'object' ? vehicle.feature_values : {},
      image_mode: vehicle.image_mode === 'single' || vehicle.image_mode === 'multi' ? vehicle.image_mode : undefined,
      image_colors: Array.isArray(vehicle.image_colors) && vehicle.image_colors.length
        ? vehicle.image_colors
        : (typeof vehicle.color === 'string' && vehicle.color ? [vehicle.color] : [])
    })),
    templates: groups.map((group) => {
      const template = templates.find((item) => item.group_id === group.id)
      return {
        group_id: group.id,
        values: mergeTemplateValues(template?.values),
        updated_at: template?.updated_at || formatGroupTime()
      }
    })
  }
}

function loadState(): VehicleGroupState {
  try {
    const cached = uni.getStorageSync(STORAGE_KEY)
    if (cached) {
      const parsed = typeof cached === 'string' ? JSON.parse(cached) : cached
      if (parsed?.groups) return normalizeState(parsed)
    }
  } catch { /* 缓存异常时使用初始数据 */ }
  return normalizeState({})
}

export const vehicleGroupState = reactive<VehicleGroupState>(loadState())

watch(vehicleGroupState, (value) => {
  try { uni.setStorageSync(STORAGE_KEY, JSON.stringify(value)) } catch { /* 忽略存储失败 */ }
}, { deep: true })

export const vehicleGroupStats = computed(() => {
  const total = vehicleGroupState.vehicles.length
  const grouped = vehicleGroupState.vehicles.filter((vehicle) => !!vehicle.group_id).length
  const ungrouped = total - grouped
  const emptyTemplateGroups = vehicleGroupState.groups.filter((group) => {
    const template = vehicleGroupState.templates.find((item) => item.group_id === group.id)
    return !template || !Object.keys(template.values).length
  }).length
  return {
    groupCount: vehicleGroupState.groups.length,
    total,
    grouped,
    ungrouped,
    emptyTemplateGroups,
    terminalTotal: vehicleGroupState.vehicles.reduce((sum, vehicle) => sum + vehicle.terminals.length, 0),
    dualTerminalVehicles: vehicleGroupState.vehicles.filter((vehicle) => vehicle.terminals.length > 1).length
  }
})

export function getVehicleGroup(id: string) {
  return vehicleGroupState.groups.find((group) => group.id === id)
}

export function getGroupVehicles(groupId: string) {
  return vehicleGroupState.vehicles.filter((vehicle) => vehicle.group_id === groupId)
}

export function getGroupTemplate(groupId: string) {
  return vehicleGroupState.templates.find((item) => item.group_id === groupId)
}

export function templateConfiguredCount(groupId: string) {
  const template = getGroupTemplate(groupId)
  if (!template) return 0
  return Object.keys(template.values).length
}

export function getDefaultGroup() {
  return vehicleGroupState.groups.find((group) => group.is_default)
}

export function saveVehicleGroup(draft: VehicleGroup) {
  const value = clone(draft)
  const now = formatGroupTime()
  value.updated_at = now
  if (value.is_default) {
    vehicleGroupState.groups.forEach((group) => { group.is_default = false })
  }
  if (!value.id) {
    value.id = `VG-${Date.now()}`
    value.created_at = now
    vehicleGroupState.groups.push(value)
    vehicleGroupState.templates.push({
      group_id: value.id,
      values: defaultTemplateValues(),
      updated_at: now
    })
    return value.id
  }
  const index = vehicleGroupState.groups.findIndex((group) => group.id === value.id)
  if (index >= 0) vehicleGroupState.groups[index] = value
  return value.id
}

export function toggleVehicleGroup(id: string) {
  const group = getVehicleGroup(id)
  if (!group || group.is_default) return
  group.enabled = !group.enabled
  group.updated_at = formatGroupTime()
}

export interface AssignResult {
  assigned: number
  cleared: number
}

// mode: keep = 保留车型已有的独立配置标记；overwrite = 清除独立配置，完全跟随组模板
export function assignVehiclesToGroup(vehicleIds: string[], groupId: string, mode: 'keep' | 'overwrite'): AssignResult {
  const ids = new Set(vehicleIds)
  let assigned = 0
  let cleared = 0
  vehicleGroupState.vehicles.forEach((vehicle) => {
    if (!ids.has(vehicle.id)) return
    vehicle.group_id = groupId
    assigned += 1
    if (mode === 'overwrite' && vehicle.independent) {
      vehicle.independent = false
      cleared += 1
    }
  })
  const group = getVehicleGroup(groupId)
  if (group) {
    group.updated_at = formatGroupTime()
    vehicleGroupState.vehicles.forEach((vehicle) => {
      if (ids.has(vehicle.id) && vehicle.color) ensureGroupColor(groupId, vehicle.color)
    })
  }
  return { assigned, cleared }
}

export function removeVehiclesFromGroup(vehicleIds: string[]) {
  const ids = new Set(vehicleIds)
  vehicleGroupState.vehicles.forEach((vehicle) => {
    if (ids.has(vehicle.id)) {
      vehicle.group_id = ''
      vehicle.independent = false
    }
  })
}

export function setVehicleIndependent(vehicleId: string, independent: boolean) {
  const vehicle = vehicleGroupState.vehicles.find((item) => item.id === vehicleId)
  if (vehicle) vehicle.independent = independent
}

export function updateGroupTemplate(groupId: string, values: Record<string, TemplateValue>) {
  const template = getGroupTemplate(groupId)
  if (!template) return
  template.values = clone(values)
  template.updated_at = formatGroupTime()
  const group = getVehicleGroup(groupId)
  if (group) group.updated_at = template.updated_at
}

// 汇总：车型最终功能值 = 单车覆盖 > 所属组模板 > 默认组模板 > 功能清单默认值
export function resolveFeatureValue(vehicleId: string, key: string): TemplateValue | undefined {
  const vehicle = vehicleGroupState.vehicles.find((item) => item.id === vehicleId)
  if (!vehicle) return undefined
  const override = vehicle.feature_values?.[key]
  const groupTemplate = vehicle.group_id ? getGroupTemplate(vehicle.group_id) : undefined
  const fallback = getVehicleGroup(getDefaultGroup()?.id || '')
  const defaultTemplate = fallback ? getGroupTemplate(fallback.id) : undefined
  const value = override || groupTemplate?.values[key] || defaultTemplate?.values[key]
  return value ? clone(value) : undefined
}

// ==================== 车型功能覆盖（车型管理 · APP 功能配置） ====================
export function getVehicleOverride(vehicleId: string, key: string): TemplateValue | undefined {
  const vehicle = vehicleGroupState.vehicles.find((item) => item.id === vehicleId)
  const value = vehicle?.feature_values?.[key]
  return value ? clone(value) : undefined
}

export function setVehicleFeatureValue(vehicleId: string, key: string, value: TemplateValue) {
  const vehicle = vehicleGroupState.vehicles.find((item) => item.id === vehicleId)
  if (!vehicle) return
  if (!vehicle.feature_values) vehicle.feature_values = {}
  vehicle.feature_values[key] = clone(value)
  vehicle.independent = true
}

export function clearVehicleFeatureValue(vehicleId: string, key: string) {
  const vehicle = vehicleGroupState.vehicles.find((item) => item.id === vehicleId)
  if (!vehicle?.feature_values) return
  delete vehicle.feature_values[key]
  if (!Object.keys(vehicle.feature_values).length) vehicle.independent = false
}

export function clearAllVehicleFeatureValues(vehicleId: string) {
  const vehicle = vehicleGroupState.vehicles.find((item) => item.id === vehicleId)
  if (!vehicle) return
  vehicle.feature_values = {}
  vehicle.independent = false
}

export function vehicleOverrideCount(vehicleId: string) {
  const vehicle = vehicleGroupState.vehicles.find((item) => item.id === vehicleId)
  return vehicle?.feature_values ? Object.keys(vehicle.feature_values).length : 0
}

export function updateVehicle(vehicleId: string, patch: Partial<Vehicle>) {
  const vehicle = vehicleGroupState.vehicles.find((item) => item.id === vehicleId)
  if (!vehicle) return
  Object.assign(vehicle, patch)
  if (!vehicle.image_colors) vehicle.image_colors = []
  if (vehicle.color && !vehicle.image_colors.includes(vehicle.color)) vehicle.image_colors.push(vehicle.color)
  if (vehicle.group_id && vehicle.color) ensureGroupColor(vehicle.group_id, vehicle.color)
}

export function resetVehicleGroupDemo() {
  const fresh = normalizeState({})
  vehicleGroupState.groups = fresh.groups
  vehicleGroupState.vehicles = fresh.vehicles
  vehicleGroupState.templates = fresh.templates
}

export function createVehicleGroupDraft(): VehicleGroup {
  return createEmptyGroup()
}

// ==================== 图片配置（分组按颜色维护，车型继承并可单独覆盖） ====================
export function getVehicleById(id: string) {
  return vehicleGroupState.vehicles.find((vehicle) => vehicle.id === id)
}

export function getGroupImages(groupId: string) {
  return getVehicleGroup(groupId)?.images || []
}

// 组内颜色以分组维护的颜色列表为准，兼容从成员车型与已上传图片推导
export function getGroupColors(groupId: string) {
  const group = getVehicleGroup(groupId)
  if (!group) return []
  if (Array.isArray(group.colors) && group.colors.length) return [...group.colors]
  const colors = new Set<string>()
  getGroupVehicles(groupId).forEach((vehicle) => {
    if (vehicle.color) colors.add(vehicle.color)
  })
  getGroupImages(groupId).forEach((image) => colors.add(image.color))
  return Array.from(colors)
}

export function getAllColors() {
  const colors = new Set<string>(VEHICLE_COLORS)
  vehicleGroupState.groups.forEach((group) => {
    (group.colors || []).forEach((color) => colors.add(color))
  })
  return Array.from(colors)
}

function ensureGroupColor(groupId: string, color: string) {
  const group = getVehicleGroup(groupId)
  if (!group || !color) return
  if (!group.colors) group.colors = []
  if (!group.colors.includes(color)) group.colors.push(color)
}

export function addGroupColor(groupId: string, name: string) {
  const group = getVehicleGroup(groupId)
  const color = name.trim()
  if (!group || !color) return { ok: false, message: '请输入颜色名称' }
  if (!group.colors) group.colors = []
  if (group.colors.includes(color)) return { ok: false, message: '该颜色已存在' }
  group.colors.push(color)
  group.updated_at = formatGroupTime()
  return { ok: true, message: '' }
}

export function renameGroupColor(groupId: string, oldColor: string, newColor: string) {
  const group = getVehicleGroup(groupId)
  const color = newColor.trim()
  if (!group) return { ok: false, message: '分组不存在' }
  if (!color) return { ok: false, message: '请输入颜色名称' }
  if (!group.colors) group.colors = []
  if (color !== oldColor && group.colors.includes(color)) return { ok: false, message: '该颜色已存在' }
  const index = group.colors.indexOf(oldColor)
  if (index < 0) return { ok: false, message: '颜色不存在' }
  group.colors.splice(index, 1, color)
  group.images.forEach((image) => {
    if (image.color === oldColor) image.color = color
  })
  if (group.image_modes?.[oldColor] !== undefined) {
    group.image_modes[color] = group.image_modes[oldColor]
    delete group.image_modes[oldColor]
  }
  getGroupVehicles(groupId).forEach((vehicle) => {
    if (vehicle.color === oldColor) vehicle.color = color
  })
  group.updated_at = formatGroupTime()
  return { ok: true, message: '' }
}

export function removeGroupColor(groupId: string, color: string) {
  const group = getVehicleGroup(groupId)
  if (!group) return { ok: false, message: '分组不存在' }
  const used = getGroupVehicles(groupId).filter((vehicle) => vehicle.color === color).length
  if (used) return { ok: false, message: `组内还有 ${used} 台${color}车型，请先调整车型颜色` }
  group.colors = (group.colors || []).filter((item) => item !== color)
  group.images = group.images.filter((image) => image.color !== color)
  if (group.image_modes) delete group.image_modes[color]
  group.updated_at = formatGroupTime()
  return { ok: true, message: '' }
}

// 默认单图模式；单个颜色可切换为大中小分尺寸模式
export function getGroupImageMode(groupId: string, color: string): VehicleImageMode {
  return getVehicleGroup(groupId)?.image_modes?.[color] || 'single'
}

export function getGroupImageSizes(groupId: string, color: string) {
  return IMAGE_MODE_SIZES[getGroupImageMode(groupId, color)]
}

export function setGroupImageMode(groupId: string, color: string, mode: VehicleImageMode) {
  const group = getVehicleGroup(groupId)
  if (!group) return
  if (!group.image_modes) group.image_modes = {}
  group.image_modes[color] = mode
  group.updated_at = formatGroupTime()
}

export function findGroupImage(groupId: string, color: string, size: VehicleImageSize) {
  return getGroupImages(groupId).find((image) => image.color === color && image.size === size)
}

// 上传 / 替换：同一颜色同一尺寸只保留一张
export function setGroupImage(groupId: string, color: string, size: VehicleImageSize) {
  const group = getVehicleGroup(groupId)
  if (!group) return
  const existing = group.images.find((image) => image.color === color && image.size === size)
  if (existing) {
    const next = createGroupImage(color, size, existing.id)
    group.images.splice(group.images.indexOf(existing), 1, next)
  } else {
    group.images.push(createGroupImage(color, size, `IMG-${groupId}-${Date.now()}`))
  }
  group.updated_at = formatGroupTime()
}

export function removeGroupImage(groupId: string, imageId: string) {
  const group = getVehicleGroup(groupId)
  if (!group) return
  const index = group.images.findIndex((image) => image.id === imageId)
  if (index >= 0) group.images.splice(index, 1)
  group.updated_at = formatGroupTime()
}

// ---- 单车型图片（可按多个颜色各自维护） ----
export function getVehicleColors(vehicleId: string) {
  const vehicle = getVehicleById(vehicleId)
  if (!vehicle) return []
  if (Array.isArray(vehicle.image_colors) && vehicle.image_colors.length) return [...vehicle.image_colors]
  return vehicle.color ? [vehicle.color] : []
}

export function addVehicleColor(vehicleId: string, name: string) {
  const vehicle = getVehicleById(vehicleId)
  const color = name.trim()
  if (!vehicle || !color) return { ok: false, message: '请输入颜色名称' }
  if (!vehicle.image_colors) vehicle.image_colors = []
  if (vehicle.image_colors.includes(color)) return { ok: false, message: '该颜色已存在' }
  vehicle.image_colors.push(color)
  if (vehicle.group_id) ensureGroupColor(vehicle.group_id, color)
  return { ok: true, message: '' }
}

export function renameVehicleColor(vehicleId: string, oldColor: string, newColor: string) {
  const vehicle = getVehicleById(vehicleId)
  const color = newColor.trim()
  if (!vehicle) return { ok: false, message: '车型不存在' }
  if (!color) return { ok: false, message: '请输入颜色名称' }
  if (!vehicle.image_colors) vehicle.image_colors = []
  if (color !== oldColor && vehicle.image_colors.includes(color)) return { ok: false, message: '该颜色已存在' }
  const index = vehicle.image_colors.indexOf(oldColor)
  if (index < 0) return { ok: false, message: '颜色不存在' }
  vehicle.image_colors.splice(index, 1, color)
  ;(vehicle.images || []).forEach((image) => {
    if (image.color === oldColor) image.color = color
  })
  if (vehicle.color === oldColor) vehicle.color = color
  if (vehicle.group_id) ensureGroupColor(vehicle.group_id, color)
  return { ok: true, message: '' }
}

export function removeVehicleColor(vehicleId: string, color: string) {
  const vehicle = getVehicleById(vehicleId)
  if (!vehicle) return { ok: false, message: '车型不存在' }
  const colors = getVehicleColors(vehicleId)
  if (colors.length <= 1) return { ok: false, message: '至少保留一个颜色' }
  vehicle.image_colors = colors.filter((item) => item !== color)
  vehicle.images = (vehicle.images || []).filter((image) => image.color !== color)
  if (vehicle.color === color) vehicle.color = vehicle.image_colors[0]
  return { ok: true, message: '' }
}

export function findVehicleImage(vehicleId: string, size: VehicleImageSize, color?: string) {
  const vehicle = getVehicleById(vehicleId)
  const target = color || vehicle?.color || ''
  return vehicle?.images?.find((image) => image.size === size && image.color === target)
}

export function setVehicleImage(vehicleId: string, size: VehicleImageSize, color?: string) {
  const vehicle = getVehicleById(vehicleId)
  if (!vehicle) return
  const target = color || vehicle.color
  if (!vehicle.images) vehicle.images = []
  const existing = vehicle.images.find((image) => image.size === size && image.color === target)
  const next = createGroupImage(target, size, existing?.id || `IMG-${vehicleId}-${target}-${size}-${Date.now()}`)
  if (existing) vehicle.images.splice(vehicle.images.indexOf(existing), 1, next)
  else vehicle.images.push(next)
}

export function removeVehicleImage(vehicleId: string, size: VehicleImageSize, color?: string) {
  const vehicle = getVehicleById(vehicleId)
  const target = color || vehicle?.color || ''
  if (!vehicle?.images) return
  const index = vehicle.images.findIndex((image) => image.size === size && image.color === target)
  if (index >= 0) vehicle.images.splice(index, 1)
}

export interface VehicleImageSlot {
  size: VehicleImageSize
  image?: VehicleImage
  source: 'vehicle' | 'group' | 'none'
}

export interface VehicleImageResolution {
  color: string
  groupId: string
  groupName: string
  mode: VehicleImageMode
  modeSource: 'vehicle' | 'group' | 'default'
  sizes: VehicleImageSize[]
  slots: VehicleImageSlot[]
  missing: VehicleImageSize[]
  overrides: VehicleImageSize[]
}

// 车型图片模式：单车型独立设置 > 分组该颜色设置 > 默认单图
export function getVehicleImageMode(vehicleId: string, color?: string): VehicleImageMode {
  const vehicle = getVehicleById(vehicleId)
  if (!vehicle) return 'single'
  if (vehicle.image_mode) return vehicle.image_mode
  const target = color || vehicle.color
  return vehicle.group_id ? getGroupImageMode(vehicle.group_id, target) : 'single'
}

export function setVehicleImageMode(vehicleId: string, mode: VehicleImageMode | 'inherit') {
  const vehicle = getVehicleById(vehicleId)
  if (!vehicle) return
  if (mode === 'inherit') delete vehicle.image_mode
  else vehicle.image_mode = mode
}

// 车型最终图片 = 单车型该颜色图片 > 所属分组同颜色图片
export function resolveVehicleImages(vehicleId: string, color?: string): VehicleImageResolution | undefined {
  const vehicle = getVehicleById(vehicleId)
  if (!vehicle) return undefined
  const target = color || vehicle.color
  const mode = getVehicleImageMode(vehicleId, target)
  const modeSource: VehicleImageResolution['modeSource'] = vehicle.image_mode
    ? 'vehicle'
    : vehicle.group_id
      ? 'group'
      : 'default'
  const sizes = IMAGE_MODE_SIZES[mode]
  const slots: VehicleImageSlot[] = sizes.map((size) => {
    const own = vehicle.images?.find((image) => image.size === size && image.color === target)
    if (own) return { size, image: own, source: 'vehicle' }
    const groupImage = vehicle.group_id ? findGroupImage(vehicle.group_id, target, size) : undefined
    if (groupImage) return { size, image: groupImage, source: 'group' }
    return { size, source: 'none' }
  })
  return {
    color: target,
    groupId: vehicle.group_id,
    groupName: getVehicleGroup(vehicle.group_id)?.name || '',
    mode,
    modeSource,
    sizes,
    slots,
    missing: slots.filter((slot) => !slot.image).map((slot) => slot.size),
    overrides: slots.filter((slot) => slot.source === 'vehicle').map((slot) => slot.size)
  }
}

export const vehicleImageStats = computed(() => {
  let configured = 0
  let missing = 0
  let ungrouped = 0
  let overridden = 0
  const colorKeys = new Set<string>()
  vehicleGroupState.vehicles.forEach((vehicle) => {
    if (!vehicle.group_id) {
      ungrouped += 1
      missing += 1
      return
    }
    const resolution = resolveVehicleImages(vehicle.id)
    if (resolution && !resolution.missing.length) configured += 1
    else missing += 1
    if (resolution && resolution.overrides.length) overridden += 1
  })
  vehicleGroupState.groups.forEach((group) => {
    Object.keys(group.image_modes || {}).forEach((color) => colorKeys.add(`${group.id}-${color}`))
  })
  return {
    configured,
    missing,
    ungrouped,
    overridden,
    colors: colorKeys.size,
    groupImageTotal: vehicleGroupState.groups.reduce((sum, group) => sum + group.images.length, 0)
  }
})
