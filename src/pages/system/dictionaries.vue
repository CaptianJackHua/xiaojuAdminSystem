<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { dictState, getDictItems, saveDictItem, saveDictType, toggleDictItem, updateDictType } from '@/system/dict'

const typeKeyword = ref('')
const itemKeyword = ref('')
const selectedTypeCode = ref(dictState.types[0]?.code || '')
const showTypeEditor = ref(false)
const showItemEditor = ref(false)
const typeForm = reactive({ originalCode: '', code: '', name: '', enabled: true })
const itemForm = reactive({ id: '', typeCode: '', value: '', label: '', sort: 0, enabled: true, year: '', tags: '', terminalType: '' })
const types = computed(() => dictState.types.filter((type) => !typeKeyword.value.trim() || `${type.name}${type.code}`.toLowerCase().includes(typeKeyword.value.trim().toLowerCase())))
const selectedType = computed(() => dictState.types.find((type) => type.code === selectedTypeCode.value))
const items = computed(() => getDictItems(selectedTypeCode.value, true).filter((item) => {
  const key = itemKeyword.value.trim().toLowerCase()
  return !key || item.label.toLowerCase().includes(key) || item.value.toLowerCase().includes(key)
}))
function selectType(code: string) { selectedTypeCode.value = code; itemKeyword.value = '' }
function openTypeCreate() { Object.assign(typeForm, { originalCode: '', code: '', name: '', enabled: true }); showTypeEditor.value = true }
function openTypeEdit() {
  if (!selectedType.value) return
  Object.assign(typeForm, { originalCode: selectedType.value.code, code: selectedType.value.code, name: selectedType.value.name, enabled: selectedType.value.enabled })
  showTypeEditor.value = true
}
function submitType() {
  const result = typeForm.originalCode ? updateDictType(typeForm.originalCode, typeForm.name, typeForm.enabled) : saveDictType({ code: typeForm.code, name: typeForm.name })
  uni.showToast({ title: result.message, icon: result.ok ? 'success' : 'none' })
  if (result.ok) { if (!typeForm.originalCode) selectedTypeCode.value = typeForm.code.trim(); showTypeEditor.value = false }
}
function openItemCreate() {
  if (!selectedType.value) return
  if (!selectedType.value.extensible) { uni.showToast({ title: '固定业务枚举不可新增值，仅可改名、排序或启停', icon: 'none' }); return }
  const nextSort = Math.max(0, ...getDictItems(selectedTypeCode.value, true).map((item) => item.sort)) + 10
  Object.assign(itemForm, { id: '', typeCode: selectedTypeCode.value, value: '', label: '', sort: nextSort, enabled: true, year: '', tags: '', terminalType: '' })
  showItemEditor.value = true
}
function openItemEdit(id: string) {
  const item = dictState.items.find((entry) => entry.id === id)
  if (!item) return
  Object.assign(itemForm, { id: item.id, typeCode: item.typeCode, value: item.value, label: item.label, sort: item.sort, enabled: item.enabled, year: item.extra.year || '', tags: item.extra.tags || '', terminalType: item.extra.type || '' })
  showItemEditor.value = true
}
function submitItem() {
  const extra: Record<string, string> = {}
  if (itemForm.typeCode === 'car_model') { extra.year = itemForm.year.trim(); extra.tags = itemForm.tags.trim() }
  if (itemForm.typeCode === 'terminal') extra.type = itemForm.terminalType.trim()
  const result = saveDictItem({ ...itemForm, extra })
  uni.showToast({ title: result.message, icon: result.ok ? 'success' : 'none' })
  if (result.ok) showItemEditor.value = false
}
function changeStatus(id: string) { const result = toggleDictItem(id); uni.showToast({ title: result.message, icon: 'none' }) }
</script>

<template>
  <view class="shell"><app-sidebar active="system-dictionaries" /><view class="page">
    <view class="page-head"><view><text class="page-title">字典管理</text><text class="page-sub">动态维护表单选项；字典值创建后固定，停用不会影响历史数据展示</text></view><wd-button type="primary" size="small" @click="openTypeCreate">新增字典类型</wd-button></view>
    <view class="dict-layout">
      <view class="panel type-panel">
        <view class="panel-head"><text class="panel-title">字典类型</text><text class="panel-count">{{ types.length }}</text></view>
        <view class="search-wrap"><input v-model="typeKeyword" class="search" placeholder="搜索名称或编码" /></view>
        <scroll-view scroll-y class="type-scroll"><view v-for="type in types" :key="type.code" class="type-item" :class="{ active: selectedTypeCode === type.code }" @click="selectType(type.code)"><view><text class="type-name">{{ type.name }}</text><text class="type-code">{{ type.code }}</text></view><view class="type-meta"><text v-if="!type.extensible" class="fixed-tag">固定枚举</text><text class="type-status" :class="{ disabled: !type.enabled }">{{ type.enabled ? '启用' : '停用' }}</text></view></view></scroll-view>
      </view>
      <view class="panel item-panel">
        <view class="panel-head"><view><text class="panel-title">{{ selectedType?.name || '字典项' }}</text><text class="panel-sub">{{ selectedType?.code }} · {{ selectedType?.extensible ? '可扩展字典值' : '固定业务枚举，不可新增值' }}</text></view><view class="head-actions"><wd-button plain size="small" @click="openTypeEdit">编辑类型</wd-button><wd-button type="primary" size="small" :disabled="!selectedType?.extensible" @click="openItemCreate">新增字典项</wd-button></view></view>
        <view class="item-toolbar"><input v-model="itemKeyword" class="search" placeholder="搜索显示名称或字典值" /><text class="history-tip">已停用项仍可用于历史数据回显</text></view>
        <view class="item-table"><view class="item-row item-header"><text>显示名称</text><text>字典值</text><text>排序</text><text>扩展信息</text><text>状态</text><text>操作</text></view><view v-for="item in items" :key="item.id" class="item-row"><view class="label-cell"><text>{{ item.label }}</text><text v-if="item.builtIn" class="built-in">内置</text></view><text class="value-cell">{{ item.value }}</text><text>{{ item.sort }}</text><text class="extra-cell">{{ Object.entries(item.extra).map(([key,value]) => `${key}: ${value}`).join('；') || '—' }}</text><text class="item-status" :class="{ disabled: !item.enabled }">{{ item.enabled ? '启用' : '停用' }}</text><view class="row-actions"><text @click="openItemEdit(item.id)">编辑</text><text @click="changeStatus(item.id)">{{ item.enabled ? '停用' : '启用' }}</text></view></view><view v-if="!items.length" class="empty">暂无字典项</view></view>
      </view>
    </view>
  </view>
  <view v-if="showTypeEditor" class="modal-mask" @click="showTypeEditor = false"><view class="modal" @click.stop><view class="modal-head"><text>{{ typeForm.originalCode ? '编辑字典类型' : '新增字典类型' }}</text><text class="close" @click="showTypeEditor = false">×</text></view><view class="modal-body"><view class="field"><text class="label">字典编码 *</text><input v-model="typeForm.code" class="input" :disabled="!!typeForm.originalCode" placeholder="如 scene_type" /></view><view class="field"><text class="label">字典名称 *</text><input v-model="typeForm.name" class="input" placeholder="请输入显示名称" /></view><view v-if="typeForm.originalCode" class="enabled-row"><text>启用该类型</text><wd-switch v-model="typeForm.enabled" size="20px" /></view><text v-else class="form-tip">自定义类型默认支持扩展字典项，创建后编码不可修改。</text></view><view class="modal-footer"><wd-button plain size="small" @click="showTypeEditor = false">取消</wd-button><wd-button type="primary" size="small" @click="submitType">保存</wd-button></view></view></view>
  <view v-if="showItemEditor" class="modal-mask" @click="showItemEditor = false"><view class="modal" @click.stop><view class="modal-head"><text>{{ itemForm.id ? '编辑字典项' : '新增字典项' }}</text><text class="close" @click="showItemEditor = false">×</text></view><view class="modal-body"><view class="field"><text class="label">字典值 *</text><input v-model="itemForm.value" class="input" :disabled="!!itemForm.id" placeholder="创建后不可修改" /></view><view class="field"><text class="label">显示名称 *</text><input v-model="itemForm.label" class="input" /></view><view class="field"><text class="label">排序值</text><input v-model="itemForm.sort" class="input" type="number" /></view><view v-if="itemForm.typeCode === 'car_model'" class="form-grid"><view class="field"><text class="label">车型年份</text><input v-model="itemForm.year" class="input" /></view><view class="field"><text class="label">标签（逗号分隔）</text><input v-model="itemForm.tags" class="input" /></view></view><view v-if="itemForm.typeCode === 'terminal'" class="field"><text class="label">终端类型</text><input v-model="itemForm.terminalType" class="input" placeholder="如 车机 / 手机 / 仪表" /></view><view class="enabled-row"><text>启用该字典项</text><wd-switch v-model="itemForm.enabled" size="20px" /></view></view><view class="modal-footer"><wd-button plain size="small" @click="showItemEditor = false">取消</wd-button><wd-button type="primary" size="small" @click="submitItem">保存</wd-button></view></view></view>
  </view>
</template>

<style lang="scss" scoped>
.page { min-height: 100vh; background: #f5f5f5; }
.page-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 24rpx; margin-bottom: 24rpx; }
.page-title { display: block; }
.page-sub { display: block; margin-top: 8rpx; }
.dict-layout { height: calc(100vh - 240rpx); min-height: 560rpx; display: grid; grid-template-columns: 330rpx minmax(0,1fr); gap: 16rpx; }
.panel { min-height: 0; overflow: hidden; background: #fff; border: 2rpx solid #f0f0f0; border-radius: 16rpx; box-shadow: 0 4rpx 16rpx rgba(0,0,0,.06); }
.type-panel { display: flex; flex-direction: column; }
.panel-head { min-height: 72rpx; padding: 18rpx 20rpx; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; border-bottom: 2rpx solid #f0f0f0; }
.panel-title { display: block; color: rgba(0,0,0,.88); font-size: 27rpx; font-weight: 600; }
.panel-count { min-width: 32rpx; padding: 2rpx 8rpx; text-align: center; color: rgba(0,0,0,.45); background: #f5f5f5; border-radius: 16rpx; font-size: 18rpx; }
.panel-sub { display: block; margin-top: 4rpx; color: rgba(0,0,0,.45); font-size: 18rpx; }
.search-wrap { padding: 14rpx 16rpx; }
.search { height: 64rpx; padding: 0 14rpx; color: rgba(0,0,0,.88); background: #fff; border: 2rpx solid #d9d9d9; border-radius: 12rpx; box-sizing: border-box; font-size: 21rpx; transition: border-color .2s, box-shadow .2s; }
.search:focus, .input:focus { border-color: #1677ff; box-shadow: 0 0 0 4rpx rgba(22,119,255,.1); outline: none; }
.type-scroll { flex: 1; min-height: 0; }
.type-item { padding: 16rpx; display: flex; align-items: center; justify-content: space-between; gap: 8rpx; border-left: 4rpx solid transparent; cursor: pointer; transition: background .2s; }
.type-item:hover { background: #fafafa; }
.type-item.active, .type-item.active:hover { background: #e6f4ff; border-left-color: #1677ff; }
.type-name { display: block; color: rgba(0,0,0,.88); font-size: 23rpx; }
.type-code { display: block; margin-top: 4rpx; color: rgba(0,0,0,.45); font-size: 17rpx; }
.type-meta { display: flex; flex-direction: column; align-items: flex-end; gap: 6rpx; }
.fixed-tag { color: rgba(0,0,0,.45); font-size: 16rpx; }
.type-status, .item-status { color: #52c41a; }
.type-status { font-size: 18rpx; }
.type-status.disabled, .item-status.disabled { color: #ff4d4f; }
.item-panel { display: flex; flex-direction: column; }
.head-actions { display: flex; gap: 8rpx; }
.item-toolbar { padding: 14rpx 20rpx; display: flex; align-items: center; gap: 20rpx; }
.item-toolbar .search { width: 340rpx; }
.history-tip { margin-left: auto; color: rgba(0,0,0,.45); font-size: 18rpx; }
.item-table { flex: 1; min-height: 0; overflow: auto; border-top: 2rpx solid #f0f0f0; }
.item-row { min-width: 850rpx; min-height: 66rpx; padding: 12rpx 20rpx; display: grid; grid-template-columns: 1.15fr 1.25fr .45fr 1.2fr .5fr .65fr; align-items: center; gap: 14rpx; color: rgba(0,0,0,.65); background: #fff; border-bottom: 2rpx solid #f0f0f0; font-size: 20rpx; transition: background .2s; }
.item-row:not(.item-header):hover { background: #fafafa; }
.item-header, .item-header:hover { position: sticky; top: 0; z-index: 1; color: rgba(0,0,0,.88); background: #fafafa; font-weight: 500; }
.label-cell { display: flex; align-items: center; gap: 6rpx; color: rgba(0,0,0,.88); }
.built-in { padding: 2rpx 6rpx; color: rgba(0,0,0,.45); background: #f5f5f5; border-radius: 8rpx; font-size: 15rpx; }
.value-cell { color: #1677ff; }
.extra-cell { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: rgba(0,0,0,.45); font-size: 17rpx; }
.row-actions { display: flex; gap: 12rpx; color: #1677ff; }
.row-actions text { cursor: pointer; }
.row-actions text:hover { color: #4096ff; }
.empty { padding: 60rpx; text-align: center; color: rgba(0,0,0,.45); }
.modal-mask { position: fixed; z-index: 300; inset: 0; display: flex; align-items: center; justify-content: center; padding: 30rpx; background: rgba(0,0,0,.45); }
.modal { width: 600rpx; max-height: calc(100vh - 60rpx); display: flex; flex-direction: column; overflow: hidden; background: #fff; border-radius: 16rpx; box-shadow: 0 12rpx 32rpx rgba(0,0,0,.12); }
.modal-head { flex-shrink: 0; padding: 20rpx 26rpx; display: flex; justify-content: space-between; color: rgba(0,0,0,.88); border-bottom: 2rpx solid #f0f0f0; font-size: 28rpx; font-weight: 600; }
.close { color: rgba(0,0,0,.45); font-size: 40rpx; cursor: pointer; }
.close:hover { color: rgba(0,0,0,.88); }
.modal-body { flex: 1; min-height: 0; padding: 24rpx 26rpx; overflow-y: auto; }
.field { margin-bottom: 18rpx; }
.label { display: block; margin-bottom: 8rpx; color: rgba(0,0,0,.88); font-size: 22rpx; }
.input { height: 64rpx; padding: 0 14rpx; color: rgba(0,0,0,.88); background: #fff; border: 2rpx solid #d9d9d9; border-radius: 12rpx; box-sizing: border-box; font-size: 23rpx; transition: border-color .2s, box-shadow .2s; }
.input[disabled] { color: rgba(0,0,0,.45); background: #f5f5f5; }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12rpx; }
.enabled-row { display: flex; justify-content: space-between; align-items: center; color: rgba(0,0,0,.65); font-size: 23rpx; }
.form-tip { color: rgba(0,0,0,.45); font-size: 20rpx; line-height: 1.6; }
.modal-footer { flex-shrink: 0; padding: 16rpx 26rpx; display: flex; justify-content: flex-end; gap: 12rpx; border-top: 2rpx solid #f0f0f0; }
@media (max-width: 1100px) { .dict-layout { height: auto; grid-template-columns: minmax(0, 1fr); }.type-panel { max-height: 480rpx; }.item-panel { min-height: 600rpx; }.page-head { flex-direction: column; } }
</style>
