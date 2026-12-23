# 忍界生存战 · 源码

「忍界生存战」v3.7.2 的完整源码，包含：

| 目录 | 内容 |
| --- | --- |
| `web/` | 游戏本体：HTML + JavaScript + 图片资源的网页版（同时可当 PWA 用） |
| `android/` | 安卓壳工程（Java + WebView），把 `web/` 打进 APK（包名 `com.naruto.survival`） |
| `ios/` | iOS 包体（WKWebView 壳），需在 Mac 上用 Xcode 编译签名 |
| `.github/workflows/` | 自动构建安卓 APK 的工作流 |

## 安卓版

- 游戏逻辑和画面全部在 `web/` 里：`index.html`、`core.js`、`render.js`、`main.js`、`assets/`。
- 安卓壳 `android/app/src/main/java/com/naruto/survival/MainActivity.java` 只用 WebView 加载 `file:///android_asset/web/index.html`（全屏竖屏、返回键处理）。
- 用 Android Studio 打开 `android/` 目录即可构建；或推送后到 GitHub 仓库的 **Actions → Build Android APK** 运行工作流，在产物里下载 `忍界生存战-debug-apk`。
- 命令行构建：
  ```bash
  cd android
  gradle assembleDebug
  # 产物：app/build/outputs/apk/debug/app-debug.apk
  ```
  本地构建前先 `cp -r web android/app/src/main/assets/web`（工作流里已自动处理）。

## 网页版 / 苹果手机

- 网页版可以直接玩：`cd web && python3 serve.py`，然后浏览器打开 `http://127.0.0.1:8765/`。
- 已配置 GitHub Pages：推送到 `main` 后，`.github/workflows/pages.yml` 会把 `web/` 发布到：
  `https://c22528457-max.github.io/Naruto/`
  iPhone 用 Safari 打开该链接，点「分享 → 添加到主屏幕」即可像 App 一样使用。

## iOS 包体

`ios/` 里是 Cordova 结构的 `.ipa` 目录、`Info.plist`、`main.m`（WKWebView 壳）、`LaunchScreen.storyboard`、图标和 `build.sh`。
iOS 应用必须用苹果开发者证书签名，请在 Mac 上按 `ios/README.md` 编译签名。

## 下载

| 文件 | 说明 |
| --- | --- |
| [releases/忍界生存战-v3.7.2.apk](releases/忍界生存战-v3.7.2.apk) | v3.7.2 安卓安装包（8.07 MB） |
| [releases/忍界生存战-v3.7.3-godot.zip](releases/忍界生存战-v3.7.3-godot.zip) | v3.7.3 完整 Godot 4 工程（ZIP，7.26 MB）：解压后用 Godot 4.3+ 导入 `忍界生存战-v3.7.3-godot/project.godot` 运行 |
| [releases/naruto-v3.7.3-debug.apk](releases/naruto-v3.7.3-debug.apk) | v3.7.3 安卓安装包（8.1 MB），**GitHub Actions 自动构建**（debug 签名） |

v3.7.3 Godot 版改动：佐助/小樱奥义全屏背景+三下震屏、樱花跃无敌、佐助火遁·豪火球、鸣人影分身之术（升级加数量与继承属性、敌人优先锁定分身）。

## 版本

v3.7.2（versionCode 372），包名 `com.naruto.survival`
