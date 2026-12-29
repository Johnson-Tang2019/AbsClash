# AbsClash Windows

AbsClash 是基于 FlClash 的 Windows 桌面客户端。自 2.7.0 起，桌面仓库的主分支使用 Flutter，沿用手机版的界面、Mihomo 内核和内嵌 Tailscale。Windows 版使用独立的安装标识和帮助服务。[Android 版](https://github.com/Johnson-Tang2019/AbsClash-Android)在自己的仓库开发和发布。

## 下载与升级

在 [GitHub Releases](https://github.com/Johnson-Tang2019/AbsClash/releases/latest) 下载文件名以 `windows-amd64-setup.exe` 结尾的 Windows x64 安装包，双击即可安装或升级。已安装的 Flutter 版也可在应用内检查更新。

v2.6.2 可在应用内检查更新，通过签名的迁移程序安装 Flutter 版。两代桌面版使用独立的安装目录和配置，首次迁移需按需导入原有订阅。

## 应用代理流量

在侧边栏打开「流量统计」，可查看本次运行的代理总流量、上传量、下载量及各应用占比。

仪表盘下方显示本次内核运行期间各应用经代理转发的上传、下载流量。统计覆盖 TUN 和本机回环地址的 HTTP、SOCKS 入站，包含已关闭连接的字节数。应用排行只统计本机流量中经过代理转发的部分。系统未能识别进程路径时归入「未识别应用」。重启内核会重新计数。

## Tailscale

在侧栏选择「Tailscale」，添加出站并选择对应配置。可在浏览器中完成授权、查看 Tailnet 内可见的设备，并检测直连、DERP 或设备中继路径。功能使用内嵌的 Mihomo 出站，访问受当前配置和 Tailnet 策略约束。

## 构建

使用 Flutter 3.50.1、Go 1.27.0、Rust MSVC、Visual Studio 的桌面 C++ 工作负载和 Windows SDK。Go 内核以 `with_gvisor` 标签构建。

```powershell
flutter pub get --enforce-lockfile
flutter build windows --release
```

Windows x64 的可运行目录为 `build/windows/x64/runner/Release`。分发时将主程序、内核、帮助服务、运行时 DLL 和 `data` 目录一起打包。使用安装器打包时还需 Inno Setup。

桌面端从 `main` 继续开发。旧 Tauri/Clash Verge Rev 源码可在 [v2.6.2 标签](https://github.com/Johnson-Tang2019/AbsClash/tree/v2.6.2)查看。

## 源码与许可

- [FlClash](https://github.com/concord-net/FlClash/tree/deba70d80d2af509171f9c6465de9d14719f0399) 提供 Flutter 客户端基础。
- [FlClash Clash.Meta](https://github.com/chen08209/Clash.Meta/tree/fea29264f541cba170bb8b7dda84697aa1dbcc3b) 提供 Mihomo 内核，源码及 Tailscale 改动位于 `core/Clash.Meta`。
- [prism_ui](https://github.com/chen08209/prism_ui/tree/cae9a43572bddb9b20b9350ef7fde3f434a758c7) 提供界面组件，固定源码位于 `plugins/prism_ui`。

- [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) 是 v2.6.2 及早期 Windows 版的基础。

本项目保留各上游许可证及署名，见 [LICENSE](LICENSE) 和对应源目录。构建所需的两个上游子模块源码随仓库提供，可直接从此仓库构建。
