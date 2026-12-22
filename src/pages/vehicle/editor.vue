<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { hasPermission } from '@/system/auth'
import { countFeatures, featureKey } from '@/app-feature/catalog'
import {
  groupFeatureCategories,
  imageSizeLabel,
  terminalCountText,
  type TemplateValue,
  type VehicleImageMode,
  type VehicleImageSize
} from '@/vehicle-group/model'
import {
  addVehicleColor,
  clearAllVehicleFeatureValues,
  clearVehicleFeatureValue,
  getAllColors,
  getVehicleById,
  getVehicleColors,
  getVehicleGroup,
  removeVehicleColor,
  removeVehicleImage,
  renameVehicleColor,
  resolveFeatureValue,
  resolveVehicleImages,
  setVehicleFeatureValue,
  setVehicleImage,
  setVehicleImageMode,
  updateVehicle,
  vehicleGroupState
} from '@/vehicle-group/store'

type TabKey = 'basic' | 'feature' | 'images'

const canManage = computed(() => hasPermission('vehicle.manage'))
const canManageImage = computed(() => hasPermission('vehicle_image.manage'))

const vehicleId = ref('')
const activeTab = ref<TabKey>('basic')
const vehicle = computed(() => (vehicleId.value ? getVehicleById(vehicleId.value) : undefined))
const vehicleGroup = computed(() => (vehicle.value?.group_id ? getVehicleGroup(vehicle.value.group_id) : undefined))

const form = reactive({
  name: '',
  brand: '',
  series: '',
  color: '',
  group_id: '',
  product_name: '',
  model_code: '',
  anti_fake_code: '',
  battery_type: '',
  battery_spec: ''
})

const categories = groupFeatureCategories()
const totalFeatures = countFeatures(categories)
const activeCategoryId = ref(categories[0]?.id || '')
const featureKeyword = ref('')
const featureValues = reactive<Record<string, TemplateValue>>({})

const activeCategory = computed(() => categories.find((item) => item.id === activeCategoryId.value) || categories[0])

const overrideCount = computed(() => (vehicle.value?.feature_values ? Object.keys(vehicle.value.feature_values).length : 0))

const activeImageColor = ref('')

const resolution = computed(() =>
  vehicle.value ? resolveVehicleImages(vehicle.value.id, activeImageColor.value || vehicle.value.color) : undefined
)

// 单车型可维护多个颜色的图片
const vehicleColors = computed(() => (vehicle.value ? getVehicleColors(vehicle.value.id) : []))

// 颜色候选 = 系统默认色 ∪ 各分组维护的颜色
const allColors = computed(() => getAllColors())

watch(vehicleColors, (colors) => {
  if (!colors.includes(activeImageColor.value)) activeImageColor.value = colors[0] || ''
})

const modeSourceText = computed(() => {
  const source = resolution.value?.modeSource
  if (source === 'vehicle') return '单车型独立设置'
  if (source === 'group') return '跟随分组'
  return '默认单图'
})

function changeImageMode(mode: VehicleImageMode | 'inherit') {
  if (!canManageImage.value) {
    uni.showToast({ title: '没有车型图片维护权限', icon: 'none' })
    return
  }
  setVehicleImageMode(vehicleId.value, mode)
  uni.showToast({
    title: mode === 'inherit' ? '已恢复跟随分组图片模式' : mode === 'single' ? '已切换为本车型单图模式' : '已切换为本车型大中小模式',
    icon: 'success'
  })
}

// 车型图片配置页维护本车型的多个颜色
const colorModalVisible = ref(false)
const colorModalMode = ref<'add' | 'rename'>('add')
const colorInput = ref('')

function openAddColor() {
  if (!canManageImage.value) {
    uni.showToast({ title: '没有车型图片维护权限', icon: 'none' })
    return
  }
  colorModalMode.value = 'add'
  colorInput.value = ''
  colorModalVisible.value = true
}

function openRenameColor() {
  if (!canManageImage.value || !activeImageColor.value) return
  colorModalMode.value = 'rename'
  colorInput.value = activeImageColor.value
  colorModalVisible.value = true
}

function closeColorModal() {
  colorModalVisible.value = false
}

function submitColor() {
  const result = colorModalMode.value === 'add'
    ? addVehicleColor(vehicleId.value, colorInput.value)
    : renameVehicleColor(vehicleId.value, activeImageColor.value, colorInput.value)
  if (!result.ok) {
    uni.showToast({ title: result.message, icon: 'none' })
    return
  }
  activeImageColor.value = colorInput.value.trim()
  form.color = vehicle.value?.color || form.color
  colorModalVisible.value = false
  uni.showToast({ title: colorModalMode.value === 'add' ? '颜色已添加' : '颜色已更新', icon: 'success' })
}

function deleteColor() {
  if (!canManageImage.value || !activeImageColor.value) return
  const result = removeVehicleColor(vehicleId.value, activeImageColor.value)
  if (!result.ok) {
    uni.showToast({ title: result.message, icon: 'none' })
    return
  }
  activeImageColor.value = ''
  form.color = vehicle.value?.color || form.color
  uni.showToast({ title: '颜色及该颜色车型图片已删除', icon: 'none' })
}

function ensureValue(key: string, fallback: TemplateValue) {
  if (!featureValues[key]) featureValues[key] = { ...fallback }
  return featureValues[key]
}

function initFeatureValues() {
  categories.forEach((category) => {
    category.features.forEach((feature, index) => {
      const key = featureKey(category.id, index)
      const resolved = resolveFeatureValue(vehicleId.value, key)
      featureValues[key] = resolved || {
        owner_shown: feature.ownerShown,
        guest_shown: feature.guestShown,
        options: feature.options ? feature.options.map((option) => ({ ...option })) : undefined
      }
    })
  })
}

onLoad((options?: Record<string, string>) => {
  vehicleId.value = options?.id || ''
  const tab = options?.tab as TabKey | undefined
  activeTab.value = tab === 'feature' || tab === 'images' ? tab : 'basic'
  const target = vehicle.value
  if (!target) {
    uni.showToast({ title: '车型不存在或已删除', icon: 'none' })
    uni.reLaunch({ url: '/pages/vehicle/list' })
    return
  }
  form.name = target.name
  form.brand = target.brand
  form.series = target.series
  form.color = target.color
  form.group_id = target.group_id
  form.product_name = target.product_name
  form.model_code = target.model_code
  form.anti_fake_code = target.anti_fake_code
  form.battery_type = target.battery_type
  form.battery_spec = target.battery_spec
  activeImageColor.value = target.color
  initFeatureValues()
})

function goBack() {
  if (getCurrentPages().length > 1) uni.navigateBack()
  else uni.reLaunch({ url: '/pages/vehicle/list' })
}

function changeTab(tab: TabKey) {
  activeTab.value = tab
}

function saveBasic() {
  if (!canManage.value) {
    uni.showToast({ title: '没有车型维护权限', icon: 'none' })
    return
  }
  if (!form.name.trim()) {
    uni.showToast({ title: '请填写车型名称', icon: 'none' })
    return
  }
  updateVehicle(vehicleId.value, { ...form })
  uni.showToast({ title: '车型资料已保存', icon: 'success' })
}

// ==================== APP 功能配置（单车型覆盖） ====================
const featureRows = computed(() => {
  const category = activeCategory.value
  if (!category) return []
  const kw = featureKeyword.value.trim().toLowerCase()
  return category.features
    .map((feature, index) => ({ key: featureKey(category.id, index), name: feature.name }))
    .filter((row) => !kw || row.name.toLowerCase().includes(kw))
})

function isOverridden(key: string) {
  return !!vehicle.value?.feature_values?.[key]
}

function persistFeature(key: string) {
  if (!canManage.value) return
  const value = featureValues[key]
  if (value) setVehicleFeatureValue(vehicleId.value, key, value)
}

function onOwnerChange(key: string) {
  const value = featureValues[key]
  if (!value) return
  if (!value.owner_shown) value.guest_shown = false
  persistFeature(key)
}

function onGuestChange(key: string) {
  persistFeature(key)
}

function resetFeature(key: string) {
  if (!canManage.value) return
  clearVehicleFeatureValue(vehicleId.value, key)
  const resolved = resolveFeatureValue(vehicleId.value, key)
  if (resolved) featureValues[key] = resolved
  uni.showToast({ title: '已恢复跟随分组模板', icon: 'none' })
}

function setCategoryShown(categoryId: string, shown: boolean) {
  if (!canManage.value) return
  const category = categories.find((item) => item.id === categoryId)
  if (!category) return
  category.features.forEach((feature, index) => {
    const key = featureKey(categoryId, index)
    const value = ensureValue(key, {
      owner_shown: feature.ownerShown,
      guest_shown: feature.guestShown,
      options: feature.options ? feature.options.map((option) => ({ ...option })) : undefined
    })
    value.owner_shown = shown
    if (!shown) value.guest_shown = false
    persistFeature(key)
  })
}

function followCategory(categoryId: string) {
  if (!canManage.value) return
  const category = categories.find((item) => item.id === categoryId)
  if (!category) return
  category.features.forEach((feature, index) => {
    const key = featureKey(categoryId, index)
    clearVehicleFeatureValue(vehicleId.value, key)
    const resolved = resolveFeatureValue(vehicleId.value, key)
    featureValues[key] = resolved || {
      owner_shown: feature.ownerShown,
      guest_shown: feature.guestShown,
      options: feature.options ? feature.options.map((option) => ({ ...option })) : undefined
    }
  })
  uni.showToast({ title: '该分类已恢复跟随分组模板', icon: 'none' })
}

function followAll() {
  if (!canManage.value) return
  clearAllVehicleFeatureValues(vehicleId.value)
  initFeatureValues()
  uni.showToast({ title: '全部功能已恢复跟随分组模板', icon: 'none' })
}

const categoryOverrideCount = (categoryId: string) => {
  const category = categories.find((item) => item.id === categoryId)
  if (!category) return 0
  return category.features.filter((_, index) => isOverridden(featureKey(categoryId, index))).length
}

// ==================== 车型图片配置（继承分组 + 单车型覆盖） ====================
function uploadVehicleImage(size: VehicleImageSize) {
  if (!canManageImage.value) {
    uni.showToast({ title: '没有车型图片维护权限', icon: 'none' })
    return
  }
  setVehicleImage(vehicleId.value, size, activeImageColor.value)
  uni.showToast({ title: `已上传${activeImageColor.value} ${imageSizeLabel(size)}`, icon: 'success' })
}

function restoreInherit(size: VehicleImageSize) {
  if (!canManageImage.value) return
  removeVehicleImage(vehicleId.value, size, activeImageColor.value)
  uni.showToast({ title: '已恢复继承分组图片', icon: 'none' })
}

function goGroupImages() {
  const group = vehicleGroup.value
  if (!group) {
    uni.showToast({ title: '该车型未归组，请先在车型编辑中选择分组', icon: 'none' })
    return
  }
  const url = `/pages/vehicle-group/editor?id=${group.id}&tab=images&color=${encodeURIComponent(activeImageColor.value || vehicle.value?.color || '')}`
  uni.navigateTo({ url, fail: () => uni.reLaunch({ url }) })
}
</script>

<template>
  <view class="shell">
    <app-sidebar active="vehicle-list" />

    <view class="page">
      <view class="breadcrumb">
        <text class="crumb-link" @click="goBack">车型管理</text>
        <text class="sep">/</text>
        <text class="cur">{{ vehicle?.name || '车型配置' }}</text>
      </view>

      <view class="page-head">
        <view>
          <text class="page-title">{{ vehicle?.name || '车型配置' }}</text>
          <text class="page-sub">
            {{ vehicle?.brand }} · {{ vehicle?.series }} · {{ vehicle?.model_code }} · {{ vehicle?.color }}
            · 所属分组 {{ vehicleGroup?.name || '未归组' }}
          </text>
        </view>
        <view class="head-actions">
          <wd-button plain type="primary" size="small" @click="goBack">返回列表</wd-button>
          <wd-button v-if="canManage && activeTab === 'basic'" type="primary" size="small" @click="saveBasic">保存车型</wd-button>
        </view>
      </view>

      <view class="tabs">
        <view class="tab" :class="{ active: activeTab === 'basic' }" @click="changeTab('basic')">车型编辑</view>
        <view class="tab" :class="{ active: activeTab === 'feature' }" @click="changeTab('feature')">
          APP 功能配置 <text class="tab-badge">{{ overrideCount }}</text>
        </view>
        <view class="tab" :class="{ active: activeTab === 'images' }" @click="changeTab('images')">
          车型图片配置 <text class="tab-badge">{{ resolution?.slots.length || 0 }}</text>
        </view>
      </view>

      <!-- 车型编辑 -->
      <view v-if="activeTab === 'basic'" class="panel">
        <view class="panel-title">基础资料</view>
        <view class="form-hint">车型基础资料来自外部同步，可在此修正展示名称与归属分组；功能与图片默认继承所属分组。</view>

        <view class="form-grid">
          <view class="field">
            <text class="label required">车型名称</text>
            <input v-model="form.name" class="input" placeholder="如 小精灵轻享版S" placeholder-style="color:rgba(0,0,0,.45)" />
          </view>
          <view class="field">
            <text class="label">产品型号</text>
            <input v-model="form.model_code" class="input" placeholder="如 TDT2549Z" placeholder-style="color:rgba(0,0,0,.45)" />
          </view>
          <view class="field">
            <text class="label">品牌</text>
            <input v-model="form.brand" class="input" placeholder="如 绿驹" placeholder-style="color:rgba(0,0,0,.45)" />
          </view>
          <view class="field">
            <text class="label">系列</text>
            <input v-model="form.series" class="input" placeholder="如 绿豚系列" placeholder-style="color:rgba(0,0,0,.45)" />
          </view>
          <view class="field">
            <text class="label">产品名称</text>
            <input v-model="form.product_name" class="input" placeholder="如 电动自行车" placeholder-style="color:rgba(0,0,0,.45)" />
          </view>
          <view class="field">
            <text class="label">防伪码</text>
            <input v-model="form.anti_fake_code" class="input" placeholder="防伪码" placeholder-style="color:rgba(0,0,0,.45)" />
          </view>
          <view class="field">
            <text class="label">电池类型</text>
            <input v-model="form.battery_type" class="input" placeholder="铅酸 / 锂电" placeholder-style="color:rgba(0,0,0,.45)" />
          </view>
          <view class="field">
            <text class="label">电池规格</text>
            <input v-model="form.battery_spec" class="input" placeholder="48V20Ah" placeholder-style="color:rgba(0,0,0,.45)" />
          </view>
        </view>

        <view class="select-block">
          <text class="label">车辆颜色</text>
          <view class="chip-row">
            <view
              v-for="color in allColors"
              :key="color"
              class="chip"
              :class="{ active: form.color === color, disabled: !canManage }"
              @click="canManage && (form.color = color)"
            >{{ color }}</view>
          </view>
        </view>

        <view class="select-block">
          <text class="label">所属分组</text>
          <view class="chip-row">
            <view
              v-for="group in vehicleGroupState.groups"
              :key="group.id"
              class="chip"
              :class="{ active: form.group_id === group.id, disabled: !canManage }"
              @click="canManage && (form.group_id = group.id)"
            >{{ group.name }}{{ group.is_default ? '（默认）' : '' }}</view>
            <view
              class="chip"
              :class="{ active: !form.group_id, disabled: !canManage }"
              @click="canManage && (form.group_id = '')"
            >未归组</view>
          </view>
        </view>

        <view class="terminal-block">
          <text class="label">终端设备（只读）</text>
          <view v-for="terminal in vehicle?.terminals || []" :key="terminal.id" class="terminal-item">
            <text class="terminal-name">{{ terminal.name }} · {{ terminal.model }}</text>
            <text class="terminal-imei">{{ terminal.imei }}</text>
          </view>
          <view v-if="!vehicle?.terminals?.length" class="muted-text">该车型暂无终端设备</view>
        </view>

        <view class="summary-row">
          <view class="summary-item">
            <text class="summary-label">终端数量</text>
            <text class="summary-value">{{ vehicle ? terminalCountText(vehicle) : '--' }}</text>
          </view>
          <view class="summary-item">
            <text class="summary-label">APP 功能覆盖</text>
            <text class="summary-value">{{ overrideCount }} 项</text>
          </view>
          <view class="summary-item">
            <text class="summary-label">图片尺寸模式</text>
            <text class="summary-value">{{ resolution?.mode === 'multi' ? '大中小分尺寸' : '单图' }}</text>
          </view>
        </view>
      </view>

      <!-- APP 功能配置 -->
      <view v-if="activeTab === 'feature'" class="template-layout">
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
            <text class="cat-count">{{ categoryOverrideCount(category.id) }}</text>
          </view>
          <view class="template-total">
            <text class="total-label">单车型覆盖项</text>
            <text class="total-value">{{ overrideCount }} / {{ totalFeatures }} 项</text>
          </view>
        </view>

        <view class="panel template-main">
          <view class="template-head">
            <view>
              <text class="panel-title">{{ activeCategory?.name }}</text>
              <text class="panel-sub">默认继承所属分组模板，修改后仅对当前车型生效</text>
            </view>
            <view class="template-tools">
              <view class="mini-search">
                <wd-icon name="search" size="24rpx" color="rgba(0,0,0,.45)" />
                <input v-model="featureKeyword" class="search-input" placeholder="搜索功能名称" placeholder-style="color:rgba(0,0,0,.45)" />
              </view>
              <view class="bulk-btn" @click="setCategoryShown(activeCategoryId, true)">整类开启</view>
              <view class="bulk-btn bulk-btn--off" @click="setCategoryShown(activeCategoryId, false)">整类关闭</view>
              <view class="bulk-btn bulk-btn--off" @click="followCategory(activeCategoryId)">整类跟随分组</view>
              <view v-if="overrideCount" class="bulk-btn bulk-btn--off" @click="followAll">全部恢复跟随</view>
            </view>
          </view>

          <view class="inherit-tip">
            <wd-icon name="info" size="15px" color="#1677ff" />
            <text>最终值 = 单车型覆盖 ＞ 所属分组模板 ＞ 默认车型组模板；未修改的功能项始终跟随分组。</text>
          </view>

          <view class="feature-table">
            <view class="feature-head">
              <text class="f-col f-name">功能名称</text>
              <text class="f-col f-switch">车主展示</text>
              <text class="f-col f-switch">非车主展示</text>
              <text class="f-col f-opt">状态</text>
            </view>
            <view v-for="row in featureRows" :key="row.key" class="feature-row">
              <text class="f-col f-name">{{ row.name }}</text>
              <view class="f-col f-switch">
                <wd-switch
                  v-model="featureValues[row.key].owner_shown"
                  size="small"
                  color="#1677ff"
                  :disabled="!canManage"
                  @change="onOwnerChange(row.key)"
                />
              </view>
              <view class="f-col f-switch">
                <wd-switch
                  v-model="featureValues[row.key].guest_shown"
                  size="small"
                  color="#1677ff"
                  :disabled="!canManage || !featureValues[row.key].owner_shown"
                  @change="onGuestChange(row.key)"
                />
              </view>
              <view class="f-col f-opt">
                <text v-if="isOverridden(row.key)" class="own-tag">自定义</text>
                <text v-else class="muted-text">跟随分组</text>
                <text v-if="canManage && isOverridden(row.key)" class="link" @click="resetFeature(row.key)">恢复</text>
              </view>
            </view>
            <view v-if="!featureRows.length" class="empty-row">
              <text class="empty-title">没有匹配的功能项</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 车型图片配置 -->
      <view v-if="activeTab === 'images'" class="panel">
        <view class="panel-head">
          <view>
            <text class="panel-title">车型图片配置</text>
            <view class="panel-sub-line">
              <text class="panel-sub">
                {{ resolution?.color }} · {{ resolution?.groupName || '未归组' }} ·
                {{ resolution?.mode === 'multi' ? '大中小分尺寸模式' : '单图模式' }} · {{ modeSourceText }}
              </text>
            </view>
          </view>
          <wd-button plain type="primary" size="small" @click="goGroupImages">去分组维护图片</wd-button>
        </view>

        <view class="color-block">
          <text class="label">车辆颜色</text>
          <view class="chip-row">
            <view
              v-for="color in vehicleColors"
              :key="color"
              class="chip"
              :class="{ active: color === activeImageColor }"
              @click="activeImageColor = color"
            >
              <text>{{ color }}</text>
              <text v-if="color === vehicle?.color" class="main-tag">主色</text>
            </view>
            <view v-if="canManageImage" class="chip chip--add" @click="openAddColor">+ 添加颜色</view>
          </view>
          <view v-if="canManageImage && activeImageColor" class="color-actions">
            <text class="link" @click="openRenameColor">编辑颜色</text>
            <text class="link link--danger" @click="deleteColor">删除颜色</text>
          </view>
        </view>

        <view class="inherit-tip">
          <wd-icon name="info" size="15px" color="#1677ff" />
          <text>本车型可按多个颜色分别维护图片，切换颜色后独立上传；未单独设置的尺寸自动继承分组同颜色图片。</text>
        </view>

        <view class="mode-row">
          <text class="label">图片尺寸模式</text>
          <view class="chip-row">
            <view class="chip" :class="{ active: !vehicle?.image_mode, disabled: !canManageImage }" @click="changeImageMode('inherit')">跟随分组</view>
            <view class="chip" :class="{ active: vehicle?.image_mode === 'single', disabled: !canManageImage }" @click="changeImageMode('single')">单图</view>
            <view class="chip" :class="{ active: vehicle?.image_mode === 'multi', disabled: !canManageImage }" @click="changeImageMode('multi')">大中小</view>
          </view>
          <text class="muted-text">不依赖分组时，选择单图或大中小后直接上传本车型图片即可。</text>
        </view>

        <view class="image-slots" :class="{ 'image-slots--single': (resolution?.slots.length || 0) === 1 }">
          <view v-for="slot in resolution?.slots || []" :key="slot.size" class="image-slot">
            <view class="slot-head">
              <text class="slot-title">{{ imageSizeLabel(slot.size) }}</text>
              <text v-if="slot.source === 'vehicle'" class="own-tag">车型覆盖</text>
              <text v-else-if="slot.source === 'group'" class="inherit-tag">继承分组</text>
              <text v-else class="slot-status slot-status--missing">缺图</text>
            </view>
            <view class="slot-preview">
              <image v-if="slot.image" class="slot-img" :src="slot.image.url" mode="aspectFit" />
              <view v-else class="slot-empty">
                <text class="slot-empty-text">暂无{{ imageSizeLabel(slot.size) }}，APP 端展示占位图</text>
              </view>
            </view>
            <view class="slot-foot">
              <text class="slot-status">{{ slot.image ? slot.image.updated_at : '—' }}</text>
              <view class="slot-actions">
                <template v-if="canManageImage">
                  <text class="link" @click="uploadVehicleImage(slot.size)">{{ slot.source === 'vehicle' ? '替换' : '上传' }}</text>
                  <text v-if="slot.source === 'vehicle'" class="link link--danger" @click="restoreInherit(slot.size)">恢复继承</text>
                </template>
                <text v-else class="muted-text">只读</text>
              </view>
            </view>
          </view>
        </view>

        <view class="image-tip-line">
          <text class="muted-text">
            当前分组该颜色需维护 {{ resolution?.sizes.length || 0 }} 张图片；分组切换尺寸模式后，本页会自动同步展示。
          </text>
        </view>
      </view>

      <view class="footer-note">
        <text>车型最终配置 = 单车型覆盖 ＞ 所属分组配置 ＞ 默认车型组配置 · 车型资料保存后立即生效</text>
      </view>
    </view>

    <!-- 颜色维护弹窗 -->
    <view v-if="colorModalVisible" class="modal-mask" @click.self="closeColorModal">
      <view class="modal">
        <view class="modal-head">
          <view>
            <text class="modal-title">{{ colorModalMode === 'add' ? '添加颜色' : '编辑颜色' }}</text>
            <text class="modal-sub">一个车型可维护多个颜色的图片，颜色之间互不影响</text>
          </view>
          <text class="modal-close" @click="closeColorModal">✕</text>
        </view>
        <view class="modal-body">
          <template v-if="colorModalMode === 'add'">
            <text class="label">选择已有颜色</text>
            <view class="chip-row">
              <view
                v-for="color in allColors"
                :key="color"
                class="chip"
                :class="{ active: colorInput === color }"
                @click="colorInput = color"
              >{{ color }}</view>
            </view>
            <text class="label color-input-label">或输入新颜色</text>
          </template>
          <text v-else class="label">颜色名称</text>
          <input v-model="colorInput" class="input" placeholder="如 极光蓝" placeholder-style="color:rgba(0,0,0,.45)" />
        </view>
        <view class="modal-foot">
          <text class="foot-hint">{{ colorModalMode === 'add' ? '添加后可单独维护该颜色的车型图片' : '重命名后该颜色车型图片同步保留' }}</text>
          <view class="foot-actions">
            <wd-button plain type="primary" size="small" @click="closeColorModal">取消</wd-button>
            <wd-button type="primary" size="small" @click="submitColor">确定</wd-button>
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
.label { display: block; margin-bottom: 6rpx; color: $text-2; font-size: 22rpx; }
.label.required::before { content: '*'; margin-right: 4rpx; color: $error; }
.input { width: 100%; height: 62rpx; padding: 0 14rpx; color: $text-main; font-size: 23rpx; background: #fff; border: 2rpx solid $rule; border-radius: 10rpx; box-sizing: border-box; }
.select-block { margin-top: 18rpx; }
.color-block { margin-bottom: 14rpx; }
.color-actions { display: flex; gap: 14rpx; margin-top: 10rpx; }
.main-tag { margin-left: 6rpx; padding: 1rpx 8rpx; color: $primary; font-size: 17rpx; background: #fff; border-radius: 4rpx; }
.chip--add { color: $primary; background: #fff; border-color: #91caff; border-style: dashed; }
.mode-row { display: flex; align-items: center; gap: 14rpx; flex-wrap: wrap; margin: 4rpx 0 14rpx; }
.chip-row { display: flex; flex-wrap: wrap; gap: 10rpx; }
.chip { padding: 6rpx 14rpx; color: $text-2; font-size: 22rpx; background: $bg-secondary; border: 2rpx solid transparent; border-radius: 12rpx; cursor: pointer; &.active { color: $primary; font-weight: 500; background: $primary-light; border-color: #91caff; } &.disabled { cursor: not-allowed; opacity: .7; } }
.terminal-block { margin-top: 18rpx; }
.terminal-item { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; padding: 10rpx 14rpx; margin-bottom: 8rpx; background: $bg-secondary; border-radius: 10rpx; }
.terminal-name { color: $text-main; font-size: 22rpx; }
.terminal-imei { color: $muted; font-size: 20rpx; }
.summary-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16rpx; margin-top: 20rpx; }
.summary-item { padding: 14rpx 16rpx; background: $primary-light; border-radius: 12rpx; }
.summary-label { display: block; color: $text-2; font-size: 21rpx; }
.summary-value { display: block; margin-top: 6rpx; color: $text-main; font-size: 26rpx; font-weight: 600; }

.template-layout { display: grid; grid-template-columns: 240rpx minmax(0, 1fr); gap: 16rpx; align-items: start; }
.template-menu { padding: 16rpx 12rpx; }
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
.f-opt { width: 200rpx; display: flex; align-items: center; gap: 10rpx; }
.muted-text { color: $muted; font-size: 20rpx; }
.own-tag { padding: 2rpx 10rpx; color: $primary; font-size: 18rpx; background: $primary-light; border-radius: 6rpx; }
.inherit-tag { padding: 2rpx 10rpx; color: $success; font-size: 18rpx; background: #f6ffed; border-radius: 6rpx; }
.link { color: $primary; font-size: 21rpx; cursor: pointer; &:hover { color: $primary-hover; } }
.link--danger { color: $error; }
.empty-row { display: flex; flex-direction: column; align-items: center; gap: 10rpx; padding: 50rpx 20rpx; color: $muted; }
.empty-title { color: $text-2; font-size: 24rpx; }

.image-slots { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16rpx; margin-top: 8rpx; }
.image-slots--single { grid-template-columns: minmax(0, 1fr); max-width: 520rpx; }
.image-slot { padding: 14rpx; background: #fff; border: 2rpx solid $split; border-radius: 12rpx; }
.slot-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10rpx; }
.slot-title { color: $text-main; font-size: 23rpx; font-weight: 600; }
.slot-preview { display: flex; align-items: center; justify-content: center; height: 190rpx; background: $bg-secondary; border-radius: 10rpx; overflow: hidden; }
.slot-img { width: 100%; height: 100%; }
.slot-empty { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; padding: 0 16rpx; border: 2rpx dashed $rule; border-radius: 10rpx; box-sizing: border-box; }
.slot-empty-text { color: $muted; font-size: 20rpx; text-align: center; line-height: 1.5; }
.slot-foot { display: flex; align-items: center; justify-content: space-between; gap: 10rpx; margin-top: 10rpx; }
.slot-status { color: $muted; font-size: 19rpx; }
.slot-status--missing { color: $error; }
.slot-actions { display: flex; gap: 12rpx; }
.image-tip-line { margin-top: 14rpx; }
.footer-note { margin-top: 16rpx; color: $muted; font-size: 20rpx; }
.panel-sub-line { display: flex; align-items: center; gap: 12rpx; margin-top: 6rpx; flex-wrap: wrap; }
.panel-sub-line .panel-sub { margin-top: 0; }
.color-input-label { margin-top: 18rpx; }

.modal-mask { position: fixed; inset: 0; z-index: 300; display: flex; align-items: center; justify-content: center; padding: 24rpx; background: rgba(0, 0, 0, .45); }
.modal { width: 640rpx; max-width: 92vw; display: flex; flex-direction: column; background: #fff; border-radius: 16rpx; overflow: hidden; }
.modal-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; padding: 20rpx 24rpx; border-bottom: 2rpx solid $split; }
.modal-title { display: block; color: $text-main; font-size: 30rpx; font-weight: 600; }
.modal-sub { display: block; margin-top: 6rpx; color: $muted; font-size: 21rpx; }
.modal-close { color: $muted; font-size: 30rpx; line-height: 1; cursor: pointer; }
.modal-body { padding: 18rpx 24rpx; }
.modal-foot { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; padding: 16rpx 24rpx; border-top: 2rpx solid $split; }
.foot-hint { color: $muted; font-size: 20rpx; }
.foot-actions { display: flex; gap: 12rpx; }

@media (max-width: 1100px) {
  .page-head { flex-direction: column; }
  .form-grid, .summary-row { grid-template-columns: 1fr; }
  .template-layout { grid-template-columns: 1fr; }
  .image-slots { grid-template-columns: 1fr; }
}
</style>
