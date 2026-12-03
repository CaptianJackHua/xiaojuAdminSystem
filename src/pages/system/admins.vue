<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { authState, deleteAdmin, roleNames, saveAdmin, toggleAdmin } from '@/system/auth'

const keyword = ref('')
const showEditor = ref(false)
const form = reactive({ id: '', username: '', password: '', name: '', roleIds: [] as string[], enabled: true })
const list = computed(() => authState.users.filter((user) => {
  const key = keyword.value.trim().toLowerCase()
  return !key || user.username.toLowerCase().includes(key) || user.name.toLowerCase().includes(key) || roleNames(user).join(',').includes(key)
}))

function openCreate() {
  Object.assign(form, { id: '', username: '', password: '', name: '', roleIds: [], enabled: true })
  showEditor.value = true
}
function openEdit(id: string) {
  const user = authState.users.find((item) => item.id === id)
  if (!user) return
  Object.assign(form, { id: user.id, username: user.username, password: '', name: user.name, roleIds: [...user.roleIds], enabled: user.enabled })
  showEditor.value = true
}
function selectRole(id: string) {
  const index = form.roleIds.indexOf(id)
  if (index === -1) form.roleIds.push(id)
  else form.roleIds.splice(index, 1)
}
function submit() {
  if (!form.roleIds.length) {
    uni.showToast({ title: '请至少分配一个角色', icon: 'none' })
    return
  }
  const result = saveAdmin({ ...form })
  uni.showToast({ title: result.message, icon: result.ok ? 'success' : 'none' })
  if (result.ok) showEditor.value = false
}
function changeStatus(id: string) {
  const result = toggleAdmin(id)
  uni.showToast({ title: result.message, icon: result.ok ? 'success' : 'none' })
}
function remove(id: string) {
  uni.showModal({
    title: '删除管理员',
    content: '删除后该账号将无法登录，确定继续吗？',
    success: ({ confirm }) => {
      if (!confirm) return
      const result = deleteAdmin(id)
      uni.showToast({ title: result.message, icon: result.ok ? 'success' : 'none' })
    }
  })
}
</script>

<template>
  <view class="shell"><app-sidebar active="system-admins" /><view class="page">
    <view class="page-head"><view><text class="page-title">管理员管理</text><text class="page-sub">维护登录账号、启停状态与角色分配，多角色权限自动取并集</text></view><wd-button type="primary" size="small" @click="openCreate">新增管理员</wd-button></view>
    <view class="toolbar"><input v-model="keyword" class="search" placeholder="搜索账号、姓名或角色" /><text class="count">共 {{ list.length }} 个账号</text></view>
    <view class="table-card">
      <view class="table-row table-header"><text>账号 / 姓名</text><text>角色</text><text>状态</text><text>最近登录</text><text>操作</text></view>
      <view v-for="user in list" :key="user.id" class="table-row">
        <view class="identity"><view class="avatar">{{ user.name.slice(0, 1) }}</view><view><text class="primary-text">{{ user.name }}</text><text class="secondary-text">{{ user.username }}</text></view></view>
        <view class="role-list"><text v-for="role in roleNames(user)" :key="role" class="role-tag">{{ role }}</text><text v-if="!roleNames(user).length" class="muted">未分配</text></view>
        <view><text class="status" :class="{ disabled: !user.enabled }">{{ user.enabled ? '启用' : '停用' }}</text></view>
        <text class="time">{{ user.lastLoginAt || '尚未登录' }}</text>
        <view class="actions"><text @click="openEdit(user.id)">编辑 / 重置密码</text><text @click="changeStatus(user.id)">{{ user.enabled ? '停用' : '启用' }}</text><text class="danger" @click="remove(user.id)">删除</text></view>
      </view>
      <view v-if="!list.length" class="empty">没有匹配的管理员</view>
    </view>
  </view>
  <view v-if="showEditor" class="modal-mask" @click="showEditor = false"><view class="modal" @click.stop>
    <view class="modal-head"><text>{{ form.id ? '编辑管理员' : '新增管理员' }}</text><text class="close" @click="showEditor = false">×</text></view>
    <view class="modal-body">
      <view class="form-grid"><view class="field"><text class="label">登录账号 *</text><input v-model="form.username" class="input" placeholder="请输入唯一账号" /></view><view class="field"><text class="label">姓名 *</text><input v-model="form.name" class="input" placeholder="请输入姓名" /></view></view>
      <view class="field"><text class="label">{{ form.id ? '重置密码（留空则不修改）' : '登录密码 *' }}</text><input v-model="form.password" class="input" password placeholder="请输入密码" /></view>
      <view class="field"><text class="label">分配角色 *</text><view class="selectable-list"><view v-for="role in authState.roles" :key="role.id" class="selectable" :class="{ selected: form.roleIds.includes(role.id), disabled: !role.enabled }" @click="selectRole(role.id)"><text>{{ role.name }}</text><text class="selectable-code">{{ role.code }}</text></view></view></view>
      <view class="enabled-row"><text>允许登录</text><wd-switch v-model="form.enabled" size="20px" /></view>
    </view>
    <view class="modal-footer"><wd-button plain size="small" @click="showEditor = false">取消</wd-button><wd-button type="primary" size="small" @click="submit">保存</wd-button></view>
  </view></view></view>
</template>

<style lang="scss" scoped>
.page { min-height: 100vh; background: #f5f5f5; }
.page-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 24rpx; margin-bottom: 24rpx; }
.page-title { display: block; }
.page-sub { display: block; margin-top: 8rpx; }
.toolbar { display: flex; align-items: center; gap: 20rpx; margin-bottom: 16rpx; padding: 18rpx 20rpx; background: #fff; border: 2rpx solid #f0f0f0; border-radius: 16rpx; box-shadow: 0 4rpx 16rpx rgba(0,0,0,.06); }
.search { width: 360rpx; height: 64rpx; padding: 0 16rpx; color: rgba(0,0,0,.88); background: #fff; border: 2rpx solid #d9d9d9; border-radius: 12rpx; box-sizing: border-box; font-size: 23rpx; transition: border-color .2s, box-shadow .2s; }
.search:focus, .input:focus { border-color: #1677ff; box-shadow: 0 0 0 4rpx rgba(22,119,255,.1); outline: none; }
.count { margin-left: auto; color: rgba(0,0,0,.45); font-size: 21rpx; }
.table-card { overflow: hidden; background: #fff; border: 2rpx solid #f0f0f0; border-radius: 16rpx; box-shadow: 0 4rpx 16rpx rgba(0,0,0,.06); }
.table-row { min-height: 84rpx; padding: 16rpx 20rpx; display: grid; grid-template-columns: 1.15fr 1.4fr .55fr 1.15fr 1.45fr; align-items: center; gap: 18rpx; border-bottom: 2rpx solid #f0f0f0; color: rgba(0,0,0,.65); background: #fff; font-size: 22rpx; transition: background .2s; }
.table-row:not(.table-header):hover { background: #fafafa; }
.table-row:last-child { border-bottom: 0; }
.table-header, .table-header:hover { min-height: 64rpx; color: rgba(0,0,0,.88); background: #fafafa; font-size: 21rpx; font-weight: 600; }
.identity { display: flex; align-items: center; gap: 12rpx; }
.avatar { width: 48rpx; height: 48rpx; flex-shrink: 0; display: flex; align-items: center; justify-content: center; color: #fff; background: #1677ff; border-radius: 50%; }
.primary-text { display: block; color: rgba(0,0,0,.88); font-size: 24rpx; font-weight: 500; }
.secondary-text { display: block; margin-top: 3rpx; color: rgba(0,0,0,.45); font-size: 19rpx; }
.role-list { display: flex; flex-wrap: wrap; gap: 6rpx; }
.role-tag { padding: 3rpx 10rpx; color: #1677ff; background: #e6f4ff; border-radius: 8rpx; font-size: 19rpx; }
.status { color: #52c41a; }
.status.disabled { color: #ff4d4f; }
.time { color: rgba(0,0,0,.45); font-size: 19rpx; }
.actions { display: flex; gap: 12rpx; color: #1677ff; font-size: 20rpx; }
.actions text { cursor: pointer; }
.actions text:hover { color: #4096ff; }
.actions .danger, .actions .danger:hover { color: #ff4d4f; }
.muted, .empty { color: rgba(0,0,0,.45); }
.empty { padding: 64rpx; text-align: center; }
.modal-mask { position: fixed; z-index: 300; inset: 0; display: flex; align-items: center; justify-content: center; padding: 30rpx; background: rgba(0,0,0,.45); }
.modal { width: 680rpx; max-height: 88vh; display: flex; flex-direction: column; overflow: hidden; background: #fff; border-radius: 16rpx; box-shadow: 0 12rpx 32rpx rgba(0,0,0,.12); }
.modal-head { flex-shrink: 0; padding: 22rpx 26rpx; display: flex; align-items: center; justify-content: space-between; color: rgba(0,0,0,.88); border-bottom: 2rpx solid #f0f0f0; font-size: 29rpx; font-weight: 600; }
.close { color: rgba(0,0,0,.45); font-size: 40rpx; cursor: pointer; }
.close:hover { color: rgba(0,0,0,.88); }
.modal-body { flex: 1; min-height: 0; padding: 24rpx 26rpx; overflow-y: auto; }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16rpx; }
.field { margin-bottom: 20rpx; }
.label { display: block; margin-bottom: 8rpx; color: rgba(0,0,0,.88); font-size: 22rpx; }
.input { height: 64rpx; padding: 0 14rpx; color: rgba(0,0,0,.88); background: #fff; border: 2rpx solid #d9d9d9; border-radius: 12rpx; box-sizing: border-box; font-size: 23rpx; transition: border-color .2s, box-shadow .2s; }
.selectable-list { display: grid; grid-template-columns: 1fr 1fr; gap: 10rpx; }
.selectable { padding: 14rpx; border: 2rpx solid #d9d9d9; border-radius: 12rpx; cursor: pointer; transition: border-color .2s, background .2s; }
.selectable:hover { border-color: #4096ff; }
.selectable.selected { color: #1677ff; border-color: #1677ff; background: #e6f4ff; }
.selectable.disabled { opacity: .45; }
.selectable-code { display: block; margin-top: 4rpx; font-size: 18rpx; opacity: .7; }
.enabled-row { display: flex; align-items: center; justify-content: space-between; color: rgba(0,0,0,.65); font-size: 23rpx; }
.modal-footer { flex-shrink: 0; padding: 18rpx 26rpx; display: flex; justify-content: flex-end; gap: 12rpx; border-top: 2rpx solid #f0f0f0; }
@media (max-width: 900px) { .table-card { overflow-x: auto; }.table-row { min-width: 1100rpx; }.page-head { flex-direction: column; } }
</style>
