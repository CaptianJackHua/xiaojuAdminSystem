<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { hasPermission } from '@/system/auth'
import { countFeatures, featureKey } from '@/app-feature/catalog'
import type { FeatureOption } from '@/app-feature/catalog'
import {
  defaultTemplateValues,
  groupFeatureCategories,
  IMAGE_MODE_OPTIONS,
  IMAGE_MODE_SIZES,
  IMAGE_SIZE_OPTIONS,
  imageSizeLabel,
  mergeTemplateValues,
  terminalCountText,
  terminalSummary,
  type TemplateValue,
  type Vehicle,
  type VehicleGroup,
  type VehicleImage,
  type VehicleImageMode,
  type VehicleImageSize
} from '@/vehicle-group/model'
import {
  addGroupColor,
  assignVehiclesToGroup,
  createVehicleGroupDraft,
  findGroupImage,
  getGroupColors,
  getGroupImageMode,
  getGroupTemplate,
  getGroupVehicles,
  getVehicleGroup,
  removeGroupColor,
  removeGroupImage,
  removeVehiclesFromGroup,
  renameGroupColor,
  saveVehicleGroup,
  setGroupImage,
  setGroupImageMode,
  setVehicleIndependent,
  updateGroupTemplate,
  vehicleGroupState
} from '@/vehicle-group/store'

type TabKey = 'basic' | 'members' | 'images' | 'template'

const canManage = computed(() => hasPermission('vehicle_group.manage'))
const categories = groupFeatureCategories()
const totalFeatures = countFeatures(categories)

const groupId = ref('')
const activeTab = ref<TabKey>('basic')
const activeCategoryId = ref(categories[0]?.id || '')
const templateKeyword = ref('')

const form = reactive<VehicleGroup>(createVehicleGroupDraft())
const templateValues = reactive<Record<string, TemplateValue>>({})

const members = computed(() => (groupId.value ? getGroupVehicles(groupId.value) : []))
const activeCategory = computed(() => categories.find((item) => item.id === activeCategoryId.value) || categories[0])

// 成员车型分页
const memberPage = ref(1)
const memberPageSize = 10
const memberTotalPages = computed(() => Math.max(1, Math.ceil(members.value.length / memberPageSize)))
const pagedMembers = computed(() => {
  const start = (memberPage.value - 1) * memberPageSize
  return members.value.slice(start, start + memberPageSize)
})

function changeMemberPage(next: number) {
  memberPage.value = Math.min(memberTotalPages.value, Math.max(1, next))
}

// ==================== 组内图片（按颜色维护，默认单图，可选大中小） ====================
const imageSizeOptions = IMAGE_SIZE_OPTIONS
const imageModeOptions = IMAGE_MODE_OPTIONS
const activeColor = ref('')

const groupColors = computed(() => (groupId.value ? getGroupColors(groupId.value) : []))

const activeMode = computed<VehicleImageMode>(() =>
  groupId.value && activeColor.value ? getGroupImageMode(groupId.value, activeColor.value) : 'single'
)

const activeSizes = computed(() => IMAGE_MODE_SIZES[activeMode.value])

const activeImages = computed<Partial<Record<VehicleImageSize, VehicleImage>>>(() => {
  const map: Partial<Record<VehicleImageSize, VehicleImage>> = {}
  if (!groupId.value || !activeColor.value) return map
  activeSizes.value.forEach((size) => {
    map[size] = findGroupImage(groupId.value, activeColor.value, size)
  })
  return map
})

const activeColorVehicleCount = computed(() =>
  members.value.filter((vehicle) => vehicle.color === activeColor.value).length
)

watch(groupColors, (colors) => {
  if (!colors.includes(activeColor.value)) activeColor.value = colors[0] || ''
})

function sizeMeta(size: VehicleImageSize) {
  return imageSizeOptions.find((item) => item.value === size) || { value: size, label: size, spec: '' }
}

function colorFilledCount(color: string) {
  if (!groupId.value) return 0
  const sizes = IMAGE_MODE_SIZES[getGroupImageMode(groupId.value, color)]
  return sizes.filter((size) => !!findGroupImage(groupId.value, color, size)).length
}

function colorSizeTotal(color: string) {
  return groupId.value ? IMAGE_MODE_SIZES[getGroupImageMode(groupId.value, color)].length : 0
}

const COLOR_DOTS: Record<string, string> = {
  曜石黑: '#1f1f1f',
  珍珠白: '#f0f0f0',
  星空灰: '#8c8c8c',
  青柠绿: '#52c41a',
  熔岩橙: '#fa541c'
}

function colorDot(color: string) {
  return COLOR_DOTS[color] || '#d9d9d9'
}

function selectColor(color: string) {
  activeColor.value = color
}

// ---- 颜色维护（新增 / 重命名 / 删除） ----
const colorModalVisible = ref(false)
const colorModalMode = ref<'add' | 'rename'>('add')
const colorNameInput = ref('')

function openAddColor() {
  if (!canManage.value) {
    uni.showToast({ title: '没有车型分组管理权限', icon: 'none' })
    return
  }
  if (!groupId.value) {
    uni.showToast({ title: '请先保存分组基本信息', icon: 'none' })
    return
  }
  colorModalMode.value = 'add'
  colorNameInput.value = ''
  colorModalVisible.value = true
}

function openRenameColor() {
  if (!canManage.value || !activeColor.value) return
  colorModalMode.value = 'rename'
  colorNameInput.value = activeColor.value
  colorModalVisible.value = true
}

function closeColorModal() {
  colorModalVisible.value = false
}

function submitColor() {
  const name = colorNameInput.value.trim()
  if (!name) {
    uni.showToast({ title: '请输入颜色名称', icon: 'none' })
    return
  }
  if (colorModalMode.value === 'add') {
    const result = addGroupColor(groupId.value, name)
    if (!result.ok) {
      uni.showToast({ title: result.message, icon: 'none' })
      return
    }
    activeColor.value = name
    uni.showToast({ title: '颜色已新增', icon: 'success' })
  } else {
    const result = renameGroupColor(groupId.value, activeColor.value, name)
    if (!result.ok) {
      uni.showToast({ title: result.message, icon: 'none' })
      return
    }
    activeColor.value = name
    uni.showToast({ title: '颜色已重命名', icon: 'success' })
  }
  colorModalVisible.value = false
}

function deleteColor() {
  if (!canManage.value || !activeColor.value) return
  const result = removeGroupColor(groupId.value, activeColor.value)
  if (!result.ok) {
    uni.showToast({ title: result.message, icon: 'none' })
    return
  }
  uni.showToast({ title: '颜色及对应组图片已删除', icon: 'none' })
}

function uploadImage(size: VehicleImageSize) {
  if (!canManage.value) {
    uni.showToast({ title: '没有车型图片维护权限', icon: 'none' })
    return
  }
  if (!groupId.value) {
    uni.showToast({ title: '请先保存分组基本信息', icon: 'none' })
    return
  }
  setGroupImage(groupId.value, activeColor.value, size)
  uni.showToast({ title: `${activeColor.value} ${imageSizeLabel(size)}已更新`, icon: 'success' })
}

function changeMode(mode: VehicleImageMode) {
  if (!canManage.value) {
    uni.showToast({ title: '没有车型图片维护权限', icon: 'none' })
    return
  }
  if (!groupId.value || !activeColor.value) return
  setGroupImageMode(groupId.value, activeColor.value, mode)
  uni.showToast({ title: `已切换为${mode === 'single' ? '单图模式' : '分尺寸模式'}`, icon: 'success' })
}

function deleteImage(size: VehicleImageSize) {
  if (!canManage.value) {
    uni.showToast({ title: '没有车型图片维护权限', icon: 'none' })
    return
  }
  const image = activeImages.value[size]
  if (!image || !groupId.value) return
  removeGroupImage(groupId.value, image.id)
  uni.showToast({ title: '已删除该尺寸图片', icon: 'none' })
}

const templateRows = computed(() => {
  const category = activeCategory.value
  if (!category) return []
  const kw = templateKeyword.value.trim().toLowerCase()
  return category.features
    .map((feature, index) => {
      const key = featureKey(category.id, index)
      return { key, name: feature.name, hasOptions: !!feature.options, index }
    })
    .filter((row) => !kw || row.name.toLowerCase().includes(kw))
})

const categoryShownCount = (categoryId: string) => {
  const category = categories.find((item) => item.id === categoryId)
  if (!category) return 0
  return category.features.filter((feature, index) => templateValues[featureKey(categoryId, index)]?.owner_shown).length
}

const enabledTemplateCount = computed(() =>
  categories.reduce((total, category) => total + categoryShownCount(category.id), 0)
)

function ensureTemplate(key: string, fallback: { ownerShown: boolean; guestShown: boolean; options?: FeatureOption[] }) {
  if (!templateValues[key]) {
    templateValues[key] = {
      owner_shown: fallback.ownerShown,
      guest_shown: fallback.guestShown,
      options: fallback.options ? fallback.options.map((option) => ({ ...option })) : undefined
    }
  }
  return templateValues[key]
}

onLoad((options?: Record<string, string>) => {
  groupId.value = options?.id || ''
  const tab = options?.tab as TabKey | undefined
  activeTab.value = tab === 'template' || tab === 'members' || tab === 'images' ? tab : 'basic'

  if (groupId.value) {
    const group = getVehicleGroup(groupId.value)
    if (group) Object.assign(form, JSON.parse(JSON.stringify(group)))
    const template = getGroupTemplate(groupId.value)
    Object.assign(templateValues, mergeTemplateValues(template?.values))
    activeColor.value = options?.color || getGroupColors(groupId.value)[0] || ''
  } else {
    Object.assign(form, createVehicleGroupDraft())
    Object.assign(templateValues, defaultTemplateValues())
  }

  categories.forEach((category) => {
    category.features.forEach((feature, index) => {
      ensureTemplate(featureKey(category.id, index), feature)
    })
  })
})

function goBack() {
  if (getCurrentPages().length > 1) uni.navigateBack()
  else uni.reLaunch({ url: '/pages/vehicle-group/list' })
}

function changeTab(tab: TabKey) {
  activeTab.value = tab
  if (tab === 'images' && !activeColor.value) activeColor.value = groupColors.value[0] || ''
}

function onOwnerChange(key: string) {
  const value = templateValues[key]
  if (!value) return
  if (!value.owner_shown) value.guest_shown = false
}

function setCategoryOwnerShown(categoryId: string, shown: boolean) {
  const category = categories.find((item) => item.id === categoryId)
  if (!category) return
  category.features.forEach((feature, index) => {
    const value = templateValues[featureKey(categoryId, index)]
    if (!value) return
    value.owner_shown = shown
    if (!shown) value.guest_shown = false
  })
}

function save() {
  if (!canManage.value) {
    uni.showToast({ title: '没有车型分组管理权限', icon: 'none' })
    return
  }
  if (!form.name.trim()) {
    uni.showToast({ title: '请填写分组名称', icon: 'none' })
    return
  }
  if (form.is_default) {
    const otherDefault = vehicleGroupState.groups.find((group) => group.is_default && group.id !== form.id)
    if (otherDefault) {
      uni.showToast({ title: `已存在默认组「${otherDefault.name}」`, icon: 'none' })
      return
    }
  }
  // 组内图片与尺寸模式在页签中直接写入 store，保存时以 store 最新数据为准，避免覆盖
  const current = form.id ? getVehicleGroup(form.id) : undefined
  if (current) {
    form.images = JSON.parse(JSON.stringify(current.images))
    form.image_modes = JSON.parse(JSON.stringify(current.image_modes || {}))
    form.colors = [...(current.colors || [])]
  }
  const id = saveVehicleGroup({ ...form })
  updateGroupTemplate(id, JSON.parse(JSON.stringify(templateValues)))
  groupId.value = id
  uni.showToast({ title: '分组与功能模板已保存', icon: 'success' })
  setTimeout(() => {
    if (getCurrentPages().length > 1) uni.navigateBack()
    else uni.reLaunch({ url: '/pages/vehicle-group/list' })
  }, 400)
}

// ==================== 成员管理 ====================
const addVisible = ref(false)
const vehicleKeyword = ref('')
const selectedIds = ref<string[]>([])
const page = ref(1)
const pageSize = 10

const candidates = computed(() => {
  const kw = vehicleKeyword.value.trim().toLowerCase()
  return vehicleGroupState.vehicles.filter((vehicle) => {
    if (vehicle.group_id === groupId.value) return false
    if (kw && !vehicle.name.toLowerCase().includes(kw) && !vehicle.model_code.toLowerCase().includes(kw) && !vehicle.anti_fake_code.toLowerCase().includes(kw)) return false
    return true
  })
})

const totalPages = computed(() => Math.max(1, Math.ceil(candidates.value.length / pageSize)))
const pagedCandidates = computed(() => {
  const start = (page.value - 1) * pageSize
  return candidates.value.slice(start, start + pageSize)
})
const allPageSelected = computed(() =>
  pagedCandidates.value.length > 0 && pagedCandidates.value.every((vehicle) => selectedIds.value.includes(vehicle.id))
)

function openAdd() {
  if (!canManage.value) {
    uni.showToast({ title: '没有车型分组管理权限', icon: 'none' })
    return
  }
  vehicleKeyword.value = ''
  selectedIds.value = []
  page.value = 1
  addVisible.value = true
}

function closeAdd() {
  addVisible.value = false
}

function toggleSelect(vehicle: Vehicle) {
  const index = selectedIds.value.indexOf(vehicle.id)
  if (index >= 0) selectedIds.value.splice(index, 1)
  else selectedIds.value.push(vehicle.id)
}

function togglePageSelection() {
  if (allPageSelected.value) {
    const pageIds = new Set(pagedCandidates.value.map((vehicle) => vehicle.id))
    selectedIds.value = selectedIds.value.filter((id) => !pageIds.has(id))
  } else {
    pagedCandidates.value.forEach((vehicle) => {
      if (!selectedIds.value.includes(vehicle.id)) selectedIds.value.push(vehicle.id)
    })
  }
}

function changePage(next: number) {
  page.value = Math.min(totalPages.value, Math.max(1, next))
}

function confirmAdd() {
  if (!groupId.value) {
    uni.showToast({ title: '请先保存分组基本信息', icon: 'none' })
    return
  }
  if (!selectedIds.value.length) {
    uni.showToast({ title: '请至少选择一台车型', icon: 'none' })
    return
  }
  const result = assignVehiclesToGroup(selectedIds.value, groupId.value, 'keep')
  uni.showToast({ title: `已加入 ${result.assigned} 台车型`, icon: 'success' })
  memberPage.value = 1
  addVisible.value = false
}

function removeMember(vehicle: Vehicle) {
  if (!canManage.value) {
    uni.showToast({ title: '没有车型分组管理权限', icon: 'none' })
    return
  }
  removeVehiclesFromGroup([vehicle.id])
  if (memberPage.value > memberTotalPages.value) memberPage.value = memberTotalPages.value
  uni.showToast({ title: '已移出分组，回退默认车型组模板', icon: 'none' })
}

function changeIndependent(vehicle: Vehicle, event: any) {
  if (!canManage.value) return
  const value = typeof event?.value === 'boolean' ? event.value : vehicle.independent
  setVehicleIndependent(vehicle.id, value)
  uni.showToast({ title: value ? '已标记独立配置，该项不再跟随组模板' : '已恢复跟随组模板', icon: 'none' })
}
</script>

<template>
  <view class="shell">
    <app-sidebar active="vehicle-group-list" />

    <view class="page">
      <view class="breadcrumb">
        <text class="crumb-link" @click="goBack">车型分组</text>
        <text class="sep">/</text>
        <text class="cur">{{ groupId ? (form.name || '编辑分组') : '新建分组' }}</text>
      </view>

      <view class="page-head">
        <view>
          <text class="page-title">{{ groupId ? form.name || '编辑分组' : '新建车型分组' }}</text>
          <text class="page-sub">组内车型默认继承该组功能模板 · 车型最终值 = 单车独立配置 ＞ 组模板 ＞ 默认车型组模板</text>
        </view>
        <view class="head-actions">
          <wd-button plain type="primary" size="small" @click="goBack">返回列表</wd-button>
          <wd-button v-if="canManage" type="primary" size="small" @click="save">保存分组</wd-button>
        </view>
      </view>

      <view class="tabs">
        <view class="tab" :class="{ active: activeTab === 'basic' }" @click="changeTab('basic')">基本信息</view>
        <view class="tab" :class="{ active: activeTab === 'members' }" @click="changeTab('members')">
          成员车型 <text class="tab-badge">{{ members.length }}</text>
        </view>
        <view class="tab" :class="{ active: activeTab === 'images' }" @click="changeTab('images')">
          组内图片 <text class="tab-badge">{{ groupColors.length }}</text>
        </view>
        <view class="tab" :class="{ active: activeTab === 'template' }" @click="changeTab('template')">
          功能模板 <text class="tab-badge">{{ enabledTemplateCount }}/{{ totalFeatures }}</text>
        </view>
      </view>

      <!-- 基本信息 -->
      <view v-if="activeTab === 'basic'" class="panel">
        <view class="panel-title">分组信息</view>
        <view class="form-hint">分组维护名称、成员车型、组内图片与功能模板；成员车型在「成员车型」页签勾选，图片在「组内图片」页签按颜色维护。</view>
        <view class="form-grid">
          <view class="field field--full">
            <text class="label required">分组名称</text>
            <input v-model="form.name" class="input" placeholder="如 绿豚轻享组" placeholder-style="color:rgba(0,0,0,.45)" />
          </view>
          <view class="field field--full">
            <text class="label">备注</text>
            <input v-model="form.remark" class="input" placeholder="说明该组适用车型与模板差异" placeholder-style="color:rgba(0,0,0,.45)" />
          </view>
        </view>

        <view class="switch-row">
          <view class="switch-item">
            <view class="switch-text">
              <text class="switch-title">设为默认车型组</text>
              <text class="switch-desc">未匹配任何分组规则的车型自动进入该组；全局仅一个默认组</text>
            </view>
            <wd-switch v-model="form.is_default" size="small" color="#1677ff" :disabled="!canManage" />
          </view>
          <view class="switch-item">
            <view class="switch-text">
              <text class="switch-title">启用分组</text>
              <text class="switch-desc">停用后组内车型回退默认车型组模板，分组配置保留</text>
            </view>
            <wd-switch v-model="form.enabled" size="small" color="#1677ff" :disabled="!canManage || form.is_default" />
          </view>
        </view>

        <view class="summary-row">
          <view class="summary-item">
            <text class="summary-label">组内车型</text>
            <text class="summary-value">{{ members.length }} 台</text>
          </view>
          <view class="summary-item">
            <text class="summary-label">模板已开启</text>
            <text class="summary-value">{{ enabledTemplateCount }} / {{ totalFeatures }} 项</text>
          </view>
          <view class="summary-item">
            <text class="summary-label">最近更新</text>
            <text class="summary-value">{{ form.updated_at || '保存后生成' }}</text>
          </view>
        </view>
      </view>

      <!-- 成员车型 -->
      <view v-if="activeTab === 'members'" class="panel">
        <view class="panel-head">
          <view>
            <text class="panel-title">成员车型</text>
            <text class="panel-sub">一车一组 · 移出后自动回退到默认车型组模板</text>
          </view>
          <wd-button v-if="canManage" type="primary" size="small" @click="openAdd">+ 加入车型</wd-button>
        </view>

        <view class="member-table">
          <view class="member-head">
            <text class="m-col m-name">车型名称</text>
            <text class="m-col m-model">产品型号</text>
            <text class="m-col m-code">防伪码</text>
            <text class="m-col m-terminal">终端</text>
            <text class="m-col m-independent">独立配置</text>
            <text class="m-col m-op">操作</text>
          </view>
          <view v-for="vehicle in pagedMembers" :key="vehicle.id" class="member-row">
            <view class="m-col m-name">
              <text class="member-name">{{ vehicle.name }}</text>
              <text class="secondary-text">{{ vehicle.brand }} · {{ vehicle.series }}</text>
            </view>
            <text class="m-col m-model model-text">{{ vehicle.model_code }}</text>
            <text class="m-col m-code model-text">{{ vehicle.anti_fake_code }}</text>
            <view class="m-col m-terminal">
              <text class="terminal-count">{{ terminalCountText(vehicle) }}</text>
              <text class="terminal-text">{{ terminalSummary(vehicle) }}</text>
            </view>
            <view class="m-col m-independent">
              <wd-switch
                v-model="vehicle.independent"
                size="small"
                color="#1677ff"
                :disabled="!canManage"
                @change="changeIndependent(vehicle, $event)"
              />
            </view>
            <view class="m-col m-op">
              <text v-if="canManage" class="link link--danger" @click="removeMember(vehicle)">移出分组</text>
              <text v-else class="muted-text">--</text>
            </view>
          </view>
          <view v-if="!members.length" class="empty-row">
            <text class="empty-title">该分组还没有车型</text>
            <text class="empty-desc">点击「加入车型」勾选车型加入，不与车型图片关联</text>
          </view>
        </view>

        <view v-if="members.length" class="pager">
          <text class="pager-info">共 {{ members.length }} 台 · 第 {{ memberPage }} / {{ memberTotalPages }} 页</text>
          <view class="pager-btns">
            <text class="pager-btn" :class="{ disabled: memberPage <= 1 }" @click="changeMemberPage(memberPage - 1)">上一页</text>
            <text class="pager-btn" :class="{ disabled: memberPage >= memberTotalPages }" @click="changeMemberPage(memberPage + 1)">下一页</text>
          </view>
        </view>
      </view>

      <!-- 组内图片 -->
      <view v-if="activeTab === 'images'" class="panel">
        <view class="panel-head">
          <view>
            <text class="panel-title">组内图片</text>
            <text class="panel-sub">默认每个颜色维护 1 张通用图片，需要多端适配时可切换为大 / 中 / 小分尺寸</text>
          </view>
          <text class="panel-sub">已维护 {{ groupColors.length }} 个颜色</text>
        </view>

        <view v-if="!groupId" class="empty-row">
          <text class="empty-title">请先保存分组基本信息</text>
          <text class="empty-desc">保存分组后即可按颜色维护组内图片</text>
        </view>

        <template v-else>
          <view v-if="!groupColors.length" class="empty-row">
            <text class="empty-title">该分组暂无车型颜色</text>
            <text class="empty-desc">颜色来自成员车型，先在「成员车型」中勾选车型</text>
          </view>

          <template v-else>
            <view class="color-row">
              <text class="color-label">车辆颜色</text>
              <view class="color-chips">
                <view
                  v-for="color in groupColors"
                  :key="color"
                  class="chip"
                  :class="{ active: color === activeColor }"
                  @click="selectColor(color)"
                >
                  <view class="color-dot" :style="{ background: colorDot(color) }" />
                  <text>{{ color }}</text>
                  <text class="chip-count">{{ colorFilledCount(color) }}/{{ colorSizeTotal(color) }}</text>
                </view>
                <view v-if="canManage" class="chip chip--add" @click="openAddColor">+ 新增颜色</view>
              </view>
            </view>

            <view class="slot-meta">
              <text class="slot-meta-strong">{{ activeColor }}</text>
              <text class="slot-meta-text">组内该颜色车型 {{ activeColorVehicleCount }} 台 · 修改后立即生效</text>
              <view v-if="canManage" class="slot-meta-actions">
                <text class="link" @click="openRenameColor">重命名</text>
                <text class="link link--danger" @click="deleteColor">删除颜色</text>
              </view>
            </view>

            <view class="mode-row">
              <text class="color-label">尺寸模式</text>
              <view class="color-chips">
                <view
                  v-for="mode in imageModeOptions"
                  :key="mode.value"
                  class="chip"
                  :class="{ active: mode.value === activeMode }"
                  @click="changeMode(mode.value)"
                >{{ mode.label }}</view>
              </view>
              <text class="mode-desc">{{ imageModeOptions.find((item) => item.value === activeMode)?.desc }}</text>
            </view>

            <view class="image-slots" :class="{ 'image-slots--single': activeSizes.length === 1 }">
              <view v-for="size in activeSizes" :key="size" class="image-slot">
                <view class="slot-head">
                  <text class="slot-title">{{ sizeMeta(size).label }}</text>
                  <text class="slot-spec">{{ sizeMeta(size).spec }}</text>
                </view>
                <view class="slot-preview">
                  <image v-if="activeImages[size]" :src="activeImages[size]!.url" mode="aspectFit" class="slot-img" />
                  <view v-else class="slot-empty">
                    <text class="slot-empty-text">未上传{{ sizeMeta(size).label }}</text>
                  </view>
                </view>
                <view class="slot-foot">
                  <text v-if="!activeImages[size]" class="slot-status slot-status--missing">缺图</text>
                  <text v-else class="slot-status">{{ activeImages[size]!.updated_at }}</text>
                  <view class="slot-actions">
                    <text v-if="canManage" class="link" @click="uploadImage(size)">
                      {{ activeImages[size] ? '替换' : '上传' }}
                    </text>
                    <text v-if="canManage && activeImages[size]" class="link link--danger" @click="deleteImage(size)">删除</text>
                    <text v-if="!canManage" class="muted-text">只读</text>
                  </view>
                </view>
              </view>
            </view>

            <view class="inherit-tip">
              <wd-icon name="info" size="15px" color="#1677ff" />
              <text>车型图片 = 所属分组 + 车辆颜色对应的图片；单图模式每个颜色 1 张，分尺寸模式为大/中/小 3 张。演示环境使用占位图，正式环境接入对象存储上传。</text>
            </view>
          </template>
        </template>
      </view>

      <!-- 功能模板 -->
      <view v-if="activeTab === 'template'" class="template-layout">
        <view class="panel template-menu">
          <view class="panel-title">功能分类</view>
          <view
            v-for="category in categories"
            :key="category.id"
            class="cat-item"
            :class="{ active: activeCategoryId === category.id }"
            @click="activeCategoryId = category.id"
          >
            <text class="cat-name">{{ category.name }}</text>
            <text class="cat-count">{{ categoryShownCount(category.id) }}/{{ category.features.length }}</text>
          </view>
          <view class="template-total">
            <text class="total-label">全部功能已开启</text>
            <text class="total-value">{{ enabledTemplateCount }} / {{ totalFeatures }} 项</text>
          </view>
        </view>

        <view class="panel template-main">
          <view class="template-head">
            <view>
              <text class="panel-title">{{ activeCategory?.name }}</text>
              <text class="panel-sub">修改后组内未独立配置的车型立即生效</text>
            </view>
            <view class="template-tools">
              <view class="mini-search">
                <wd-icon name="search" size="24rpx" color="rgba(0,0,0,.45)" />
                <input v-model="templateKeyword" class="search-input" placeholder="搜索功能名称" placeholder-style="color:rgba(0,0,0,.45)" />
              </view>
              <view class="bulk-btn" @click="setCategoryOwnerShown(activeCategoryId, true)">整类开启</view>
              <view class="bulk-btn bulk-btn--off" @click="setCategoryOwnerShown(activeCategoryId, false)">整类关闭</view>
            </view>
          </view>

          <view class="inherit-tip">
            <wd-icon name="info" size="15px" color="#1677ff" />
            <text>模板只存组级配置；单车如需特殊处理，在「成员车型」中开启独立配置。新增功能项默认套用全局默认值。</text>
          </view>

          <view class="feature-table">
            <view class="feature-head">
              <text class="f-col f-name">功能名称</text>
              <text class="f-col f-switch">车主展示</text>
              <text class="f-col f-switch">非车主展示</text>
              <text class="f-col f-opt">可选项</text>
            </view>
            <view v-for="row in templateRows" :key="row.key" class="feature-row">
              <text class="f-col f-name">{{ row.name }}</text>
              <view class="f-col f-switch">
                <wd-switch
                  v-model="templateValues[row.key].owner_shown"
                  size="small"
                  color="#1677ff"
                  :disabled="!canManage"
                  @change="onOwnerChange(row.key)"
                />
              </view>
              <view class="f-col f-switch">
                <wd-switch
                  v-model="templateValues[row.key].guest_shown"
                  size="small"
                  color="#1677ff"
                  :disabled="!canManage || !templateValues[row.key].owner_shown"
                />
              </view>
              <text class="f-col f-opt" :class="{ muted: !row.hasOptions }">
                {{ row.hasOptions ? (templateValues[row.key].options || []).filter((o) => o.shown).length + ' 项已选' : '--' }}
              </text>
            </view>
            <view v-if="!templateRows.length" class="empty-row">
              <text class="empty-title">没有匹配的功能项</text>
            </view>
          </view>
        </view>
      </view>

      <view class="footer-note">
        <text>保存后：分组信息与功能模板同时写入本地演示数据 · 最后保存 {{ form.updated_at || '尚未保存' }}</text>
      </view>
    </view>

    <!-- 颜色维护弹窗 -->
    <view v-if="colorModalVisible" class="modal-mask" @click.self="closeColorModal">
      <view class="modal modal--sm">
        <view class="modal-head">
          <view>
            <text class="modal-title">{{ colorModalMode === 'add' ? '新增车辆颜色' : '编辑颜色名称' }}</text>
            <text class="modal-sub">颜色用于区分组内不同颜色的车型图片</text>
          </view>
          <text class="modal-close" @click="closeColorModal">✕</text>
        </view>
        <view class="modal-body">
          <text class="label required">颜色名称</text>
          <input v-model="colorNameInput" class="input" placeholder="如 曜石黑" placeholder-style="color:rgba(0,0,0,.45)" />
        </view>
        <view class="modal-foot">
          <text class="foot-hint">重命名后组内该颜色车型与图片同步更新</text>
          <view class="foot-actions">
            <wd-button plain type="primary" size="small" @click="closeColorModal">取消</wd-button>
            <wd-button type="primary" size="small" @click="submitColor">确定</wd-button>
          </view>
        </view>
      </view>
    </view>

    <!-- 加入车型弹窗 -->
    <view v-if="addVisible" class="modal-mask" @click.self="closeAdd">
      <view class="modal">
        <view class="modal-head">
          <view>
            <text class="modal-title">加入车型</text>
            <text class="modal-sub">从其他分组或未归组车型中选择，加入后继承当前组模板</text>
          </view>
          <text class="modal-close" @click="closeAdd">✕</text>
        </view>

        <view class="modal-body">
          <view class="vehicle-filter">
            <view class="mini-search">
              <wd-icon name="search" size="24rpx" color="rgba(0,0,0,.45)" />
              <input v-model="vehicleKeyword" class="search-input" placeholder="搜索车型名称 / 产品型号 / 防伪码" placeholder-style="color:rgba(0,0,0,.45)" @input="page = 1" />
            </view>
          </view>

          <view class="select-summary">已选 {{ selectedIds.length }} 台 / 匹配 {{ candidates.length }} 台</view>

          <view class="vehicle-table">
            <view class="vehicle-head">
              <view class="vt-col vt-check" @click="togglePageSelection">
                <view class="square-check" :class="{ 'square-check--checked': allPageSelected }">
                  <view v-if="allPageSelected" class="square-check__tick" />
                </view>
              </view>
              <text class="vt-col vt-name">车型名称</text>
              <text class="vt-col vt-model">产品型号</text>
              <text class="vt-col vt-code">防伪码</text>
              <text class="vt-col vt-terminal">终端</text>
              <text class="vt-col vt-group">当前分组</text>
            </view>
            <view
              v-for="vehicle in pagedCandidates"
              :key="vehicle.id"
              class="vehicle-row"
              :class="{ selected: selectedIds.includes(vehicle.id) }"
              @click="toggleSelect(vehicle)"
            >
              <view class="vt-col vt-check">
                <view class="square-check" :class="{ 'square-check--checked': selectedIds.includes(vehicle.id) }">
                  <view v-if="selectedIds.includes(vehicle.id)" class="square-check__tick" />
                </view>
              </view>
              <view class="vt-col vt-name">
                <text class="vehicle-name">{{ vehicle.name }}</text>
                <text class="secondary-text">{{ vehicle.brand }} · {{ vehicle.series }}</text>
              </view>
              <text class="vt-col vt-model model-text">{{ vehicle.model_code }}</text>
              <text class="vt-col vt-code model-text">{{ vehicle.anti_fake_code }}</text>
              <view class="vt-col vt-terminal">
                <text class="terminal-count">{{ terminalCountText(vehicle) }}</text>
                <text class="terminal-text">{{ terminalSummary(vehicle) }}</text>
              </view>
              <text class="vt-col vt-group group-text">{{ vehicleGroupState.groups.find((g) => g.id === vehicle.group_id)?.name || '未归组' }}</text>
            </view>
            <view v-if="!pagedCandidates.length" class="vehicle-empty">没有匹配的车型</view>
          </view>

          <view class="pager">
            <text class="pager-info">第 {{ page }} / {{ totalPages }} 页</text>
            <view class="pager-btns">
              <text class="pager-btn" :class="{ disabled: page <= 1 }" @click="changePage(page - 1)">上一页</text>
              <text class="pager-btn" :class="{ disabled: page >= totalPages }" @click="changePage(page + 1)">下一页</text>
            </view>
          </view>
        </view>

        <view class="modal-foot">
          <text class="foot-hint">归入后立即继承当前组模板，原有独立配置标记保留</text>
          <view class="foot-actions">
            <wd-button plain type="primary" size="small" @click="closeAdd">取消</wd-button>
            <wd-button type="primary" size="small" @click="confirmAdd">确认加入</wd-button>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
$primary: #1677ff;
$primary-hover: #4096ff;
$primary-light: #e6f4ff;
$text-main: rgba(0, 0, 0, .88);
$text-2: rgba(0, 0, 0, .65);
$muted: rgba(0, 0, 0, .45);
$rule: #d9d9d9;
$split: #f0f0f0;
$bg-secondary: #fafafa;
$success: #52c41a;
$error: #ff4d4f;

.page { min-height: 100vh; }
.breadcrumb { display: flex; gap: 6rpx; color: $muted; font-size: 24rpx; }
.crumb-link { color: $muted; cursor: pointer; }
.page-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 24rpx; margin: 24rpx 0 20rpx; }
.page-title { display: block; color: $text-main; font-size: 44rpx; font-weight: 700; }
.page-sub { display: block; margin-top: 10rpx; color: $muted; font-size: 24rpx; line-height: 1.5; }
.head-actions { display: flex; gap: 12rpx; flex-wrap: wrap; }

.tabs { display: flex; gap: 8rpx; margin-bottom: 16rpx; padding: 6rpx; background: #fff; border: 2rpx solid $split; border-radius: 12rpx; }
.tab { display: flex; align-items: center; gap: 8rpx; padding: 10rpx 22rpx; color: $text-2; font-size: 24rpx; border-radius: 8rpx; cursor: pointer; &.active { color: $primary; background: $primary-light; font-weight: 600; } }
.tab-badge { padding: 0 8rpx; color: $muted; font-size: 19rpx; background: $split; border-radius: 999rpx; }
.tab.active .tab-badge { color: $primary; background: #fff; }

.panel { padding: 20rpx 24rpx; background: #fff; border: 2rpx solid $split; border-radius: 16rpx; }
.panel-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; margin-bottom: 16rpx; }
.panel-title { display: block; color: $text-main; font-size: 27rpx; font-weight: 600; }
.panel-sub { display: block; margin-top: 6rpx; color: $muted; font-size: 21rpx; }
.form-hint { margin-top: 10rpx; color: $muted; font-size: 21rpx; line-height: 1.5; }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16rpx 24rpx; margin-top: 16rpx; }
.field--full { grid-column: 1 / -1; }
.label { display: block; margin-bottom: 6rpx; color: $text-2; font-size: 22rpx; }
.label.required::before { content: '*'; margin-right: 4rpx; color: $error; }
.input { width: 100%; height: 62rpx; padding: 0 14rpx; color: $text-main; font-size: 23rpx; background: #fff; border: 2rpx solid $rule; border-radius: 10rpx; box-sizing: border-box; }
.switch-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16rpx; margin-top: 20rpx; }
.switch-item { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; padding: 14rpx 16rpx; background: $bg-secondary; border: 2rpx solid $split; border-radius: 12rpx; }
.switch-title { display: block; color: $text-main; font-size: 23rpx; font-weight: 500; }
.switch-desc { display: block; margin-top: 4rpx; color: $muted; font-size: 20rpx; line-height: 1.5; }
.summary-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16rpx; margin-top: 20rpx; }
.summary-item { padding: 14rpx 16rpx; background: $primary-light; border-radius: 12rpx; }
.summary-label { display: block; color: $text-2; font-size: 21rpx; }
.summary-value { display: block; margin-top: 6rpx; color: $text-main; font-size: 26rpx; font-weight: 600; }

.member-table, .feature-table { border: 2rpx solid $split; border-radius: 12rpx; overflow: hidden; }
.member-head, .member-row { display: flex; align-items: center; gap: 12rpx; padding: 12rpx 16rpx; border-bottom: 2rpx solid $split; }
.member-head { color: $text-2; background: $bg-secondary; font-size: 21rpx; font-weight: 500; }
.member-row { &:last-child { border-bottom: 0; } &:hover { background: $bg-secondary; } }
.m-col { flex-shrink: 0; }
.m-name { flex: 1; min-width: 0; }
.m-model { width: 150rpx; }
.m-code { width: 210rpx; }
.m-terminal { width: 260rpx; }
.m-independent { width: 120rpx; }
.m-op { width: 120rpx; text-align: right; }
.member-name { display: block; color: $text-main; font-size: 23rpx; font-weight: 500; }
.terminal-count { display: block; color: $text-2; font-size: 20rpx; }
.terminal-text { display: block; margin-top: 2rpx; color: $muted; font-size: 19rpx; line-height: 1.4; white-space: normal; }
.secondary-text { display: block; margin-top: 4rpx; color: $muted; font-size: 20rpx; }
.model-text { color: $muted; font-size: 20rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.muted-text { color: $muted; font-size: 21rpx; }
.link { color: $primary; font-size: 22rpx; cursor: pointer; }
.link--danger { color: $error; }
.empty-row { display: flex; flex-direction: column; align-items: center; gap: 10rpx; padding: 50rpx 20rpx; color: $muted; }
.empty-title { color: $text-2; font-size: 24rpx; }
.empty-desc { color: $muted; font-size: 21rpx; }

.color-row { display: flex; align-items: flex-start; gap: 14rpx; margin-top: 16rpx; }
.color-label { flex-shrink: 0; padding-top: 6rpx; color: $text-2; font-size: 22rpx; }
.color-chips { display: flex; flex-wrap: wrap; gap: 10rpx; }
.chip { display: flex; align-items: center; gap: 8rpx; }
.color-dot { width: 20rpx; height: 20rpx; border: 2rpx solid rgba(0, 0, 0, .12); border-radius: 50%; box-sizing: border-box; }
.chip-count { color: $muted; font-size: 19rpx; }
.chip.active .chip-count { color: $primary; }
.chip--add { color: $primary; background: #fff; border-color: #91caff; border-style: dashed; }
.slot-meta-actions { display: flex; gap: 14rpx; margin-left: auto; }
.slot-meta { display: flex; align-items: center; gap: 10rpx; margin-top: 18rpx; padding: 10rpx 14rpx; background: $bg-secondary; border-radius: 10rpx; }
.slot-meta-strong { color: $text-main; font-size: 23rpx; font-weight: 600; }
.slot-meta-text { color: $muted; font-size: 21rpx; }
.image-slots { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16rpx; margin-top: 16rpx; }
.image-slots--single { grid-template-columns: minmax(0, 1fr); max-width: 520rpx; }
.mode-row { display: flex; align-items: center; gap: 14rpx; flex-wrap: wrap; margin-top: 14rpx; }
.mode-desc { color: $muted; font-size: 20rpx; }
.image-slot { padding: 14rpx; background: #fff; border: 2rpx solid $split; border-radius: 12rpx; }
.slot-head { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 10rpx; }
.slot-title { color: $text-main; font-size: 23rpx; font-weight: 600; }
.slot-spec { color: $muted; font-size: 19rpx; }
.slot-preview { display: flex; align-items: center; justify-content: center; height: 180rpx; background: $bg-secondary; border-radius: 10rpx; overflow: hidden; }
.slot-img { width: 100%; height: 100%; }
.slot-empty { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; border: 2rpx dashed $rule; border-radius: 10rpx; }
.slot-empty-text { color: $muted; font-size: 21rpx; }
.slot-foot { display: flex; align-items: center; justify-content: space-between; gap: 10rpx; margin-top: 10rpx; }
.slot-status { color: $muted; font-size: 19rpx; }
.slot-status--missing { color: $error; }
.slot-actions { display: flex; gap: 12rpx; }

.template-layout { display: grid; grid-template-columns: 240rpx minmax(0, 1fr); gap: 16rpx; align-items: start; }.template-menu { padding: 16rpx 12rpx; }
.cat-item { display: flex; align-items: center; justify-content: space-between; padding: 12rpx 14rpx; color: $text-2; font-size: 23rpx; border-radius: 8rpx; cursor: pointer; &:hover { background: $bg-secondary; } &.active { color: $primary; background: $primary-light; font-weight: 600; } }
.cat-count { color: $muted; font-size: 19rpx; }
.cat-item.active .cat-count { color: $primary; }
.template-total { margin-top: 14rpx; padding: 12rpx 14rpx; background: $bg-secondary; border-radius: 8rpx; }
.total-label { display: block; color: $muted; font-size: 20rpx; }
.total-value { display: block; margin-top: 4rpx; color: $text-main; font-size: 24rpx; font-weight: 600; }
.template-main { padding: 18rpx 20rpx; }
.template-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; flex-wrap: wrap; }
.template-tools { display: flex; align-items: center; gap: 10rpx; flex-wrap: wrap; }
.mini-search { display: flex; align-items: center; gap: 8rpx; width: 240rpx; height: 54rpx; padding: 0 12rpx; border: 2rpx solid $rule; border-radius: 10rpx; box-sizing: border-box; }
.search-input { flex: 1; min-width: 0; height: 100%; font-size: 22rpx; }
.bulk-btn { padding: 6rpx 14rpx; color: $primary; font-size: 21rpx; background: $primary-light; border-radius: 8rpx; cursor: pointer; }
.bulk-btn--off { color: $text-2; background: $bg-secondary; }
.inherit-tip { display: flex; align-items: flex-start; gap: 10rpx; margin: 14rpx 0; padding: 12rpx 14rpx; color: $text-2; font-size: 21rpx; line-height: 1.6; background: $primary-light; border: 2rpx solid #91caff; border-radius: 10rpx; }
.feature-head, .feature-row { display: flex; align-items: center; padding: 10rpx 16rpx; border-bottom: 2rpx solid $split; }
.feature-head { color: $text-2; background: $bg-secondary; font-size: 21rpx; font-weight: 500; }
.feature-row { &:last-child { border-bottom: 0; } &:hover { background: $bg-secondary; } }
.f-col { flex-shrink: 0; }
.f-name { flex: 1; min-width: 0; color: $text-main; font-size: 22rpx; }
.f-switch { width: 140rpx; }
.f-opt { width: 150rpx; color: $text-2; font-size: 21rpx; }
.muted { color: $muted; }
.footer-note { margin-top: 16rpx; color: $muted; font-size: 20rpx; }

.modal-mask { position: fixed; inset: 0; z-index: 300; display: flex; align-items: center; justify-content: center; padding: 24rpx; background: rgba(0, 0, 0, .45); }
.modal { width: 1040rpx; max-width: 96vw; max-height: 86vh; display: flex; flex-direction: column; background: #fff; border-radius: 16rpx; overflow: hidden; }
.modal--sm { width: 640rpx; }
.modal-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; padding: 20rpx 24rpx; border-bottom: 2rpx solid $split; }
.modal-title { display: block; color: $text-main; font-size: 30rpx; font-weight: 600; }
.modal-sub { display: block; margin-top: 6rpx; color: $muted; font-size: 21rpx; }
.modal-close { color: $muted; font-size: 30rpx; cursor: pointer; }
.modal-body { flex: 1; overflow-y: auto; padding: 18rpx 24rpx; }
.modal-foot { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; padding: 16rpx 24rpx; border-top: 2rpx solid $split; }
.foot-hint { color: $muted; font-size: 20rpx; }
.foot-actions { display: flex; gap: 12rpx; }
.vehicle-filter { display: flex; align-items: center; gap: 8rpx; flex-wrap: wrap; margin-bottom: 10rpx; }
.chip { padding: 6rpx 14rpx; color: $text-2; font-size: 21rpx; background: $bg-secondary; border-radius: 10rpx; cursor: pointer; &.active { color: $primary; background: $primary-light; font-weight: 500; } }
.select-summary { margin-bottom: 10rpx; color: $primary; font-size: 21rpx; }
.vehicle-table { border: 2rpx solid $split; border-radius: 12rpx; overflow: hidden; }
.vehicle-head, .vehicle-row { display: flex; align-items: center; gap: 10rpx; padding: 10rpx 14rpx; border-bottom: 2rpx solid $split; }
.vehicle-head { color: $text-2; background: $bg-secondary; font-size: 21rpx; font-weight: 500; }
.vehicle-row { cursor: pointer; &:last-child { border-bottom: 0; } &.selected { background: $primary-light; } }
.vt-col { flex-shrink: 0; }
.vt-check { width: 44rpx; display: flex; align-items: center; }
.vt-name { flex: 1; min-width: 0; }
.vt-model { width: 150rpx; }
.vt-code { width: 200rpx; }
.vt-terminal { width: 240rpx; }
.vt-group { width: 140rpx; }
.vehicle-name { display: block; color: $text-main; font-size: 22rpx; font-weight: 500; }
.group-text { color: $text-2; font-size: 21rpx; }
.vehicle-empty { padding: 28rpx; color: $muted; font-size: 22rpx; text-align: center; }
.square-check { width: 28rpx; height: 28rpx; display: flex; align-items: center; justify-content: center; background: #fff; border: 2rpx solid $rule; border-radius: 6rpx; box-sizing: border-box; &--checked { background: $primary; border-color: $primary; } }
.square-check__tick { width: 12rpx; height: 7rpx; border-left: 3rpx solid #fff; border-bottom: 3rpx solid #fff; transform: rotate(-45deg) translateY(-1rpx); }
.pager { display: flex; align-items: center; justify-content: space-between; margin-top: 12rpx; }
.pager-info { color: $muted; font-size: 21rpx; }
.pager-btns { display: flex; gap: 10rpx; }
.pager-btn { padding: 4rpx 14rpx; color: $primary; font-size: 21rpx; background: $primary-light; border-radius: 8rpx; cursor: pointer; &.disabled { color: $muted; background: $bg-secondary; pointer-events: none; } }

@media (max-width: 1100px) {
  .page-head { flex-direction: column; }
  .form-grid, .switch-row, .summary-row { grid-template-columns: 1fr; }
  .image-slots { grid-template-columns: 1fr; }
  .template-layout { grid-template-columns: 1fr; }
}
</style>
