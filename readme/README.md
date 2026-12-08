<div align="center">
  <img src="../assets/icon.png" width="88" height="88" alt="Priori App Logo" />
  <h1>Priori App</h1>
  <p><strong>自托管统一邮件工作台 <a href="https://github.com/kldhsh123/Priori">Priori</a> 的跨平台 iOS &amp; Android 移动客户端</strong></p>
  <p>
    <a href="../README.md">English</a> · <strong>简体中文</strong>
  </p>
  <p>
    <img src="https://img.shields.io/badge/release-v0.1.0-002fa7" alt="Release v0.1.0" />
    <img src="https://img.shields.io/badge/Expo-SDK%2053-000020?logo=expo&logoColor=white" alt="Expo SDK 53" />
    <img src="https://img.shields.io/badge/React%20Native-0.79-61DAFB" alt="React Native 0.79" />
  </p>
</div>

---

## 核心功能

- **安全连接与两步验证**：通过 Bearer Token（加密保存于 `expo-secure-store`）连接任意自托管 Priori `v0.1.0+` 服务端，原生支持 **TOTP 2FA 动态码与备用恢复码**二步验证登录。
- **统一收件箱与待处理分拣**：支持「需要回复 / 等待对方 / 有截止」快速筛选、全文搜索与断线增量同步（`/api/v1/messages/changes`）。
- **自适应富文本阅读与 AI 助手**：无内框全高自适应 + 超宽表格自动等比缩放的 HTML 邮件渲染（支持切换纯文本），内置 **AI 分析摘要卡片**、一键标为已处理、**AI 多语种翻译**（`中文` / `EN` / `日本語` 原文译文切换）与 **AI 回复草稿生成**。
- **隐私分级推送**：同时支持 **iOS APNs / Android FCM** 云推送与 **免谷歌服务（GMS）自托管直连通知模式（`local://`）**，提供三级锁屏隐私模式（完整预览 / 仅发件人与主题 / 隐藏内容）。
- **移动端安全管理**：支持在手机端直接修改管理员密码、查看所有活跃登录设备并一键退出其他所有设备。

---

## 安装包发布与打包（Android APK & iOS IPA）

- **服务端与 Web 主仓库**：[https://github.com/kldhsh123/Priori](https://github.com/kldhsh123/Priori)
- **移动端 Releases 发布页**：[https://github.com/kldhsh123/Priori-App/releases](https://github.com/kldhsh123/Priori-App/releases)
  - **GitHub Actions 双端全自动构建挂载（`Android APK` + `iOS IPA`）**：仓库已内置 [`.github/workflows/build-ios-ipa.yml`](../.github/workflows/build-ios-ipa.yml)，在 GitHub 网页创建并发布 Release（如标签与名称均填 `v0.1.0`）时，会自动并行启动 `ubuntu-latest`（Android）与 `macos-15`（iOS Xcode）任务，编译完成后**自动将 `Priori-v0.1.0-android.apk` 和 `Priori-v0.1.0-ios.ipa` 一并上传挂载进该 Release 附件**，你连本地 APK 都不需要手动拖传！
    - *可选固定 Android 签名密钥*：如需让云端构建的 APK 与你本地 `keystore/priori-release.keystore` 保持同一固定签名（方便手机后续免卸载覆盖升级），可在 GitHub 仓库 **Settings → Secrets and variables → Actions** 中配置 `ANDROID_KEYSTORE_BASE64`、`ANDROID_KEYSTORE_PASSWORD`、`ANDROID_KEY_ALIAS`、`ANDROID_KEY_PASSWORD`（不配置也能正常编译出可直接安装的签名 APK）。
    - *iOS 安装说明*：生成的 `.ipa` 可通过 **AltStore / SideStore / Sideloadly / 爱思助手** 使用免费个人 Apple ID 自签安装到 iPhone / iPad；若拥有付费 Apple Developer 账号，也可直接使用内置的 [`eas.json`](../eas.json) 执行 `eas build --platform ios` 构建官方签名包。

---

## 本地开发运行

```bash
npm install
npm run check:locales
npm run typecheck
npx expo start
```
