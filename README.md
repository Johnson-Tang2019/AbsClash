# AbsClash

AbsClash 是基于 Clash Verge Rev 的桌面客户端改造项目，增加了参考 FlClash 的首页界面和按应用统计的代理流量分析。这份源码改造包包含完整 Git 补丁和 Windows 源码准备脚本。

上游为 `clash-verge-rev/clash-verge-rev`，锁定 `dev` 分支提交 `e04fae62d961e2fda8dd71b1e792499828e8e0cd`。该提交的 package version 为 **2.6.0**。不能把补丁直接应用到任意其他版本或已安装程序目录。

## 改动内容

### FlClash 风格的桌面界面

保留电脑端左侧导航，将默认主题改为柔和深色底色、粉紫强调色、大圆角卡片和药丸形切换按钮。浅色主题同步调整，支持键盘焦点和小窗口布局。用户已有的自定义颜色、字体、CSS 仍然优先；如果原先设置过自定义蓝色，应在主题设置中恢复默认颜色，才会使用新的粉紫配色。

首页最上方是新连接状态卡，下方继续保留网络设置、出站模式、订阅、当前节点、总流量和其他首页卡片。应用流量分析位于总流量卡片下方。原 IP 卡片显示开关控制新状态卡，原流量卡片显示开关控制总流量和应用统计两个区域。

### 顶部连接状态卡

显示内核运行状态、系统代理和 TUN 是否启用、上次检测出口 IP、国家/地区、ASN/组织和客户端运行时长。IP 默认隐藏，可点击显示。

大花瓣按钮切换**系统代理**，TUN 有独立开关，避免关闭系统代理后误以为 TUN 也已关闭。客户端运行时间明确标注为“客户端已运行”，没有把它当成代理开启时长。

出口检测显式经过当前 Mihomo 代理端口，仍然遵守当前规则。不同应用或网站可能走不同出口，因此显示“上次检测出口”，并附检测来源和时间。可以手动刷新；原来关闭自动刷新的人，其 `ip-info-auto-refresh` 设置继续有效。切换节点后可立即手动刷新。刷新失败时保留上次结果并提示失败。

“检测 IP 信誉”由用户点击触发，查询 IPQuery，显示机房/移动/其他/未知类型、VPN/Proxy/Tor 标记及来源返回的分值。查询前界面会说明提交的是这个已检测出口 IP。结果按 IP 缓存三天，最多保留 32 项。缺失字段保持未知，不能据此推断为住宅 IP。来源分值不是网速、延迟、风险概率或服务解锁保证。

### 应用代理流量分析

- 默认只看代理流量；可切换直连或全部。
- 支持今天、近 7 天、近 30 天、近 90 天，按本机日历日期聚合。
- 按可执行文件完整路径区分应用，显示上传量、下载量、占比、当前总速率和活跃连接数。
- 支持按总流量、上传量、下载量、当前速率排序，支持名称和完整路径搜索。
- 显示每日趋势；中间缺失的采样日期显示为“无采样记录”。
- 导出当前路由和搜索筛选后的全部匹配应用为 CSV，不仅是当前分页。CSV 字节列使用原始字节数，界面使用 KiB/MiB/GiB。
- 若进程匹配未强制开启，卡片提供“开启应用识别”，通过现有配置写入链路设置 `find-process-mode: always`。对新建连接生效；订阅脚本或扩展配置仍可能覆盖此值。

后台采集在 Rust 中运行，不依赖首页或连接页面是否打开。收起到托盘和轻量模式继续采集，只要客户端后台和内核仍运行。每次采样完成后约一秒继续采集，约十秒写入本机历史文件，正常退出时再次保存。

## 统计口径和实际限制

**只统计经过 Clash 内核的连接。** 只开系统代理时，不遵循系统代理的应用连接不可见。TUN 能让更多连接经过内核，但也不等同于保证识别整台电脑的每一字节流量。进程无法识别时归入“未识别应用”，不能倒推归属。

Mihomo `/connections` 提供活跃连接累计计数，采集器按连接 ID 与开始时间做增量，并按实际末端 adapter 类型区分代理、直连及未知。它不会把全局代理模式当作每条连接的真实路由；链式拨号产生的 `Inner` 连接也会被排除，避免重复计算。

这是采样统计：在两次采样之间完整结束的短连接以及关闭前的末尾字节可能漏计；内核总量差额只作为诊断值显示，不伪分配给任何应用。这里的数字不是机场账单，不能用订阅页面的“已用流量”强行校准。

首次启动、客户端重启和内核代际变化时建立新基线，不把此前已有连接的累计字节追记到今天。同一次客户端会话中的采样断线，若连接还活跃，恢复时可以按上次游标补差量；已结束连接无法补。跨午夜或休眠后的第一份差量落在收到样本的那一天，因此长间隙的日统计不是精确时间分摊。

历史文件为配置目录内的 `application-traffic-v1.json`，保留 90 天。每天最多保留约 1024 个应用/路由明细，超过部分归入 Other applications；每次最多处理 32768 条非内部活跃连接。强制结束进程可能丢失最近约十秒尚未写盘的数据。不可读的历史文件会保留，不会被自动覆盖；界面会显示存储错误。

历史记录只保存应用标识、可执行路径、流量、路由分类和时间，不保存访问域名、请求内容、代理凭据或订阅链接。应用统计不会发送给 IP 信誉查询服务。

## Windows 上准备源码

将改造包文件放在同一目录，安装 Git for Windows，然后在该目录打开 PowerShell：

```powershell
.\prepare-source.ps1
```

脚本在改造包目录下创建 `clash-verge-flui` 文件夹，下载锁定提交并应用补丁。`-Destination` 接受新目录路径。

要指定新目录：

```powershell
.\prepare-source.ps1 -Destination 'D:\Projects\clash-verge-flui'
```

也可以手动完成相同操作：

```powershell
git init clash-verge-flui
cd clash-verge-flui
git config core.autocrlf false
git remote add origin https://github.com/clash-verge-rev/clash-verge-rev.git
git fetch --depth 1 origin e04fae62d961e2fda8dd71b1e792499828e8e0cd
git checkout -b custom/flui-app-traffic FETCH_HEAD
git apply --check ..\clash-verge-flui.patch
git apply ..\clash-verge-flui.patch
```

## 编译 Windows x64 客户端

按照锁定提交的 `CONTRIBUTING.md` 和 Tauri Windows prerequisites 安装编译环境：Git、Node.js、pnpm、Rust MSVC、Visual Studio C++ 构建工具、Windows SDK、WebView2，以及上游要求的 GNU patch。项目 `.tool-versions` 指定 Node 26.13.1、pnpm 12.23.0，`rust-toolchain.toml` 指定 Rust 1.100.1。Rust 目标应为 `x86_64-pc-windows-msvc`。

在环境准备好、目标源码文件夹尚未创建的情况下，可一步准备并构建：

```powershell
.\prepare-source.ps1 -Destination 'D:\Projects\clash-verge-flui' -Build
```

已准备好源码时，在源码目录手动运行：

```powershell
pnpm install --frozen-lockfile
pnpm run prebuild
pnpm gen:contract
pnpm typecheck
pnpm exec vitest run src/utils/app-traffic.test.ts src/utils/ip-reputation.test.ts
cargo test -p clash-verge core::app_traffic::model::tests --locked
pnpm exec tauri build --config ..\local-build.json
```

`prebuild` 会下载上游使用的 Mihomo 和服务程序。`gen:contract` 在具备原生开发环境的机器上重新生成完整前后端接口，然后类型检查与构建会验证整合结果。`local-build.json` 只关闭需要官方私钥的自动更新产物生成，不绕过编译或校验。

Windows NSIS 安装包通常输出到源码目录 `target\release\bundle\nsis`。本包未包含已签名或已验证的安装程序。自编译版本仍沿用上游应用标识和配置目录，安装前应先备份现有配置、退出正在运行的原版客户端。后续安装官方更新会覆盖定制功能；应先将补丁移植到相应的新上游版本。

## 已完成的验证与尚未完成的验证

前端完整 TypeScript 检查、整个 src 的 ESLint、Vite 生产构建均通过。五条前端测试覆盖按实际路由聚合、同名不同路径区分、CSV 文本安全，以及 IP 信誉字段缺失和 IP 响应匹配。Rust 统计模型在独立最小程序中真实编译并通过四个测试，覆盖断线与内核重启去重、跨天增量和历史重载、内部连接排除及 Direct 类型识别，以及本地日期回拨后保留历史。实际 collector 代码另在保留真实任务调度器、替换 Tauri/IO 边界的检查程序中通过类型检查和相应 Clippy 规则。

当前构建环境缺少 Linux GLib/WebKit 开发库，完整 Tauri 原生编译和原版完整接口生成命令未通过环境检查。新增绑定由实际 Rust 类型通过 Specta 生成，命令签名从实际 Rust 定义解析合入，未手写仿造字段或放宽项目 IPC 边界。应在 Windows 原生环境重新运行 `pnpm gen:contract` 和上述构建命令；本次不能宣称已验证真实 Windows 代理/TUN 切换、实际进程归属、全天后台运行或安装包。

实际 React 组件在浏览器中通过 14 组界面与交互检查，包括代理/直连/全部合计、应用搜索后的占比分母、IP 显隐、未知信誉、手动信誉查询、显式代理参数、本机缓存、关闭自动刷新后的偏好保持、刷新失败提示，以及深色、浅色和 1024×660 小窗口无水平溢出。未发现未处理的 JavaScript 错误或未知 IPC 调用。测试使用模拟原生接口、HTTP 响应和演示流量，只证明布局与前端交互，不证明真实网络行为。交付中不会将演示流量计为你的真实使用数据。

## 主要改动位置

| 位置 | 作用 |
| --- | --- |
| `src/pages/_theme.tsx`、`src/pages/_layout/hooks/use-custom-theme.ts` | 默认配色、控件主题 |
| `src/pages/home.tsx`、`src/components/home/` | 首页布局、连接状态、应用流量和卡片样式 |
| `src/services/ip-reputation.ts`、`src/hooks/use-ip-reputation.ts` | 手动 IP 查询、缓存和异步状态 |
| `src-tauri/src/core/app_traffic.rs` | 独立后台采样、原子持久化 |
| `src-tauri/src/core/app_traffic/model.rs` | 应用识别、增量、分类、保留期和报告 |
| `src-tauri/src/cmd/app_traffic.rs`、`src/services/bindings.ts` | 前后端统计接口 |
| `src/utils/app-traffic.ts`、`src/services/app-traffic-export.ts` | 展示聚合、CSV 输出 |

## 参考与许可

- [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev/tree/e04fae62d961e2fda8dd71b1e792499828e8e0cd) 提供客户端源码和架构。AbsClash 基于该项目的 `e04fae62` 提交开发。
- [FlClash](https://github.com/chen08209/FlClash) 提供首页视觉参考，包括连接状态卡、圆角和配色。AbsClash 的界面在 Clash Verge Rev 的 React/MUI 前端内实现。
- [Mihomo](https://github.com/MetaCubeX/mihomo) 提供代理内核。应用流量功能使用其[连接接口](https://wiki.metacubex.one/api/)和[进程匹配配置](https://wiki.metacubex.one/config/general/)。
- [IPQuery](https://ipquery.io/developers/fields) 提供手动查询时显示的出口 IP 信誉字段。
- [上游构建说明](https://github.com/clash-verge-rev/clash-verge-rev/blob/e04fae62d961e2fda8dd71b1e792499828e8e0cd/CONTRIBUTING.md)和 [Tauri 编译环境](https://tauri.app/start/prerequisites/)列出原生构建依赖。

AbsClash 由用户独立维护。上游 Clash Verge Rev 与本改造均按 [GPL-3.0-only](LICENSE) 提供，保留上游版权声明。
