<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { AppEnd, getAllNavigationItems, getFirstAccessiblePath, getNavigationEnd, getNavigationGroups, LOGIN_PATH } from '@/system/navigation'
import { currentAdmin, currentRoles, hasPermission, logout } from '@/system/auth'

const props = defineProps<{ active?: string }>()

const currentItem = computed(() => getAllNavigationItems().find((item) => item.key === props.active))
const activeMenuKey = computed(() => currentItem.value?.parentKey || currentItem.value?.key)
const currentEnd = computed<AppEnd>(() => currentItem.value ? getNavigationEnd(currentItem.value.path) || 'admin' : 'admin')
const groups = computed(() => getNavigationGroups(currentEnd.value)
  .map((group) => ({ ...group, items: group.items.filter((item) => hasPermission(item.permission)) }))
  .filter((group) => group.items.length))

function go(path: string) {
  if (path === currentItem.value?.path) return
  uni.reLaunch({ url: path })
}

function switchEnd(end: AppEnd) {
  if (end === currentEnd.value) return
  const path = getFirstAccessiblePath(end, hasPermission)
  if (!path) {
    uni.showToast({ title: '当前账号没有该端访问权限', icon: 'none' })
    return
  }
  uni.reLaunch({ url: path })
}

function signOut() {
  logout()
  uni.reLaunch({ url: LOGIN_PATH })
}

onMounted(() => {
  if (!currentAdmin.value) {
    uni.reLaunch({ url: LOGIN_PATH })
    return
  }
  if (currentItem.value && !hasPermission(currentItem.value.permission)) {
    const path = getFirstAccessiblePath(currentEnd.value, hasPermission) || getFirstAccessiblePath('admin', hasPermission)
    if (path) uni.reLaunch({ url: path })
  }
})
</script>

<template>
  <view class="topbar">
    <view class="topbar-brand">小驹 GO</view>
    <view class="end-switch">
      <view class="end-option" :class="{ active: currentEnd === 'admin' }" @click="switchEnd('admin')">管理端</view>
      <view class="end-option" :class="{ active: currentEnd === 'app' }" @click="switchEnd('app')">前端 App</view>
    </view>
    <view class="topbar-divider" />
    <text class="current-page">{{ currentItem?.label || '管理后台' }}</text>
    <view class="account-area">
      <view class="account-avatar">{{ currentAdmin?.name?.slice(0, 1) || '管' }}</view>
      <view class="account-info">
        <text class="account-name">{{ currentAdmin?.name || '未登录' }}</text>
        <text class="account-role">{{ currentRoles.map((role) => role.name).join(' / ') || '无可用角色' }}</text>
      </view>
      <view class="logout-button" @click="signOut">退出登录</view>
    </view>
  </view>

  <view class="side" :class="{ 'side--app': currentEnd === 'app' }">
    <view v-if="currentEnd === 'app'" class="app-side-tip">
      <text class="app-side-title">App 功能预览</text>
      <text class="app-side-desc">选择功能后在右侧手机中演示</text>
    </view>
    <view v-for="group in groups" :key="group.key" class="side-group">
      <view v-if="currentEnd === 'admin'" class="side-group-title">{{ group.label }}</view>
      <view
        v-for="item in group.items"
        :key="item.key"
        class="side-item"
        :class="{ 'side-item--active': item.key === activeMenuKey }"
        @click="go(item.path)"
      >
        {{ item.label }}
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.topbar {
  position: fixed;
  z-index: 120;
  inset: 0 0 auto;
  height: 64px;
  display: flex;
  align-items: center;
  color: rgba(0, 0, 0, .88);
  background: #fff;
  border-bottom: 1px solid #f0f0f0;
  box-sizing: border-box;
}
.topbar-brand {
  width: 208px;
  height: 100%;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  padding: 0 24px;
  color: #1677ff;
  background: #fff;
  border-right: 1px solid #f0f0f0;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 1px;
  box-sizing: border-box;
}
.end-switch { display: flex; gap: 2px; margin-left: 24px; padding: 3px; background: #f5f5f5; border-radius: 6px; }
.end-option { min-width: 80px; padding: 6px 14px; text-align: center; color: rgba(0,0,0,.65); font-size: 14px; line-height: 20px; border-radius: 4px; cursor: pointer; box-sizing: border-box; transition: all .2s; }
.end-option:hover { color: #1677ff; }
.end-option.active { color: #1677ff; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.08); font-weight: 500; }
.topbar-divider { width: 1px; height: 20px; margin: 0 20px; background: #f0f0f0; }
.current-page { color: rgba(0,0,0,.65); font-size: 14px; }
.account-area { margin-left: auto; height: 100%; padding: 0 24px; display: flex; align-items: center; gap: 10px; }
.account-avatar { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; color: #1677ff; background: #e6f4ff; border-radius: 50%; font-size: 14px; font-weight: 500; }
.account-info { display: flex; flex-direction: column; gap: 1px; }
.account-name { color: rgba(0,0,0,.88); font-size: 13px; font-weight: 500; }
.account-role { max-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: rgba(0,0,0,.45); font-size: 11px; }
.logout-button { margin-left: 8px; padding: 5px 8px; color: rgba(0,0,0,.65); border-radius: 4px; font-size: 13px; cursor: pointer; transition: all .2s; }
.logout-button:hover { color: #1677ff; background: #e6f4ff; }
.side {
  position: fixed;
  left: 0;
  top: 64px;
  bottom: 0;
  width: 208px;
  background: #fff;
  border-right: 1px solid #f0f0f0;
  z-index: 100;
  overflow-y: auto;
  padding: 12px 0 24px;
  box-sizing: border-box;
}
.side-group { margin-top: 8px; }
.side-group-title { padding: 10px 24px 6px; color: rgba(0,0,0,.45); font-size: 12px; line-height: 20px; }
.side-item { position: relative; min-height: 40px; margin: 4px 8px; padding: 10px 12px 10px 16px; color: rgba(0,0,0,.65); font-size: 14px; line-height: 20px; border-radius: 6px; cursor: pointer; transition: all .2s; box-sizing: border-box; }
.side-item:hover { color: #1677ff; background: #f5f5f5; }
.side-item--active { color: #1677ff; background: #e6f4ff; box-shadow: inset 3px 0 0 #1677ff; font-weight: 500; }
.side--app { padding-top: 12px; }
.app-side-tip { margin: 0 12px 12px; padding: 12px; background: #fafafa; border: 1px solid #f0f0f0; border-radius: 6px; }
.app-side-title { display: block; color: rgba(0,0,0,.88); font-size: 13px; font-weight: 500; }
.app-side-desc { display: block; margin-top: 4px; color: rgba(0,0,0,.45); font-size: 11px; line-height: 1.5; }
@media (max-width: 760px) {
  .topbar-brand { width: 160px; padding: 0 16px; font-size: 16px; }
  .side { width: 160px; }
  .end-switch { margin-left: 12px; }
  .end-option { min-width: 64px; padding: 6px 8px; font-size: 12px; }
  .topbar-divider, .current-page, .account-info { display: none; }
  .account-area { padding: 0 12px; }
  .logout-button { margin-left: 0; }
}
</style>
