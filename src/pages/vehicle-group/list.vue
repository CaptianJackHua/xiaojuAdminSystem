<script setup lang="ts">
import { computed, ref } from 'vue'
import { hasPermission } from '@/system/auth'
import { countFeatures } from '@/app-feature/catalog'
import { groupFeatureCategories, terminalCountText, terminalSummary, type Vehicle, type VehicleGroup } from '@/vehicle-group/model'
import {
  assignVehiclesToGroup,
  getGroupTemplate,
  getGroupVehicles,
  templateConfiguredCount,
  toggleVehicleGroup,
  vehicleGroupState,
  vehicleGroupStats
} from '@/vehicle-group/store'

const keyword = ref('')
const filterStatus = ref<'' | 'enabled' | 'disabled'>('')
const onlyEmpty = ref(false)
const canManage = computed(() => hasPermission('vehicle_group.manage'))
const totalFeatures = countFeatures(groupFeatureCategories())

const list = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return vehicleGroupState.groups
    .filter((group) => {
      if (kw && !group.name.toLowerCase().includes(kw) && !group.remark.toLowerCase().includes(kw)) return false
      if (filterStatus.value === 'enabled' && !group.enabled) return false
      if (filterStatus.value === 'disabled' && group.enabled) return false
      if (onlyEmpty.value && getGroupVehicles(group.id).length > 0) return false
      return true
    })
    .sort((left, right) => Number(right.is_default) - Number(left.is_default) || left.id.localeCompare(right.id))
})

function vehicleCount(group: VehicleGroup) {
  return getGroupVehicles(group.id).length
}

function memberPreview(group: VehicleGroup) {
  const vehicles = getGroupVehicles(group.id)
  if (!vehicles.length) return '暂无成员车型'
  const names = vehicles.slice(0, 3).map((vehicle) => vehicle.name)
  return names.join('、') + (vehicles.length > 3 ? ` 等 ${vehicles.length} 台` : '')
}

function groupTerminals(group: VehicleGroup) {
  const vehicles = getGroupVehicles(group.id)
  const total = vehicles.reduce((sum, vehicle) => sum + vehicle.terminals.length, 0)
  const dual = vehicles.filter((vehicle) => vehicle.terminals.length > 1).length
  return { total, dual }
}

function diffCount(group: VehicleGroup) {
  const template = getGroupTemplate(group.id)
  if (!template) return 0
  const defaultTemplate = getGroupTemplate(vehicleGroupState.groups.find((item) => item.is_default)?.id || '')
  if (!defaultTemplate) return 0
  return Object.keys(template.values).filter((key) => {
    const current = template.values[key]
    const base = defaultTemplate.values[key]
    if (!base) return true
    return current.owner_shown !== base.owner_shown || current.guest_shown !== base.guest_shown
  }).length
}

function groupImageStat(group: VehicleGroup) {
  const colors = new Set(group.images.map((image) => image.color))
  return { count: group.images.length, colors: colors.size }
}

function goEditor(group?: VehicleGroup, tab = 'basic') {
  const query = group ? `?id=${encodeURIComponent(group.id)}&tab=${tab}` : `?tab=${tab}`
  uni.navigateTo({ url: `/pages/vehicle-group/editor${query}` })
}

function changeStatus(group: VehicleGroup) {
  if (!canManage.value) {
    uni.showToast({ title: '没有车型分组管理权限', icon: 'none' })
    return
  }
  if (group.is_default) {
    uni.showToast({ title: '默认车型组不可停用', icon: 'none' })
    return
  }
  toggleVehicleGroup(group.id)
  uni.showToast({ title: group.enabled ? '分组已启用' : '分组已停用，组内车型回退默认模板', icon: 'success' })
}

// ==================== 批量归组 ====================
const assignVisible = ref(false)
const targetGroupId = ref('')
const assignMode = ref<'keep' | 'overwrite'>('keep')
const vehicleKeyword = ref('')
const onlyUngrouped = ref(false)
const selectedIds = ref<string[]>([])
const page = ref(1)
const pageSize = 10

const candidateVehicles = computed(() => {
  const kw = vehicleKeyword.value.trim().toLowerCase()
  return vehicleGroupState.vehicles.filter((vehicle) => {
    if (targetGroupId.value && vehicle.group_id === targetGroupId.value) return false
    if (onlyUngrouped.value && vehicle.group_id) return false
    if (kw && !vehicle.name.toLowerCase().includes(kw) && !vehicle.model_code.toLowerCase().includes(kw) && !vehicle.anti_fake_code.toLowerCase().includes(kw)) return false
    return true
  })
})

const totalPages = computed(() => Math.max(1, Math.ceil(candidateVehicles.value.length / pageSize)))
const pagedVehicles = computed(() => {
  const start = (page.value - 1) * pageSize
  return candidateVehicles.value.slice(start, start + pageSize)
})

const allPageSelected = computed(() =>
  pagedVehicles.value.length > 0 && pagedVehicles.value.every((vehicle) => selectedIds.value.includes(vehicle.id))
)

function openAssign(groupId = '') {
  if (!canManage.value) {
    uni.showToast({ title: '没有车型分组管理权限', icon: 'none' })
    return
  }
  targetGroupId.value = groupId || list.value[0]?.id || vehicleGroupState.groups[0]?.id || ''
  assignMode.value = 'keep'
  vehicleKeyword.value = ''
  onlyUngrouped.value = vehicleGroupStats.value.ungrouped > 0
  selectedIds.value = []
  page.value = 1
  assignVisible.value = true
}

function closeAssign() {
  assignVisible.value = false
}

function isSelected(vehicle: Vehicle) {
  return selectedIds.value.includes(vehicle.id)
}

function toggleSelect(vehicle: Vehicle) {
  const index = selectedIds.value.indexOf(vehicle.id)
  if (index >= 0) selectedIds.value.splice(index, 1)
  else selectedIds.value.push(vehicle.id)
}

function togglePageSelection() {
  if (allPageSelected.value) {
    const pageIds = new Set(pagedVehicles.value.map((vehicle) => vehicle.id))
    selectedIds.value = selectedIds.value.filter((id) => !pageIds.has(id))
  } else {
    pagedVehicles.value.forEach((vehicle) => {
      if (!selectedIds.value.includes(vehicle.id)) selectedIds.value.push(vehicle.id)
    })
  }
}

function changePage(next: number) {
  page.value = Math.min(totalPages.value, Math.max(1, next))
}

function submitAssign() {
  if (!targetGroupId.value) {
    uni.showToast({ title: '请选择目标分组', icon: 'none' })
    return
  }
  if (!selectedIds.value.length) {
    uni.showToast({ title: '请至少选择一台车型', icon: 'none' })
    return
  }
  const result = assignVehiclesToGroup(selectedIds.value, targetGroupId.value, assignMode.value)
  const group = vehicleGroupState.groups.find((item) => item.id === targetGroupId.value)
  uni.showToast({
    title: `已归入「${group?.name || '目标组'}」${result.assigned} 台${result.cleared ? `，清除 ${result.cleared} 台独立配置` : ''}`,
    icon: 'none'
  })
  assignVisible.value = false
}

function formatVehicleMeta(vehicle: Vehicle) {
  return `${vehicle.brand} · ${vehicle.series}`
}
</script>

<template>
  <view class="shell">
    <app-sidebar active="vehicle-group-list" />

    <view class="page">
      <view class="breadcrumb">
        <text>车辆管理</text><text class="sep">/</text><text class="cur">车型分组</text>
      </view>

      <view class="page-head">
        <view>
          <text class="page-title">车型分组</text>
          <text class="page-sub">按组维护 APP 功能模板，组内车型自动继承 · 最终值优先级：单车独立配置 ＞ 组模板 ＞ 默认车型组模板</text>
        </view>
        <view class="head-actions">
          <wd-button v-if="canManage" plain type="primary" size="small" @click="openAssign()">批量归组</wd-button>
          <wd-button v-if="canManage" type="primary" size="small" @click="goEditor()">+ 新建分组</wd-button>
        </view>
      </view>

      <view class="stats-grid">
        <view class="stat-card">
          <text class="stat-label">分组总数</text>
          <text class="stat-value">{{ vehicleGroupStats.groupCount }}</text>
          <text class="stat-hint">含 1 个默认兜底组</text>
        </view>
        <view class="stat-card">
          <text class="stat-label">车型总数</text>
          <text class="stat-value">{{ vehicleGroupStats.total }}</text>
          <text class="stat-hint">共 {{ vehicleGroupStats.terminalTotal }} 个终端设备</text>
        </view>
        <view class="stat-card">
          <text class="stat-label">已归组</text>
          <text class="stat-value">{{ vehicleGroupStats.grouped }}</text>
          <text class="stat-hint">自动继承所属组模板</text>
        </view>
        <view class="stat-card" :class="{ 'stat-card--warn': vehicleGroupStats.ungrouped > 0 }">
          <text class="stat-label">未归组 / 待补配</text>
          <text class="stat-value">{{ vehicleGroupStats.ungrouped }}</text>
          <text class="stat-hint">为空配置巡检待办，可批量归组</text>
        </view>
      </view>

      <view class="inspect-bar">
        <wd-icon name="info" size="16px" color="#1677ff" />
        <text class="inspect-text">车型归属按勾选维护 · 图片在分组内按车辆颜色维护（默认单图，可选大中小），车型侧可单独覆盖 · 双终端车型 {{ vehicleGroupStats.dualTerminalVehicles }} 台。</text>
        <text v-if="canManage && vehicleGroupStats.ungrouped > 0" class="inspect-link" @click="openAssign()">立即归组</text>
      </view>

      <view class="filter-card">
        <view class="filter-line">
          <view class="search-box">
            <wd-icon name="search" size="28rpx" color="rgba(0,0,0,.45)" />
            <input v-model="keyword" class="search-input" placeholder="搜索分组名称 / 备注" placeholder-style="color:rgba(0,0,0,.45)" />
          </view>
        </view>
        <view class="filter-line filter-line--bottom">
          <view class="filter-group">
            <text class="filter-label">状态</text>
            <view class="chip" :class="{ active: filterStatus === '' }" @click="filterStatus = ''">全部</view>
            <view class="chip" :class="{ active: filterStatus === 'enabled' }" @click="filterStatus = 'enabled'">启用</view>
            <view class="chip" :class="{ active: filterStatus === 'disabled' }" @click="filterStatus = 'disabled'">停用</view>
          </view>
          <view class="filter-group">
            <text class="filter-label">空组</text>
            <view class="chip" :class="{ active: !onlyEmpty }" @click="onlyEmpty = false">全部</view>
            <view class="chip" :class="{ active: onlyEmpty }" @click="onlyEmpty = true">只看空组</view>
          </view>
        </view>
      </view>

      <view class="table-meta">
        <text>分组列表</text>
        <text class="table-meta-sub">共 {{ list.length }} 个分组 · 默认组排序置顶</text>
      </view>

      <view class="table-scroll">
        <view class="table-card">
          <view class="table-head">
            <text class="col col-name">分组名称</text>
            <text class="col col-members">成员车型（多选）</text>
            <text class="col col-terminal">终端设备</text>
            <text class="col col-images">组内图片</text>
            <text class="col col-template">功能模板</text>
            <text class="col col-status">状态</text>
            <text class="col col-updated">最近更新</text>
            <text class="col col-action">操作</text>
          </view>

          <block v-if="list.length">
            <view v-for="group in list" :key="group.id" class="table-row">
              <view class="col col-name">
                <view class="name-line">
                  <text class="group-name">{{ group.name }}</text>
                  <text v-if="group.is_default" class="default-tag">默认组</text>
                </view>
                <text class="group-remark">{{ group.remark || '未填写备注' }}</text>
              </view>
              <view class="col col-members">
                <text class="body-text">{{ memberPreview(group) }}</text>
                <text class="secondary-text">共 {{ vehicleCount(group) }} 台车型</text>
              </view>
              <view class="col col-terminal">
                <text class="body-text">{{ groupTerminals(group).total }} 个终端</text>
                <text class="secondary-text">双终端车型 {{ groupTerminals(group).dual }} 台</text>
              </view>
              <view class="col col-images">
                <text class="body-text">{{ groupImageStat(group).count }} 张组图</text>
                <text class="secondary-text">覆盖 {{ groupImageStat(group).colors }} 个颜色</text>
              </view>
              <view class="col col-template">
                <text class="template-text">已配置 {{ templateConfiguredCount(group.id) }} / {{ totalFeatures }} 项</text>
                <text class="secondary-text">较默认模板差异 {{ diffCount(group) }} 项</text>
              </view>
              <view class="col col-status">
                <view v-if="group.is_default" class="status-tag online"><view class="status-dot" />始终启用</view>
                <view v-else class="status-tag" :class="{ online: group.enabled }">
                  <view class="status-dot" />{{ group.enabled ? '启用' : '停用' }}
                </view>
              </view>
              <text class="col col-updated time-text">{{ group.updated_at }}</text>
              <view class="col col-action">
                <view class="action-links">
                  <text class="link" @click="goEditor(group, 'basic')">{{ canManage ? '编辑' : '查看' }}</text>
                  <text class="link" @click="goEditor(group, 'template')">功能模板</text>
                  <text class="link" @click="goEditor(group, 'images')">组内图片</text>
                  <text v-if="canManage && !group.is_default" class="link" :class="{ 'link--danger': group.enabled }" @click="changeStatus(group)">
                    {{ group.enabled ? '停用' : '启用' }}
                  </text>
                </view>
              </view>
            </view>
          </block>

          <view v-else class="empty-row">
            <wd-icon name="search" size="64rpx" color="rgba(0,0,0,.45)" />
            <text class="empty-title">没有匹配的车型分组</text>
            <text class="empty-desc">调整筛选条件，或新建一个分组</text>
          </view>
        </view>
      </view>

      <view class="rule-note">
        <text class="rule-title">继承与同步规则</text>
        <text class="rule-item">1. 一车一组：车型只归属一个分组，避免多模板冲突。</text>
        <text class="rule-item">2. 修改组模板后，组内未标记独立配置的车型立即生效。</text>
        <text class="rule-item">3. 品牌 / 系列 / 型号前缀匹配规则命中后自动落组；匹配不到进入默认车型组。</text>
        <text class="rule-item">4. 外部同步仅回写车型基础资料，不覆盖已配置的功能开关。</text>
      </view>
    </view>

    <!-- 批量归组弹窗 -->
    <view v-if="assignVisible" class="modal-mask" @click.self="closeAssign">
      <view class="modal">
        <view class="modal-head">
          <view>
            <text class="modal-title">批量归组</text>
            <text class="modal-sub">选择目标分组与车型，归组后自动继承目标组功能模板</text>
          </view>
          <text class="modal-close" @click="closeAssign">✕</text>
        </view>

        <view class="modal-body">
          <view class="form-block">
            <text class="block-label">目标分组</text>
            <view class="option-list">
              <view
                v-for="group in vehicleGroupState.groups"
                :key="group.id"
                class="option-chip"
                :class="{ active: targetGroupId === group.id }"
                @click="targetGroupId = group.id"
              >{{ group.name }}{{ group.is_default ? '（默认）' : '' }}</view>
            </view>
          </view>

          <view class="form-block">
            <text class="block-label">套用方式</text>
            <view class="radio-row">
              <view class="radio-item" @click="assignMode = 'keep'">
                <view class="radio-dot" :class="{ active: assignMode === 'keep' }" />
                <text class="radio-text">只补未配置（保留车型独立配置标记）</text>
              </view>
              <view class="radio-item" @click="assignMode = 'overwrite'">
                <view class="radio-dot" :class="{ active: assignMode === 'overwrite' }" />
                <text class="radio-text">覆盖全部（清除独立配置，完全跟随组模板）</text>
              </view>
            </view>
          </view>

          <view class="form-block">
            <view class="block-head">
              <text class="block-label">选择车型</text>
              <text class="select-summary">已选 {{ selectedIds.length }} 台 / 匹配 {{ candidateVehicles.length }} 台</text>
            </view>
            <view class="vehicle-filter">
              <view class="mini-search">
                <wd-icon name="search" size="24rpx" color="rgba(0,0,0,.45)" />
                <input v-model="vehicleKeyword" class="search-input" placeholder="搜索车型名称 / 产品型号 / 防伪码" placeholder-style="color:rgba(0,0,0,.45)" @input="page = 1" />
              </view>
              <view class="chip" :class="{ active: onlyUngrouped }" @click="onlyUngrouped = !onlyUngrouped; page = 1">只看未归组</view>
            </view>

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
                v-for="vehicle in pagedVehicles"
                :key="vehicle.id"
                class="vehicle-row"
                :class="{ selected: isSelected(vehicle) }"
                @click="toggleSelect(vehicle)"
              >
                <view class="vt-col vt-check">
                  <view class="square-check" :class="{ 'square-check--checked': isSelected(vehicle) }">
                    <view v-if="isSelected(vehicle)" class="square-check__tick" />
                  </view>
                </view>
                <view class="vt-col vt-name">
                  <text class="vehicle-name">{{ vehicle.name }}</text>
                  <text class="secondary-text">{{ formatVehicleMeta(vehicle) }}</text>
                </view>
                <text class="vt-col vt-model model-text">{{ vehicle.model_code }}</text>
                <text class="vt-col vt-code model-text">{{ vehicle.anti_fake_code }}</text>
                <view class="vt-col vt-terminal">
                  <text class="terminal-count">{{ terminalCountText(vehicle) }}</text>
                  <text class="terminal-text">{{ terminalSummary(vehicle) }}</text>
                </view>
                <text class="vt-col vt-group group-text">{{ vehicleGroupState.groups.find((g) => g.id === vehicle.group_id)?.name || '未归组' }}</text>
              </view>
              <view v-if="!pagedVehicles.length" class="vehicle-empty">没有匹配的车型</view>
            </view>

            <view class="pager">
              <text class="pager-info">第 {{ page }} / {{ totalPages }} 页</text>
              <view class="pager-btns">
                <text class="pager-btn" :class="{ disabled: page <= 1 }" @click="changePage(page - 1)">上一页</text>
                <text class="pager-btn" :class="{ disabled: page >= totalPages }" @click="changePage(page + 1)">下一页</text>
              </view>
            </view>
          </view>
        </view>

        <view class="modal-foot">
          <text class="foot-hint">归组只调整所属关系，不会覆盖车型已单独维护的差异项</text>
          <view class="foot-actions">
            <wd-button plain type="primary" size="small" @click="closeAssign">取消</wd-button>
            <wd-button type="primary" size="small" @click="submitAssign">确认归组</wd-button>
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
$bg-page: #f5f5f5;
$bg-secondary: #fafafa;
$success: #52c41a;
$warning: #faad14;
$error: #ff4d4f;

.page { min-height: 100vh; background: $bg-page; }
.breadcrumb { display: flex; gap: 6rpx; color: $muted; font-size: 24rpx; .cur { color: $text-main; } }
.page-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 24rpx; margin: 24rpx 0 20rpx; }
.page-title { display: block; color: $text-main; font-size: 44rpx; font-weight: 700; }
.page-sub { display: block; margin-top: 10rpx; color: $muted; font-size: 24rpx; line-height: 1.5; }
.head-actions { display: flex; align-items: center; gap: 12rpx; flex-wrap: wrap; }

.stats-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16rpx; margin-bottom: 16rpx; }
.stat-card { padding: 18rpx 20rpx; background: #fff; border: 2rpx solid $split; border-radius: 16rpx; }
.stat-card--warn { border-color: #ffe58f; background: #fffbe6; }
.stat-label { display: block; color: $muted; font-size: 22rpx; }
.stat-value { display: block; margin-top: 8rpx; color: $text-main; font-size: 40rpx; font-weight: 700; line-height: 1.2; }
.stat-hint { display: block; margin-top: 6rpx; color: $muted; font-size: 20rpx; line-height: 1.45; }

.inspect-bar { display: flex; align-items: center; gap: 10rpx; margin-bottom: 16rpx; padding: 12rpx 16rpx; background: $primary-light; border: 2rpx solid #91caff; border-radius: 12rpx; }
.inspect-text { flex: 1; color: $text-2; font-size: 22rpx; line-height: 1.5; }
.inspect-link { color: $primary; font-size: 22rpx; cursor: pointer; }

.filter-card { margin-bottom: 16rpx; padding: 16rpx 20rpx; background: #fff; border: 2rpx solid $rule; border-radius: 16rpx; }
.filter-line { display: flex; align-items: center; gap: 20rpx; flex-wrap: wrap; }
.filter-line--bottom { margin-top: 12rpx; padding-top: 12rpx; border-top: 2rpx solid $split; }
.search-box { display: flex; align-items: center; gap: 10rpx; width: 390rpx; height: 60rpx; padding: 0 14rpx; border: 2rpx solid $rule; border-radius: 12rpx; box-sizing: border-box; }
.search-input { flex: 1; min-width: 0; height: 100%; color: $text-main; font-size: 24rpx; }
.filter-group { display: flex; align-items: center; gap: 10rpx; flex-wrap: wrap; }
.filter-label { margin-right: 4rpx; color: $text-2; font-size: 23rpx; font-weight: 500; }
.chip { padding: 6rpx 14rpx; color: $text-2; font-size: 22rpx; line-height: 1.4; background: $bg-secondary; border: 2rpx solid transparent; border-radius: 12rpx; cursor: pointer; &.active { color: $primary; font-weight: 500; background: $primary-light; border-color: #91caff; } }

.table-meta { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; margin-bottom: 12rpx; color: $text-main; font-size: 27rpx; font-weight: 600; }
.table-meta-sub { color: $muted; font-size: 20rpx; font-weight: 400; }
.table-scroll { width: 100%; max-width: 100%; overflow-x: auto; white-space: nowrap; }
.table-card { min-width: 1280px; overflow: hidden; background: #fff; border: 1px solid $split; border-radius: 8px; }
.table-head, .table-row { display: flex; align-items: center; padding: 12px 16px; border-bottom: 1px solid $split; }
.table-head { color: $text-2; font-size: 14px; font-weight: 500; background: $bg-secondary; }
.table-row { min-height: 76px; color: $text-2; font-size: 14px; white-space: normal; &:last-child { border-bottom: 0; } &:hover { background: $bg-secondary; } }
.col { flex-shrink: 0; padding: 0 8px; }
.col-name { width: 260px; }
.col-members { width: 250px; }
.col-terminal { width: 170px; }
.col-images { width: 160px; }
.col-template { width: 200px; }
.col-status { width: 100px; }
.col-updated { width: 150px; }
.col-action { flex: 1; min-width: 170px; }
.name-line { display: flex; align-items: center; gap: 10rpx; flex-wrap: wrap; }
.group-name { color: $text-main; font-size: 25rpx; font-weight: 600; }
.default-tag { padding: 2rpx 10rpx; color: $primary; font-size: 19rpx; background: $primary-light; border-radius: 6rpx; }
.group-remark { display: block; margin-top: 6rpx; color: $muted; font-size: 20rpx; line-height: 1.5; white-space: normal; }
.body-text { color: $text-2; font-size: 22rpx; }
.secondary-text { display: block; margin-top: 4rpx; color: $muted; font-size: 20rpx; line-height: 1.45; }
.count-value { color: $text-main; font-size: 28rpx; font-weight: 600; }.template-text { display: block; color: $text-2; font-size: 22rpx; }
.status-tag { display: inline-flex; align-items: center; gap: 8rpx; padding: 4rpx 12rpx; color: $muted; font-size: 20rpx; background: $bg-secondary; border-radius: 12rpx; &.online { color: $success; background: #f6ffed; } }
.status-dot { width: 10rpx; height: 10rpx; background: currentColor; border-radius: 50%; }
.time-text { color: $muted; font-size: 19rpx; line-height: 1.55; }
.action-links { display: flex; align-items: center; gap: 16rpx; flex-wrap: wrap; }
.link { color: $primary; font-size: 22rpx; cursor: pointer; &:hover { color: $primary-hover; } }
.link--danger { color: $error; }
.empty-row { display: flex; flex-direction: column; align-items: center; gap: 14rpx; padding: 70rpx 24rpx; color: $muted; }

.rule-note { margin-top: 16rpx; padding: 16rpx 20rpx; background: #fff; border: 2rpx solid $split; border-radius: 12rpx; }
.rule-title { display: block; margin-bottom: 8rpx; color: $text-main; font-size: 24rpx; font-weight: 600; }
.rule-item { display: block; color: $text-2; font-size: 21rpx; line-height: 1.7; }

/* 弹窗 */
.modal-mask { position: fixed; inset: 0; z-index: 300; display: flex; align-items: center; justify-content: center; padding: 24rpx; background: rgba(0, 0, 0, .45); }
.modal { width: 1080rpx; max-width: 96vw; max-height: 88vh; display: flex; flex-direction: column; background: #fff; border-radius: 16rpx; overflow: hidden; }
.modal-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; padding: 20rpx 24rpx; border-bottom: 2rpx solid $split; }
.modal-title { display: block; color: $text-main; font-size: 30rpx; font-weight: 600; }
.modal-sub { display: block; margin-top: 6rpx; color: $muted; font-size: 21rpx; }
.modal-close { color: $muted; font-size: 30rpx; line-height: 1; cursor: pointer; }
.modal-body { flex: 1; overflow-y: auto; padding: 18rpx 24rpx; }
.modal-foot { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; padding: 16rpx 24rpx; border-top: 2rpx solid $split; }
.foot-hint { color: $muted; font-size: 20rpx; }
.foot-actions { display: flex; gap: 12rpx; }
.form-block { margin-bottom: 18rpx; }
.block-head { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.block-label { display: block; margin-bottom: 10rpx; color: $text-main; font-size: 24rpx; font-weight: 600; }
.option-list { display: flex; flex-wrap: wrap; gap: 10rpx; }
.option-chip { padding: 6rpx 16rpx; color: $text-2; background: $bg-secondary; border: 2rpx solid transparent; border-radius: 999rpx; font-size: 22rpx; cursor: pointer; &.active { color: $primary; background: $primary-light; border-color: #91caff; font-weight: 500; } }
.radio-row { display: flex; flex-direction: column; gap: 10rpx; }
.radio-item { display: flex; align-items: center; gap: 10rpx; cursor: pointer; }
.radio-dot { width: 26rpx; height: 26rpx; flex-shrink: 0; border: 2rpx solid $rule; border-radius: 50%; position: relative; box-sizing: border-box; &.active { border-color: $primary; &::after { content: ''; position: absolute; inset: 4rpx; background: $primary; border-radius: 50%; } } }
.radio-text { color: $text-2; font-size: 22rpx; }
.select-summary { color: $primary; font-size: 21rpx; }
.vehicle-filter { display: flex; align-items: center; gap: 8rpx; flex-wrap: wrap; margin-bottom: 10rpx; }
.mini-search { display: flex; align-items: center; gap: 8rpx; width: 280rpx; height: 52rpx; padding: 0 12rpx; border: 2rpx solid $rule; border-radius: 10rpx; box-sizing: border-box; }
.vehicle-table { border: 2rpx solid $split; border-radius: 12rpx; overflow: hidden; }
.vehicle-head, .vehicle-row { display: flex; align-items: center; gap: 10rpx; padding: 10rpx 14rpx; border-bottom: 2rpx solid $split; }
.vehicle-head { color: $text-2; background: $bg-secondary; font-size: 21rpx; font-weight: 500; }
.vehicle-row { cursor: pointer; &:last-child { border-bottom: 0; } &.selected { background: $primary-light; } }
.vt-col { flex-shrink: 0; }
.vt-check { width: 44rpx; display: flex; align-items: center; }
.vt-name { flex: 1; min-width: 0; }
.vt-model { width: 160rpx; }
.vt-code { width: 210rpx; }
.vt-terminal { width: 250rpx; }
.vt-group { width: 140rpx; }
.vehicle-name { display: block; color: $text-main; font-size: 22rpx; font-weight: 500; }
.terminal-count { display: block; color: $text-2; font-size: 20rpx; }
.terminal-text { display: block; margin-top: 2rpx; color: $muted; font-size: 19rpx; line-height: 1.4; white-space: normal; }
.model-text { color: $muted; font-size: 20rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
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
  .search-box { width: 100%; }
  .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .modal { width: 96vw; }
}
</style>
