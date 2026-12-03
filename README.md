# AbsClash

AbsClash 是基于 Clash Verge Rev 的桌面客户端改造项目，增加了参考 FlClash 的首页界面和按应用统计的代理流量分析。本仓库包含已应用改造的完整源码。

上游为 `clash-verge-rev/clash-verge-rev`，锁定 `dev` 分支提交 `e04fae62d961e2fda8dd71b1e792499828e8e0cd`。该提交的客户端版本为 **2.6.0**，AbsClash 当前版本为 **2.6.2**。

## 改动内容

### FlClash 风格的桌面界面

保留电脑端左侧导航，将默认主题改为柔和深色底色、粉紫强调色、大圆角卡片和药丸形切换按钮。浅色主题同步调整，支持键盘焦点和小窗口布局。用户已有的自定义颜色、字体、CSS 仍然优先；如果原先设置过自定义蓝色，应在主题设置中恢复默认颜色，才会使用新的粉紫配色。

首页最上方是新连接状态卡，下方继续保留网络设置、出站模式、订阅、当前节点、总流量和其他首页卡片。应用流量分析位于总流量卡片下方。原 IP 卡片显示开关控制新状态卡，原流量卡片显示开关控制总流量和应用统计两个区域。

### 桌面动效

桌面动效参考 [FlClash 的 `deba70d` 提交](https://github.com/concord-net/FlClash/tree/deba70d80d2af509171f9c6465de9d14719f0399)。

- 首页齿轮打开卡片编辑器。拖动把手或用上下按钮排序，也可以调整哪些卡片显示。卡片在编辑时轻摆，拖放时跟随光标。
- 「实时状态」卡组可以点击标签、用键盘选标签或横向拖动翻页，展示内核状态和更新状态。流量卡片里的「内存详情」可展开。
- 设置的「主题与动效预览」可试用浅色、深色和两种页面过渡，保存后在主界面生效。Windows 触屏也可以在页面标题区域横向滑动，在侧栏页面之间切换。
- 订阅页的扫码按钮支持摄像头和本地图片。识别由 [jsQR](https://github.com/cozmo/jsQR) 在应用内完成；确认后回填链接，再由用户点击导入。
- 出口检测旋转会在请求完成时回到静止姿态。页面、弹窗、代理列表、加载提示和图表沿用系统的「减少动态效果」设置。

### Windows 自动更新

v2.6.2 起，Windows 客户端默认在启动后检查 GitHub Releases，并在运行期间定期检查。发现新版本后，点击侧栏的新版提示或进入设置检查更新，即可确认下载安装。更新包会校验 AbsClash 的签名和签名中的版本。自动检测可在设置中关闭，手动检查仍可用。v2.6.1 或更早版本需要手动安装一次 v2.6.2 或更新版本。

发布 Windows x64 版本时，先用 AbsClash 的更新私钥签名安装包，签名版本与 `package.json` 一致。接着生成更新清单，并将安装包、`.sig` 和 `latest.json` 一起上传到 GitHub Release，再设为最新版。

```powershell
pnpm exec tauri signer sign --app-version <版本> <安装包路径>
node scripts/absclash-updater-manifest.mjs <安装包路径> <发布说明路径>
```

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

## 获取源码

```powershell
git clone https://github.com/Johnson-Tang2019/AbsClash.git
cd AbsClash
```

## 编译 Windows x64 客户端

按照锁定提交的 `CONTRIBUTING.md` 和 Tauri Windows prerequisites 安装编译环境：Git、Node.js、pnpm、Rust MSVC、Visual Studio C++ 构建工具、Windows SDK、WebView2，以及上游要求的 GNU patch。项目 `.tool-versions` 指定 Node 26.13.1、pnpm 12.23.0，`rust-toolchain.toml` 指定 Rust 1.100.1。Rust 目标应为 `x86_64-pc-windows-msvc`。

在仓库根目录的 PowerShell 中运行。

```powershell
pnpm install --frozen-lockfile
pnpm run prebuild x86_64-pc-windows-msvc
pnpm run web:build
pnpm gen:contract --check
pnpm exec vitest run src/utils/app-traffic.test.ts src/utils/ip-reputation.test.ts
cargo test -p clash-verge --lib --features clippy --locked core::app_traffic::model::tests
pnpm exec tauri build --config local-build.json
```

`prebuild` 下载 Mihomo 等构建资源，并从仓库内的源码编译服务程序。`web:build` 执行类型检查并生成原生编译所需的前端产物。`gen:contract --check` 核对 Rust IPC 定义与已提交的 TypeScript 绑定。`local-build.json` 关闭需要签名的自动更新产物生成。

Windows NSIS 安装包输出到 `target/release/bundle/nsis`。Windows 应用名称为 **AbsClash**，主程序为 `absclash.exe`，应用标识为 `io.github.johnson-tang2019.absclash`。它使用独立的安装记录、配置目录和 `absclash_service` 服务。既有 Clash Verge 的配置需要自行导入。Windows 版通过本项目获取更新。

## 验证结果

Windows x64 上通过了 TypeScript 检查、ESLint、37 项 Vitest 测试和 Vite 生产构建。Rust 应用代码通过了 `cargo check -p clash-verge --lib --features clippy --locked`。应用流量模型的 4 项测试在 Windows 上通过，覆盖断线与内核重启后的基线、跨天增量和历史重载、内部连接排除和直连识别，以及本地日期回拨。

Windows x64 上已运行 `pnpm gen:contract --check`，Rust 生成的 IPC 绑定与仓库一致。该检查使用上游 CI 的资源占位方式，验证结束后移除占位文件。生成脚本统一输出 LF，避免 Windows 与 Linux 的换行差异造成误报。

Windows x64 Release 版已完成编译。真实系统代理和 TUN 切换、实际进程归属以及全天后台采集尚待实机验证。

此前使用模拟原生接口和 HTTP 响应完成了 14 组浏览器交互检查，覆盖路由筛选和占比、IP 显隐、信誉查询与缓存、自动刷新偏好、失败提示，以及深色、浅色和 1024×660 窗口布局。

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
- [Clash Verge Service IPC](vendor/clash-verge-service-ipc/UPSTREAM.md) 提供服务源码。AbsClash 为 Windows 服务、IPC 和服务状态目录设置了独立标识。
- [IPQuery](https://ipquery.io/developers/fields) 提供手动查询时显示的出口 IP 信誉字段。
- [上游构建说明](https://github.com/clash-verge-rev/clash-verge-rev/blob/e04fae62d961e2fda8dd71b1e792499828e8e0cd/CONTRIBUTING.md)和 [Tauri 编译环境](https://tauri.app/start/prerequisites/)列出原生构建依赖。

AbsClash 由用户独立维护。上游 Clash Verge Rev 与本改造均按 [GPL-3.0-only](LICENSE) 提供，保留上游版权声明。
