<script setup lang="ts">
import { computed, ref } from 'vue'
import { hasPermission } from '@/system/auth'
import { imageSizeLabel, terminalCountText, terminalSummary, type Vehicle } from '@/vehicle-group/model'
import {
  getVehicleGroup,
  resolveVehicleImages,
  vehicleGroupState,
  vehicleGroupStats,
  vehicleImageStats
} from '@/vehicle-group/store'

const keyword = ref('')
const groupFilter = ref('all')
const imageFilter = ref<'all' | 'complete' | 'missing' | 'overridden'>('all')
const page = ref(1)
const pageSize = 10
const canManage = computed(() => hasPermission('vehicle.manage'))
const canManageImage = computed(() => hasPermission('vehicle_image.manage'))

const rows = computed(() =>
  vehicleGroupState.vehicles.map((vehicle) => ({
    vehicle,
    groupName: getVehicleGroup(vehicle.group_id)?.name || '',
    overrideCount: vehicle.feature_values ? Object.keys(vehicle.feature_values).length : 0,
    image: resolveVehicleImages(vehicle.id)!
  }))
)

const list = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return rows.value.filter(({ vehicle, image, overrideCount }) => {
    if (kw && !vehicle.name.toLowerCase().includes(kw) && !vehicle.model_code.toLowerCase().includes(kw) && !vehicle.anti_fake_code.toLowerCase().includes(kw)) return false
    if (groupFilter.value === 'none' && vehicle.group_id) return false
    if (groupFilter.value !== 'all' && groupFilter.value !== 'none' && vehicle.group_id !== groupFilter.value) return false
    if (imageFilter.value === 'complete' && image.missing.length) return false
    if (imageFilter.value === 'missing' && !image.missing.length) return false
    if (imageFilter.value === 'overridden' && !overrideCount) return false
    return true
  })
})

const totalPages = computed(() => Math.max(1, Math.ceil(list.value.length / pageSize)))
const pagedList = computed(() => {
  const start = (page.value - 1) * pageSize
  return list.value.slice(start, start + pageSize)
})

const overrideVehicles = computed(() => rows.value.filter((row) => row.overrideCount > 0).length)

const stats = computed(() => ({
  total: vehicleGroupState.vehicles.length,
  grouped: vehicleGroupStats.value.grouped,
  overridden: overrideVehicles.value,
  missing: vehicleImageStats.value.missing
}))

function changePage(next: number) {
  page.value = Math.min(totalPages.value, Math.max(1, next))
}

function resetPage() {
  page.value = 1
}

function setGroupFilter(value: string) {
  groupFilter.value = value
  resetPage()
}

function setImageFilter(value: 'all' | 'complete' | 'missing' | 'overridden') {
  imageFilter.value = value
  resetPage()
}

function goEditor(vehicle: Vehicle, tab: 'basic' | 'feature' | 'images') {
  const url = `/pages/vehicle/editor?id=${vehicle.id}&tab=${tab}`
  uni.navigateTo({ url, fail: () => uni.reLaunch({ url }) })
}
</script>

<template>
  <view class="shell">
    <app-sidebar active="vehicle-list" />

    <view class="page">
      <view class="breadcrumb">
        <text>车辆管理</text><text class="sep">/</text><text class="cur">车型管理</text>
      </view>

      <view class="page-head">
        <view>
          <text class="page-title">车型管理</text>
          <text class="page-sub">单车型维护基础资料、APP 功能配置与车型图片配置 · 默认继承所属分组，可单独覆盖</text>
        </view>
      </view>

      <view class="stats-grid">
        <view class="stat-card">
          <text class="stat-label">车型总数</text>
          <text class="stat-value">{{ stats.total }}</text>
          <text class="stat-hint">外部同步车型汇总</text>
        </view>
        <view class="stat-card">
          <text class="stat-label">已归组</text>
          <text class="stat-value">{{ stats.grouped }}</text>
          <text class="stat-hint">继承所属分组模板与图片</text>
        </view>
        <view class="stat-card">
          <text class="stat-label">APP 功能自定义</text>
          <text class="stat-value">{{ stats.overridden }}</text>
          <text class="stat-hint">存在单车型功能覆盖</text>
        </view>
        <view class="stat-card" :class="{ 'stat-card--warn': stats.missing > 0 }">
          <text class="stat-label">图片待补充</text>
          <text class="stat-value">{{ stats.missing }}</text>
          <text class="stat-hint">分组同颜色图片缺失或未归组</text>
        </view>
      </view>

      <view class="filter-card">
        <view class="filter-line">
          <view class="search-box">
            <wd-icon name="search" size="28rpx" color="rgba(0,0,0,.45)" />
            <input
              v-model="keyword"
              class="search-input"
              placeholder="搜索车型名称 / 产品型号 / 防伪码"
              placeholder-style="color:rgba(0,0,0,.45)"
              @input="resetPage"
            />
          </view>
          <view class="filter-group">
            <text class="filter-label">图片状态</text>
            <view class="chip" :class="{ active: imageFilter === 'all' }" @click="setImageFilter('all')">全部</view>
            <view class="chip" :class="{ active: imageFilter === 'complete' }" @click="setImageFilter('complete')">图片齐全</view>
            <view class="chip" :class="{ active: imageFilter === 'missing' }" @click="setImageFilter('missing')">缺图</view>
            <view class="chip" :class="{ active: imageFilter === 'overridden' }" @click="setImageFilter('overridden')">有自定义</view>
          </view>
        </view>
        <view class="filter-line filter-line--second">
          <view class="filter-group">
            <text class="filter-label">所属分组</text>
            <view class="chip" :class="{ active: groupFilter === 'all' }" @click="setGroupFilter('all')">全部</view>
            <view
              v-for="group in vehicleGroupState.groups"
              :key="group.id"
              class="chip"
              :class="{ active: groupFilter === group.id }"
              @click="setGroupFilter(group.id)"
            >{{ group.name }}</view>
            <view class="chip" :class="{ active: groupFilter === 'none' }" @click="setGroupFilter('none')">未归组</view>
          </view>
        </view>
      </view>

      <view class="table-meta">
        <text>车型列表</text>
        <text class="table-meta-sub">共 {{ list.length }} 台车型 · 图片与功能默认跟随分组</text>
      </view>

      <view class="table-scroll">
        <view class="table-card">
          <view class="table-head">
            <text class="col col-name">车型名称</text>
            <text class="col col-model">产品型号</text>
            <text class="col col-code">防伪码</text>
            <text class="col col-color">颜色</text>
            <text class="col col-group">所属分组</text>
            <text class="col col-terminal">终端</text>
            <text class="col col-feature">APP 功能配置</text>
            <text class="col col-images">车型图片</text>
            <text class="col col-action">操作</text>
          </view>

          <block v-if="pagedList.length">
            <view v-for="row in pagedList" :key="row.vehicle.id" class="table-row">
              <view class="col col-name">
                <text class="name-text">{{ row.vehicle.name }}</text>
                <text class="secondary-text">{{ row.vehicle.brand }} · {{ row.vehicle.series }}</text>
              </view>
              <text class="col col-model">{{ row.vehicle.model_code }}</text>
              <text class="col col-code secondary-text">{{ row.vehicle.anti_fake_code }}</text>
              <text class="col col-color color-text">{{ row.vehicle.color }}</text>
              <view class="col col-group">
                <text v-if="row.groupName" class="group-text">{{ row.groupName }}</text>
                <text v-else class="muted-text">未归组</text>
              </view>
              <view class="col col-terminal">
                <text class="body-text">{{ terminalCountText(row.vehicle) }}</text>
                <text class="secondary-text">{{ terminalSummary(row.vehicle) }}</text>
              </view>
              <view class="col col-feature">
                <text v-if="row.overrideCount" class="own-tag">自定义 {{ row.overrideCount }} 项</text>
                <text v-else class="body-text">跟随分组模板</text>
              </view>
              <view class="col col-images">
                <view class="slot-list">
                  <view v-for="slot in row.image.slots" :key="slot.size" class="slot">
                    <image v-if="slot.image" class="slot-thumb" :src="slot.image.url" mode="aspectFill" />
                    <view v-else class="slot-placeholder">
                      <text class="slot-placeholder-text">缺{{ imageSizeLabel(slot.size) }}</text>
                    </view>
                    <text class="slot-label" :class="{ 'slot-label--own': slot.source === 'vehicle' }">
                      {{ imageSizeLabel(slot.size) }}{{ slot.source === 'vehicle' ? ' · 覆盖' : '' }}
                    </text>
                  </view>
                </view>
              </view>
              <view class="col col-action">
                <view class="action-links">
                  <text class="link" @click="goEditor(row.vehicle, 'basic')">{{ canManage ? '编辑' : '查看' }}</text>
                  <text class="link" @click="goEditor(row.vehicle, 'feature')">APP 功能配置</text>
                  <text class="link" @click="goEditor(row.vehicle, 'images')">{{ canManageImage ? '车型图片配置' : '查看图片' }}</text>
                </view>
              </view>
            </view>
          </block>

          <view v-else class="empty-row">
            <wd-icon name="search" size="64rpx" color="rgba(0,0,0,.45)" />
            <text class="empty-title">没有匹配的车型</text>
            <text class="empty-desc">调整搜索关键字、分组、颜色或图片状态后重试</text>
          </view>
        </view>
      </view>

      <view class="pager">
        <text class="pager-info">共 {{ list.length }} 条 · 第 {{ page }} / {{ totalPages }} 页</text>
        <view class="pager-btns">
          <text class="pager-btn" :class="{ disabled: page <= 1 }" @click="changePage(page - 1)">上一页</text>
          <text class="pager-btn" :class="{ disabled: page >= totalPages }" @click="changePage(page + 1)">下一页</text>
        </view>
      </view>

      <view class="rule-note">
        <text class="rule-title">继承与覆盖规则</text>
        <text class="rule-item">1. 车型分组维护分组信息、分组功能模板与分组图片（按车辆颜色维护，默认单图，可选大中小）。</text>
        <text class="rule-item">2. 车型默认继承所属分组的功能模板与同颜色图片，单车型可单独覆盖，优先级：单车型 ＞ 分组 ＞ 默认分组。</text>
        <text class="rule-item">3. 车型编辑仅更新基础资料，不影响已有功能覆盖与图片覆盖。</text>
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
$error: #ff4d4f;

.page { min-height: 100vh; background: $bg-page; }
.breadcrumb { display: flex; gap: 6rpx; color: $muted; font-size: 24rpx; .cur { color: $text-main; } }
.page-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 24rpx; margin: 24rpx 0 20rpx; }
.page-title { display: block; color: $text-main; font-size: 44rpx; font-weight: 700; }
.page-sub { display: block; margin-top: 10rpx; color: $muted; font-size: 24rpx; line-height: 1.5; }

.stats-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16rpx; margin-bottom: 16rpx; }
.stat-card { padding: 18rpx 20rpx; background: #fff; border: 2rpx solid $split; border-radius: 16rpx; }
.stat-card--warn { border-color: #ffe58f; background: #fffbe6; }
.stat-label { display: block; color: $muted; font-size: 22rpx; }
.stat-value { display: block; margin-top: 8rpx; color: $text-main; font-size: 40rpx; font-weight: 700; line-height: 1.2; }
.stat-hint { display: block; margin-top: 6rpx; color: $muted; font-size: 20rpx; line-height: 1.45; }

.filter-card { margin-bottom: 16rpx; padding: 16rpx 20rpx; background: #fff; border: 2rpx solid $rule; border-radius: 16rpx; }
.filter-line { display: flex; align-items: center; gap: 20rpx; flex-wrap: wrap; }
.filter-line--second { margin-top: 12rpx; padding-top: 12rpx; border-top: 2rpx solid $split; }
.search-box { display: flex; align-items: center; gap: 10rpx; width: 420rpx; height: 60rpx; padding: 0 14rpx; border: 2rpx solid $rule; border-radius: 12rpx; box-sizing: border-box; }
.search-input { flex: 1; min-width: 0; height: 100%; color: $text-main; font-size: 24rpx; }
.filter-group { display: flex; align-items: center; gap: 10rpx; flex-wrap: wrap; }
.filter-label { margin-right: 4rpx; color: $text-2; font-size: 23rpx; font-weight: 500; }
.chip { padding: 6rpx 14rpx; color: $text-2; font-size: 22rpx; line-height: 1.4; background: $bg-secondary; border: 2rpx solid transparent; border-radius: 12rpx; cursor: pointer; &.active { color: $primary; font-weight: 500; background: $primary-light; border-color: #91caff; } }

.table-meta { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; margin-bottom: 12rpx; color: $text-main; font-size: 27rpx; font-weight: 600; }
.table-meta-sub { color: $muted; font-size: 20rpx; font-weight: 400; }
.table-scroll { width: 100%; max-width: 100%; overflow-x: auto; white-space: nowrap; }
.table-card { min-width: 1560px; overflow: hidden; background: #fff; border: 1px solid $split; border-radius: 8px; }
.table-head, .table-row { display: flex; align-items: center; padding: 12px 16px; border-bottom: 1px solid $split; }
.table-head { color: $text-2; font-size: 14px; font-weight: 500; background: $bg-secondary; }
.table-row { min-height: 92px; color: $text-2; font-size: 14px; white-space: normal; &:last-child { border-bottom: 0; } &:hover { background: $bg-secondary; } }
.col { flex-shrink: 0; padding: 0 8px; }
.col-name { width: 210px; }
.col-model { width: 130px; }
.col-code { width: 180px; }
.col-color { width: 90px; }
.col-group { width: 140px; }
.col-terminal { width: 220px; }
.col-feature { width: 160px; }
.col-images { width: 300px; }
.col-action { flex: 1; min-width: 230px; }
.name-text { display: block; color: $text-main; font-size: 24rpx; font-weight: 600; }
.secondary-text { display: block; margin-top: 4rpx; color: $muted; font-size: 20rpx; line-height: 1.45; }
.body-text { color: $text-2; font-size: 22rpx; }
.color-text { color: $text-2; font-size: 21rpx; }
.group-text { color: $text-main; font-size: 21rpx; }
.muted-text { color: $muted; font-size: 21rpx; }
.own-tag { padding: 3rpx 10rpx; color: $primary; font-size: 19rpx; background: $primary-light; border-radius: 6rpx; }
.slot-list { display: flex; align-items: flex-start; gap: 10rpx; }
.slot { width: 88rpx; }
.slot-thumb { width: 88rpx; height: 52rpx; background: $bg-secondary; border: 2rpx solid $split; border-radius: 8rpx; }
.slot-placeholder { display: flex; align-items: center; justify-content: center; width: 88rpx; height: 52rpx; border: 2rpx dashed $rule; border-radius: 8rpx; box-sizing: border-box; }
.slot-placeholder-text { color: $muted; font-size: 17rpx; }
.slot-label { display: block; margin-top: 4rpx; color: $muted; font-size: 17rpx; }
.slot-label--own { color: $primary; }
.action-links { display: flex; align-items: center; gap: 14rpx; flex-wrap: wrap; }
.link { color: $primary; font-size: 22rpx; cursor: pointer; &:hover { color: $primary-hover; } }
.empty-row { display: flex; flex-direction: column; align-items: center; gap: 14rpx; padding: 70rpx 24rpx; color: $muted; }
.empty-title { color: $text-2; font-size: 24rpx; }
.empty-desc { color: $muted; font-size: 21rpx; }

.pager { display: flex; align-items: center; justify-content: space-between; margin-top: 14rpx; }
.pager-info { color: $muted; font-size: 21rpx; }
.pager-btns { display: flex; gap: 10rpx; }
.pager-btn { padding: 4rpx 16rpx; color: $primary; font-size: 21rpx; background: $primary-light; border-radius: 8rpx; cursor: pointer; &.disabled { color: $muted; background: $bg-secondary; pointer-events: none; } }

.rule-note { margin-top: 16rpx; padding: 16rpx 20rpx; background: #fff; border: 2rpx solid $split; border-radius: 12rpx; }
.rule-title { display: block; margin-bottom: 8rpx; color: $text-main; font-size: 24rpx; font-weight: 600; }
.rule-item { display: block; color: $text-2; font-size: 21rpx; line-height: 1.7; }

@media (max-width: 1100px) {
  .search-box { width: 100%; }
  .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
