<script setup lang="ts">
import { reactive, ref } from 'vue'
import { authState, deleteRole, PERMISSION_GROUPS, saveRole, toggleRole } from '@/system/auth'

const showEditor = ref(false)
const form = reactive({ id: '', code: '', name: '', permissionCodes: [] as string[], enabled: true, builtIn: false })
function memberCount(id: string) { return authState.users.filter((user) => user.roleIds.includes(id)).length }
function openCreate() { Object.assign(form, { id: '', code: '', name: '', permissionCodes: [], enabled: true, builtIn: false }); showEditor.value = true }
function openEdit(id: string) {
  const role = authState.roles.find((item) => item.id === id)
  if (!role) return
  Object.assign(form, { id: role.id, code: role.code, name: role.name, permissionCodes: [...role.permissionCodes], enabled: role.enabled, builtIn: role.builtIn })
  showEditor.value = true
}
function selected(code: string) { return form.permissionCodes.includes('*') || form.permissionCodes.includes(code) }
function togglePermission(code: string) {
  if (form.code === 'super_admin') return
  const index = form.permissionCodes.indexOf(code)
  if (index === -1) form.permissionCodes.push(code)
  else form.permissionCodes.splice(index, 1)
}
function toggleGroup(codes: string[]) {
  if (form.code === 'super_admin') return
  const allSelected = codes.every(selected)
  codes.forEach((code) => {
    const index = form.permissionCodes.indexOf(code)
    if (allSelected && index !== -1) form.permissionCodes.splice(index, 1)
    if (!allSelected && index === -1) form.permissionCodes.push(code)
  })
}
function submit() {
  const result = saveRole({ ...form })
  uni.showToast({ title: result.message, icon: result.ok ? 'success' : 'none' })
  if (result.ok) showEditor.value = false
}
function changeStatus(id: string) { const result = toggleRole(id); uni.showToast({ title: result.message, icon: result.ok ? 'success' : 'none' }) }
function remove(id: string) {
  uni.showModal({ title: '删除角色', content: '仅可删除未分配成员的自定义角色，确定继续吗？', success: ({ confirm }) => {
    if (!confirm) return
    const result = deleteRole(id)
    uni.showToast({ title: result.message, icon: result.ok ? 'success' : 'none' })
  } })
}
</script>

<template>
  <view class="shell"><app-sidebar active="system-roles" /><view class="page">
    <view class="page-head"><view><text class="page-title">角色权限</text><text class="page-sub">按页面与关键操作授权；账号拥有多个角色时权限取并集</text></view><wd-button type="primary" size="small" @click="openCreate">新增角色</wd-button></view>
    <view class="role-grid">
      <view v-for="role in authState.roles" :key="role.id" class="role-card">
        <view class="role-head"><view><view class="role-name-row"><text class="role-name">{{ role.name }}</text><text v-if="role.builtIn" class="built-in">内置</text></view><text class="role-code">{{ role.code }}</text></view><text class="status" :class="{ disabled: !role.enabled }">{{ role.enabled ? '启用' : '停用' }}</text></view>
        <view class="member-count"><text class="count-number">{{ memberCount(role.id) }}</text><text>名成员</text></view>
        <view class="permission-summary"><text v-if="role.permissionCodes.includes('*')">拥有全部页面与操作权限</text><text v-else>已授权 {{ role.permissionCodes.length }} 项页面 / 操作权限</text></view>
        <view class="permission-preview"><text v-for="code in role.permissionCodes.slice(0, 5)" :key="code">{{ code === '*' ? '全部权限' : code }}</text><text v-if="role.permissionCodes.length > 5">+{{ role.permissionCodes.length - 5 }}</text></view>
        <view class="card-actions"><wd-button plain type="primary" size="small" @click="openEdit(role.id)">配置权限</wd-button><wd-button v-if="role.code !== 'super_admin'" plain size="small" @click="changeStatus(role.id)">{{ role.enabled ? '停用' : '启用' }}</wd-button><wd-button v-if="!role.builtIn" plain type="error" size="small" @click="remove(role.id)">删除</wd-button></view>
      </view>
    </view>
  </view>
  <view v-if="showEditor" class="modal-mask" @click="showEditor = false"><view class="modal" @click.stop>
    <view class="modal-head"><text>{{ form.id ? '配置角色' : '新增角色' }}</text><text class="close" @click="showEditor = false">×</text></view>
    <view class="modal-body">
      <view class="form-grid"><view class="field"><text class="label">角色名称 *</text><input v-model="form.name" class="input" /></view><view class="field"><text class="label">角色编码 *</text><input v-model="form.code" class="input" :disabled="form.builtIn" /></view></view>
      <view v-if="form.code !== 'super_admin'" class="enabled-row"><text>启用角色</text><wd-switch v-model="form.enabled" size="20px" /></view>
      <view v-if="form.code === 'super_admin'" class="super-tip">超级管理员固定拥有全部权限，不可停用或取消授权。</view>
      <view class="permission-tree"><view v-for="group in PERMISSION_GROUPS" :key="group.label" class="permission-group"><view class="group-title" @click="toggleGroup(group.permissions.map((item) => item.code))"><text>{{ group.label }}</text><text class="group-action">{{ form.code === 'super_admin' ? '全部授权' : '全选 / 取消' }}</text></view><view v-for="permission in group.permissions" :key="permission.code" class="permission-item" :class="{ selected: selected(permission.code) }" @click="togglePermission(permission.code)"><view class="checkbox">{{ selected(permission.code) ? '✓' : '' }}</view><view><text class="permission-label">{{ permission.label }}</text><text class="permission-code">{{ permission.code }}</text></view></view></view></view>
    </view>
    <view class="modal-footer"><wd-button plain size="small" @click="showEditor = false">取消</wd-button><wd-button type="primary" size="small" @click="submit">保存角色</wd-button></view>
  </view></view></view>
</template>

<style lang="scss" scoped>
.page { min-height: 100vh; background: #f5f5f5; }
.page-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 24rpx; margin-bottom: 24rpx; }
.page-title { display: block; }
.page-sub { display: block; margin-top: 8rpx; }
.role-grid { display: grid; grid-template-columns: repeat(auto-fill,minmax(360rpx,1fr)); gap: 18rpx; }
.role-card { padding: 24rpx; background: #fff; border: 2rpx solid #f0f0f0; border-radius: 16rpx; box-shadow: 0 4rpx 16rpx rgba(0,0,0,.06); transition: border-color .2s, box-shadow .2s; }
.role-card:hover { border-color: #4096ff; box-shadow: 0 8rpx 24rpx rgba(0,0,0,.08); }
.role-head { display: flex; justify-content: space-between; gap: 16rpx; }
.role-name-row { display: flex; align-items: center; gap: 8rpx; }
.role-name { color: rgba(0,0,0,.88); font-size: 29rpx; font-weight: 600; }
.built-in { padding: 2rpx 8rpx; color: rgba(0,0,0,.65); background: #f5f5f5; border-radius: 8rpx; font-size: 17rpx; }
.role-code { display: block; margin-top: 5rpx; color: rgba(0,0,0,.45); font-size: 19rpx; }
.status { color: #52c41a; font-size: 21rpx; }
.status.disabled { color: #ff4d4f; }
.member-count { margin-top: 22rpx; display: flex; align-items: baseline; gap: 8rpx; color: rgba(0,0,0,.45); font-size: 21rpx; }
.count-number { color: #1677ff; font-size: 38rpx; font-weight: 600; }
.permission-summary { margin-top: 16rpx; color: rgba(0,0,0,.65); font-size: 21rpx; }
.permission-preview { min-height: 64rpx; margin-top: 12rpx; display: flex; flex-wrap: wrap; gap: 6rpx; }
.permission-preview text { height: 28rpx; padding: 2rpx 8rpx; color: rgba(0,0,0,.65); background: #f5f5f5; border-radius: 8rpx; font-size: 17rpx; }
.card-actions { margin-top: 20rpx; display: flex; flex-wrap: wrap; gap: 8rpx; padding-top: 18rpx; border-top: 2rpx solid #f0f0f0; }
.modal-mask { position: fixed; z-index: 300; inset: 0; display: flex; align-items: center; justify-content: center; padding: 30rpx; background: rgba(0,0,0,.45); }
.modal { width: 760rpx; max-height: 90vh; display: flex; flex-direction: column; overflow: hidden; background: #fff; border-radius: 16rpx; box-shadow: 0 12rpx 32rpx rgba(0,0,0,.12); }
.modal-head { flex-shrink: 0; padding: 20rpx 26rpx; display: flex; justify-content: space-between; color: rgba(0,0,0,.88); border-bottom: 2rpx solid #f0f0f0; font-size: 29rpx; font-weight: 600; }
.close { color: rgba(0,0,0,.45); font-size: 40rpx; cursor: pointer; }
.close:hover { color: rgba(0,0,0,.88); }
.modal-body { flex: 1; min-height: 0; padding: 24rpx 26rpx; overflow-y: auto; }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16rpx; }
.field { margin-bottom: 18rpx; }
.label { display: block; margin-bottom: 8rpx; color: rgba(0,0,0,.88); font-size: 22rpx; }
.input { height: 64rpx; padding: 0 14rpx; color: rgba(0,0,0,.88); background: #fff; border: 2rpx solid #d9d9d9; border-radius: 12rpx; box-sizing: border-box; font-size: 23rpx; transition: border-color .2s, box-shadow .2s; }
.input:focus { border-color: #1677ff; box-shadow: 0 0 0 4rpx rgba(22,119,255,.1); outline: none; }
.input[disabled] { color: rgba(0,0,0,.45); background: #f5f5f5; }
.enabled-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18rpx; color: rgba(0,0,0,.65); font-size: 23rpx; }
.super-tip { margin-bottom: 18rpx; padding: 14rpx; color: #faad14; background: rgba(250,173,20,.1); border-radius: 12rpx; font-size: 21rpx; }
.permission-tree { display: flex; flex-direction: column; gap: 14rpx; }
.permission-group { overflow: hidden; border: 2rpx solid #d9d9d9; border-radius: 12rpx; }
.group-title { padding: 12rpx 16rpx; display: flex; justify-content: space-between; color: rgba(0,0,0,.88); background: #fafafa; font-size: 23rpx; font-weight: 600; cursor: pointer; }
.group-action { color: #1677ff; font-size: 19rpx; font-weight: 400; }
.permission-item { padding: 12rpx 16rpx; display: flex; align-items: center; gap: 12rpx; border-top: 2rpx solid #f0f0f0; cursor: pointer; transition: background .2s; }
.permission-item:hover { background: #fafafa; }
.permission-item.selected, .permission-item.selected:hover { background: #e6f4ff; }
.checkbox { width: 28rpx; height: 28rpx; flex-shrink: 0; display: flex; align-items: center; justify-content: center; color: #fff; border: 2rpx solid #d9d9d9; border-radius: 6rpx; font-size: 19rpx; }
.selected .checkbox { background: #1677ff; border-color: #1677ff; }
.permission-label { display: block; color: rgba(0,0,0,.65); font-size: 22rpx; }
.permission-code { display: block; margin-top: 2rpx; color: rgba(0,0,0,.45); font-size: 17rpx; }
.modal-footer { flex-shrink: 0; padding: 16rpx 26rpx; display: flex; justify-content: flex-end; gap: 12rpx; border-top: 2rpx solid #f0f0f0; }
</style>
