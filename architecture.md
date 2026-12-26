# Soar M1 Architecture & Wave 2 Contract

Status: locked by Wave 1 (2026-12-24). Canonical copy: `~/.capy/drive/captain-captain/specs/soar-m1.md`.
Scope: M1 MVP from `macos_process_proxy_solution.md` §7.3 + §8 M1 acceptance list. All work is local to the Mac; no cloud machines.

## 1. Scope

Ship a native-UI MyGo app (`github.com/egoist/mygo v1.0.0-beta.15`) with a mihomo sidecar:

- Menu bar popup, 280pt wide: master switch, status port, default node quick-select, whitelist entry, safe exit.
- Main window: top status bar (`Network Healthy`, `System Proxy`, disabled `TUN Mode`) + sidebar + two tabs:
  - **Whitelist**: search, All/Enabled/CLI filter, `+ Add Path`, rows (monogram, name, path, mode dropdown Smart/Proxy/node/Direct, toggle).
  - **Subscription & Settings**: read-only subscription cache card + `Update Now`, default node select, settings (mixed port + auto-shift, bypass list, auto-sync NIC, launch on login).
- Four warning banners: crash residue self-heal (amber, one-click restore), port shift notice, system permission lock notice, unsigned quarantine guidance.
- Core loop: mihomo lifecycle + external-controller API, 5-layer config compiler, system proxy via `networksetup` + snapshot/restore + crash self-heal, whitelist store + `.app` scanner, port fallback, network watcher.

Out of scope for M1: Overview/Connections/Proxies/Rules/Kernel pages, TUN mode, kernel online updates, real app icons (monogram tiles are fine), i18n. Leave seams (packages, types, `Status` fields) for them.

Hard budget: **each Go file ≤ 1000 lines** (user rule: 单文件不超过 1k 行), enforced by `scripts/loc.sh`; total lines are not capped; dependencies limited to `github.com/egoist/mygo`, stdlib, `gopkg.in/yaml.v3`.

## 2. Feasibility findings (verified on this Mac, macOS 26.4 arm64, Go 1.27.1)

### 2.1 MyGo native template and build

- `go run github.com/egoist/mygo/cmd/mygo@v1.0.0-beta.15 init -template native /tmp/mygo-probe` works. MyGo requires Go ≥ 1.27.3; the local Go 1.27.1 auto-switches to go1.27.5 via `GOTOOLCHAIN`. `go.mod` pins `go 1.27.5` and `tool github.com/egoist/mygo/cmd/mygo`.
- `mygo.json` fields used: `name` ("Soar"), `identifier` (`dev.s0z1e.soar`), `version` ("0.1.0"), `out` ("build"), `macos.infoPlist.LSUIElement: true` (menu-bar accessory app, no Dock icon). `resources/icon.png` is picked up automatically as the app icon (1024×1024 PNG).
- `go tool mygo build` compiles, ad-hoc signs, and packages `build/darwin-arm64/Soar.app` plus `soar-0.1.0-arm64.dmg` in ~5s. `open build/darwin-arm64/Soar.app` launches; the process stays alive and quits cleanly with `osascript -e 'tell application "Soar" to quit'`. `go tool mygo dev` builds a `Soar Dev` bundle and live-reloads on `.go` changes.
- Native UI needs no webview; `GOFLAGS=-tags=mygo_nowebview` can shrink the binary later.

### 2.2 Tray icon + 280pt popup

Decision: **tray click toggles a frameless non-activating `Panel` window** (not a tray menu). This matches MyGo's `examples/menubar-native` and gives the custom Obsidian Precision popup.

Pinned API:

```go
mygo.App.SetActivationPolicy(mygo.ActivationPolicyAccessory)
mygo.App.OnWindowAllClosed(func() {}) // keep running with no window
tray, err := mygo.NewTray(mygo.TrayOptions{Icon: trayIcon, IconIsTemplate: true, ToolTip: "Soar"})
tray.OnClick(app.TogglePopup) // no TrayOptions.Menu on macOS: a menu would consume the click
popup := mygo.NewWindow(mygo.WindowOptions{
    Title: "Soar", Width: 280, Height: 340, Hidden: true,
    Panel: true, Frameless: true, CornerRadius: 14,
    DisableResize: true, DisableMinimize: true, DisableMaximize: true, DisableFullScreen: true,
    AlwaysOnTop: true, SkipTaskbar: true, BackgroundColor: theme.Bg,
    Content: ui.View(app.PopupView),
})
popup.OnBlur(popup.Hide)
popup.OnClose(func(e *mygo.CloseEvent) { if !e.Quitting { e.PreventDefault(); popup.Hide() } })
```

- `Panel: true` gives an `NSPanel` (nonactivating, floats over all apps/Spaces, key without activating the app, out of Dock/app switcher). `Frameless + CornerRadius` rounds corners; `OnBlur` hides on outside click; `ui.Shortcut(0, ui.KeyEscape, hide)` closes on Escape.
- Positioning (Wave 2 `placePopup`): `anchor := tray.Bounds()`; if empty (Linux/overflow) `popup.Center()`; else `area := mygo.Screen.DisplayNearestPoint(centerOf(anchor)).WorkArea`, `x = anchor.X + (anchor.Width - popupWidth)/2`, `y = anchor.Y + anchor.Height + 6`, flip above if it overflows, clamp to `area`. `popup.SetPosition(x, y)`.
- Right-click fallback (Wave 2): `tray.OnRightClick` sets a temporary menu (`Open Soar`, separator, `RoleQuit`), calls `tray.PopUpMenu()`, then `tray.SetMenu(nil)`.
- Tray icon: `internal/ui/shell/tray.png`, 32×32 black-on-transparent template PNG (`IconIsTemplate: true`); macOS tints it for light/dark menu bars.

### 2.3 Animation APIs

Verified in MyGo `ui`/`style` source and docs:

- `ui.Animate(&ui.Transition{Animation: ui.Snappy, Position: true, Colors: true, Opacity: true, Pose: true})` on `Element.Style`.
- Springs: `ui.Smooth` (default, no bounce), `ui.Snappy` (slight bounce 0.15), `ui.Bouncy` (0.3); curves via `ui.Animation{Duration: 150*time.Millisecond, Ease: ui.EaseOut}`.
- `s.Enter(...)` / `s.Exit(...)` merge start/end styles; `s.Collapse` in Exit gives layout room back; `s.Blur` crosses blur.
- Interactive states: `s.Hover`, `s.Pressed`, `s.Focused`, `s.FocusVisible`, `s.Disabled`, `s.Checked`, `s.When`, `s.GroupHover`/`s.GroupPressed`/`s.GroupFocusWithin` (with `Element.Group()`).
- Numeric text: `Element.ContentTransition(ui.ContentTransition{Numeric: true, Animation: ui.Snappy})`.
- Reduced motion is handled by MyGo automatically (`Pose`/`Position`/`Size` snap; colors/opacity still animate).
- View tests: `ui.NewTester(view, w, h)`, `tt.Click`, `tt.Type`, `tt.HasText`, `tt.Texts`, `tt.Untracked`, `tt.Animating`, `tt.Advance`, `tt.Close`.

### 2.4 mihomo darwin-arm64

- Latest release at check time: **v1.19.35**, asset `mihomo-darwin-arm64-v1.19.35.gz` (20,665,854 bytes):
  `https://github.com/MetaCubeX/mihomo/releases/download/v1.19.35/mihomo-darwin-arm64-v1.19.35.gz`
- Dev fixture binary lives at `~/.capy/work/mihomo-dev/mihomo` (never committed; `.gitignore` also ignores `/testdata/bin/`). `scripts/verify.sh` exports `SOAR_MIHOMO` to it when present.
- `mihomo -v` → `Mihomo Meta v1.19.35 darwin arm64 with go1.26.12 ...`, tags `with_gvisor`.
- `mihomo -t -f <config>` dry-run works. Verified config shape:
  - `find-process-mode: strict`, `bind-address: 127.0.0.1`, `allow-lan: false`, `external-controller: 127.0.0.1:<port>`, `secret: <random>`, `geo-auto-update: false`.
  - `PROCESS-PATH,<exact path>,<target>` for exact CLI paths.
  - `PROCESS-PATH-WILDCARD,<path>/*,<target>` for `.app/*` prefixes (use the `-WILDCARD` rule type; plain `PROCESS-PATH` is exact-match).
  - `SUB-RULE,(PROCESS-PATH-WILDCARD,/Applications/Cursor.app/*),app_0` with `sub-rules: { app_0: [MATCH,PROXY] }` passes dry-run. `MATCH` inside a sub-rule is valid.
  - `PROCESS-NAME,mihomo,DIRECT` and `PROCESS-NAME,Soar,DIRECT` guard against loops.
- Controller API (Wave 2): `GET /version` health; `PUT /proxies/PROXY` body `{"name":"<node>"}`; `PUT /configs?force=true` body `{"path":"<config>"}` reload; header `Authorization: Bearer <secret>`. Config path must be inside mihomo's `-d` working dir (or `SAFE_PATHS`).

### 2.5 networksetup / local network caveat

- Read-only probes on this Mac: `networksetup -listallnetworkservices` lists `Thunderbolt Bridge`, `Wi-Fi`, `iPhone USB`, `cp(0074)` (FortiClient VPN). `networksetup -listnetworkserviceorder` maps `Wi-Fi` → `en0`. `route -n get default` currently reports `interface: utun4` because the VPN is active.
- Therefore `ActiveService()` must map the route interface to a networksetup service with a non-empty `Device:`; if the interface is a VPN `utun*` not present in the service list, prefer `Wi-Fi`, else the first enabled service. Do not blindly use the route interface as a service name.
- `networksetup -getwebproxy <svc>` output: `Enabled: No`, `Server:`, `Port: 0`, `Authenticated Proxy Enabled: 0`. `-getproxybypassdomains` prints `There aren't any bypass domains set on <svc>.` when empty.
- Apply: `-setwebproxy`, `-setsecurewebproxy`, `-setsocksfirewallproxy` with `127.0.0.1 <port>`, then `-setproxybypassdomains <svc> <list...>`. Restore: set each proxy back to snapshot server/port if it was enabled, else `-setwebproxystate`/`-setsecurewebproxystate`/`-setsocksfirewallproxystate <svc> off`; restore bypass list or `Empty`. Wave 3 verifies the real round-trip; Wave 2 unit-tests parsing with fixtures.

## 3. Package layout, ownership, and line budgets

Production Go only (non-test). Hard rule: each `.go` file ≤ 1000 lines. Per-package budgets below are guidance for the full M1 seams (sum **1315**); `scripts/loc.sh` enforces the per-file limit and reports package totals. Final M1 production Go is 2661 effective lines (each file ≤ 1000).

| Seam owner (Wave 2) | Package / file | Budget | Responsibility |
| --- | --- | ---: | --- |
| Core | `internal/core/types.go` | 85 | Shared types, defaults, events, notices |
| Core | `internal/core/kernel.go` | 80 | Kernel resolution, `-v`, `-t`, start/stop, controller API, `PickPort` |
| Core | `internal/core/config.go` | 80 | 5-layer config compiler + atomic write |
| Core | `internal/core/sysproxy.go` | 90 | networksetup parse/apply/restore, snapshot file, residue |
| Core | `internal/core/whitelist.go` | 60 | Store load/save/add/update/remove, `.app` scanner |
| Core | `internal/core/app.go` | 175 | Orchestrator: lifecycle, port fallback, watcher, events |
| Core | **core subtotal** | **570** | |
| Core | `internal/state/state.go` | 55 | UI signals + `Apply(core.Event)` |
| Theme + components | `internal/ui/theme/theme.go` | 75 | Tokens, `Theme()`, shared styles, transitions |
| Theme + components | `internal/ui/components/primitives.go` | 85 | `Pill`, `Banner`, `Monogram`, `Card` |
| Theme + components | `internal/ui/components/whitelist.go` | 65 | `WhitelistRow`, `FilterBar` |
| Theme + components | `internal/ui/components/settings.go` | 65 | `SubscriptionCard`, `NodeSelect`, `SettingsPanel` |
| Theme + components | `internal/ui/components/popup.go` | 45 | `Popup` (280pt menu bar popup) |
| Theme + components | **components subtotal** | **260** | |
| Pages | `internal/ui/pages/whitelist.go` | 70 | Whitelist page |
| Pages | `internal/ui/pages/settings.go` | 50 | Subscription & Settings page |
| Pages | **pages subtotal** | **120** | |
| Shell + popup | `internal/ui/shell/shell.go` | 120 | Main window, status bar, sidebar, banners, tabs |
| Shell + popup | `internal/ui/shell/popup.go` | 85 | Tray, popup window, anchoring, right-click menu |
| Shell + popup | **shell subtotal** | **205** | |
| Shell + popup | `main.go` | 30 | App wiring, activation policy, `App.Run` |
| | **Total** | **1315** | |

Rules: one owner per file; do not edit another seam's files. If a seam needs more budget, message the Captain; the hard rule is each file ≤ 1000 lines.

## 4. Core types (`internal/core/types.go`)

```go
type Mode string
const ModeSmart, ModeProxy, ModeDirect, ModeNode Mode = "Smart", "Proxy", "Direct", "Node"

type WhitelistEntry struct {
    ID, Name, Path, Kind string // Kind: "app" | "cli"; ID == Path
    Mode                 Mode
    Node                 string // when Mode == ModeNode
    Enabled              bool
}

type Settings struct {
    MixedPort      int      // default 7890
    AutoShift      bool     // default true
    Bypass         []string // default 127.0.0.1, localhost, *.local, 192.168.*
    AutoSyncNIC    bool     // default true
    LaunchOnLogin  bool
    DefaultNode    string
    ControllerPort int      // default 9090
    Overrides      []string // L2 user override rules
}
func DefaultSettings() Settings

type Status struct {
    Running, Healthy, PortShifted, SystemProxy bool
    Port          int
    Controller    string // 127.0.0.1:<controllerPort>
    Interface     string // active networksetup service, e.g. "Wi-Fi"
    KernelVersion string
}

type ProxySetting struct { Enabled bool; Server string; Port int }
type Snapshot struct {
    Service   string
    Web, SecureWeb, Socks ProxySetting
    Bypass    []string
    PID       int
}

type KernelInfo struct { Path, Version, Source string } // Source: "dev" | "builtin" | "installed"
type Subscription struct {
    Name, URL, CachePath string
    Nodes                []string
    UpdatedAt            time.Time
}

type NoticeKind string
const NoticeCrashResidue, NoticePortShift, NoticePermission, NoticeQuarantine NoticeKind = "crash_residue", "port_shift", "permission", "quarantine"
type Notice struct { Kind NoticeKind; Title, Body, Action string; Dismissible bool }
type Banner = Notice

type EventKind string
const EventStatus, EventEntries, EventSettings, EventSubscription, EventNotices EventKind = "status", "entries", "settings", "subscription", "notices"
type Event struct {
    Kind     EventKind
    Status   Status
    Entries  []WhitelistEntry
    Settings Settings
    Sub      Subscription
    Notices  []Notice
}
```

## 5. Core APIs

### 5.1 Kernel (`internal/core/kernel.go`)

```go
type Kernel struct { /* info, dir, controller, secret, cmd */ }
func NewKernel(info KernelInfo, dir, controller, secret string) *Kernel
func ResolveKernel() KernelInfo // SOAR_MIHOMO env → .app/Contents/Resources/mihomo → PATH → zero
func (k *Kernel) Info() KernelInfo
func (k *Kernel) Version(ctx context.Context) (string, error) // mihomo -v, trimmed
func (k *Kernel) DryRun(ctx context.Context, configPath string) error // mihomo -t -f
func (k *Kernel) Start(ctx context.Context, configPath string) error // exec -d dir -f config
func (k *Kernel) Stop() error // kill + wait, nil-safe
func (k *Kernel) Reload(ctx context.Context, configPath string) error // PUT /configs?force=true
func (k *Kernel) SelectNode(ctx context.Context, group, node string) error // PUT /proxies/<group>
func (k *Kernel) Healthy(ctx context.Context) bool // GET /version with Bearer secret
func PickPort(port int, autoShift bool) (int, bool, error) // probe 127.0.0.1:<port>; +1…+20 when autoShift; returns port, shifted, err
```

### 5.2 Config compiler (`internal/core/config.go`)

```go
type ConfigInput struct {
    Settings Settings
    Entries  []WhitelistEntry
    Sub      Subscription
    Port     int    // resolved mixed port
    Secret   string // external-controller secret
}
func Compile(in ConfigInput) ([]byte, error)
func WriteConfig(in ConfigInput, path string) error // atomic temp+rename, 0600
```

Compiler layers (strict order):

1. **L1 anti-loop / LAN guard**: `PROCESS-NAME,mihomo,DIRECT`; `PROCESS-NAME,Soar,DIRECT`; `IP-CIDR,127.0.0.0/8,DIRECT,no-resolve`; `10.0.0.0/8`; `172.16.0.0/12`; `192.168.0.0/16`; `169.254.0.0/16`; `224.0.0.0/4`; `DOMAIN,localhost,DIRECT`; `DOMAIN-SUFFIX,local,DIRECT`.
2. **L2 user overrides**: `Settings.Overrides` lines appended verbatim (trimmed, non-empty).
3. **L3 exact path / CLI**: enabled entries with `Kind == "cli"` or path not ending `/*` → `PROCESS-PATH,<path>,<target>`.
4. **L4 app whitelist**: enabled entries with `Kind == "app"` or path ending `/*` → `SUB-RULE,(PROCESS-PATH-WILDCARD,<path>),app_<i>` and `sub-rules.app_<i> = [MATCH,<target>]`. Target: Smart → `PROXY` (M1; M2 seam: subscription rules/GEOIP inside sub-rule), Proxy → `PROXY`, Node → node name if present in `Sub.Nodes` else fallback `PROXY` (断链防呆), Direct → `DIRECT`.
5. **L5 fallback**: `MATCH,DIRECT`.

Subscription cache: read `Sub.CachePath` YAML (read-only), copy `proxies`, `proxy-groups`, `proxy-providers` into the compiled doc; never mutate the cache. A missing cache file compiles as an empty subscription (no error); malformed YAML or a non-mapping top level is an error. If no `PROXY` group exists, synthesize `{name: PROXY, type: select, proxies: [<nodes...>, DIRECT]}`. Base doc: `mixed-port`, `allow-lan: false`, `bind-address: 127.0.0.1`, `mode: rule`, `log-level: info`, `external-controller: 127.0.0.1:<ControllerPort>`, `secret`, `find-process-mode: strict`, `geo-auto-update: false`, `profile.store-selected: true`.

### 5.3 System proxy (`internal/core/sysproxy.go`)

```go
func ActiveService() (string, error) // route iface → networksetup service; VPN fallback Wi-Fi/first enabled
func CaptureSnapshot(service string) (Snapshot, error)
func ParseProxy(out string) ProxySetting
func ParseBypass(out string) []string
func ApplySystemProxy(service string, port int, bypass []string) error
func RestoreSystemProxy(snap Snapshot) error
func ClearSystemProxy(service string) error
func LoadSnapshot(path string) (Snapshot, error)
func SaveSnapshot(path string, snap Snapshot) error
func DetectResidue(path string) (Snapshot, bool)
```

Snapshot file: `<DataDir>/snapshot.json` (0600). On start: if `DetectResidue` true → add `NoticeCrashResidue` with action `Restore Network`; `RestoreNetwork` restores snapshot, clears file, removes notice. On safe exit: stop kernel, restore snapshot if present, remove snapshot, quit. Port fallback: `net.Listen("tcp", "127.0.0.1:<port>")` probe; if occupied and `AutoShift`, try +1…+20; set `Status.PortShifted` and `NoticePortShift`; controller port shifts the same way if occupied. Network watcher: ticker (5s) checks `ActiveService()`; if changed and `AutoSyncNIC` and running, capture snapshot for new service (if none), re-apply proxy, update `Status.Interface`.

### 5.4 Whitelist store (`internal/core/whitelist.go`)

```go
type Store struct { Path string; Entries []WhitelistEntry }
func NewStore(path string) *Store
func (s *Store) Load() error
func (s *Store) Save() error
func (s *Store) Add(path string) (WhitelistEntry, error) // idempotent by ID; enables existing
func (s *Store) Update(e WhitelistEntry) error // replace by ID, save
func (s *Store) Remove(id string) error // delete by ID, save
func EntryFromPath(path string) WhitelistEntry // .app/* → Kind app, Name base without .app; else cli
func ScanApps(dirs ...string) ([]WhitelistEntry, error) // default /Applications + ~/Applications; sorted by Name
```

Store file: `<DataDir>/whitelist.json` (0600). `Add` trims path; empty path → `os.ErrInvalid`. `.app` entries use `/Applications/Foo.app/*`; CLI entries use exact executable path.

### 5.5 Orchestrator (`internal/core/app.go`)

```go
type Options struct { DataDir string; Kernel KernelInfo; Port int; DryRun bool }
type App struct { /* opts, store, kernel, settings, sub, status, notices, mutex, subscribers */ }
func New(opts Options) *App // defaults: DataDir ~/Library/Application Support/Soar, Port 7890
func (a *App) Start(ctx context.Context) error // load store/settings/sub, residue check, kernel version
func (a *App) Stop(ctx context.Context) error // safe exit: stop kernel, restore snapshot
func (a *App) Toggle(ctx context.Context, on bool) error // on: pick port, compile+dry-run, start kernel, apply proxy; off: stop, restore
func (a *App) Status() Status
func (a *App) Entries() []WhitelistEntry
func (a *App) Settings() Settings
func (a *App) Subscription() Subscription
func (a *App) Notices() []Notice
func (a *App) UpdateEntry(ctx context.Context, e WhitelistEntry) error // persist, recompile, hot reload; node-only change → SelectNode
func (a *App) AddPath(ctx context.Context, path string) (WhitelistEntry, error)
func (a *App) RemoveEntry(ctx context.Context, id string) error
func (a *App) UpdateSettings(ctx context.Context, s Settings) error // persist, recompile if running
func (a *App) UpdateSubscription(ctx context.Context) error // fetch to cache, parse nodes, refresh status
func (a *App) SelectNode(ctx context.Context, node string) error // controller SelectNode("PROXY", node) + persist DefaultNode
func (a *App) RestoreNetwork() error // restore snapshot, clear residue notice
func (a *App) Dismiss(kind NoticeKind)
func (a *App) Subscribe(fn func(Event)) (cancel func())
```

Event flow core→UI: every mutation calls `emit(Event{Kind: ...})`; `state.State.Apply(ev)` sets the matching signal. UI never calls core directly; `state.Actions` callbacks are wired in `main.go` (Wave 2) to `App` methods and run in goroutines where blocking (subscription update, toggle). Signals are safe to set from any goroutine.

## 6. UI state model (`internal/state/state.go`)

```go
const TabWhitelist, TabSettings = 0, 1
const FilterAll, FilterEnabled, FilterCLI = 0, 1, 2

type Actions struct {
    Toggle         func(on bool)
    UpdateEntry    func(core.WhitelistEntry)
    AddPath        func(path string)
    RemoveEntry    func(id string)
    UpdateSettings func(core.Settings)
    UpdateSub      func()
    SelectNode     func(node string)
    RestoreNetwork func()
    DismissNotice  func(core.NoticeKind)
    SafeExit       func()
}

type State struct {
    Status       *ui.Signal[core.Status]
    Entries      *ui.Signal[[]core.WhitelistEntry]
    Settings     *ui.Signal[core.Settings] // initialized to core.DefaultSettings()
    Subscription *ui.Signal[core.Subscription]
    Notices      *ui.Signal[[]core.Notice]
    Tab          *ui.Signal[int]
    Filter       *ui.Signal[int]
    Query        *ui.Signal[string]
    Busy         *ui.Signal[bool]
    Actions      Actions
}
func New() *State
func (s *State) Apply(ev core.Event)
```

`main.go` (Wave 2) creates `state.New()`, `core.New(core.Options{DataDir: ..., Kernel: core.ResolveKernel(), Port: 7890})`, wires `st.Actions` to `app` methods, subscribes `app.Subscribe(st.Apply)`, and starts `app.Start(ctx)`.

## 7. Theme tokens (`internal/ui/theme/theme.go`)

Obsidian Precision dark graphite; emerald = proxied/healthy, slate = direct/idle, amber = warning/update.

- Colors: `Bg #0B0D10`, `Surface #12151A`, `SurfaceHover #181C22`, `SurfacePressed #1E232B`, `Border #232830`, `BorderStrong #2E3540`, `Text #E6E9EE`, `TextMuted #8B93A1`, `Emerald #10B981` (hover `#16C68E`, pressed `#0EA372`), `Amber #F59E0B` (bg `#2A1F0A`, border `#6B4A12`), `SlateText #94A3B8`, `Danger #EF4444`, `Mono "Menlo"`.
- Radii: card 12, control/input 8, row 8, pill 999, popup window 14.
- Spacing: base 4; page padding 24, card padding 16, row padding 12×14, gaps 16/12/8/6.
- Font sizes: title 26 bold, H2 15 semibold, body 13, muted 12, micro 10 semibold tracking 0.8, mono 12 (Menlo), mono big 20 semibold.
- `Theme()` returns a locked dark `*ui.Theme` with the palette above, `Radius 8`, `FontSize 13`, `Spacing 4`. Each window view calls `ui.Current().SetTheme(theme.Theme())`.
- Shared style bundles: `Page`, `Card`, `Title`, `H2`, `Body`, `Muted`, `MonoText`, `Pill`, `PillEmerald`, `PillSlate`, `PillAmber`, `PillDanger`, `Banner`, `Input`.
- Transitions: `Snappy`, `Smooth`, `Bouncy`, `RowTr` (`Snappy` + Position/Colors/Opacity/Pose); `EnterFade`/`ExitFade` (`Opacity 0, Y -6`), `EnterRow`/`ExitRow` (`Opacity 0, Y -4` / `Opacity 0, X 12`), `EnterPanel`/`ExitPanel` (`Opacity 0, Y 6, Scale 0.98`).

## 8. Component API (`internal/ui/components`)

Components are plain functions taking props/signals; they never read `state.State` or another component's state. Reactive props are functions (`func() T`) or `*ui.Signal[T]` so components stay decoupled and testable.

```go
// primitives.go
type Tone int
const ( ToneEmerald Tone = iota; ToneSlate; ToneAmber; ToneDanger )
type PillProps struct { Label string; Tone Tone; Dot bool }
func Pill(p PillProps) ui.Element

type BannerProps struct { Notice core.Notice; OnAction func(); OnDismiss func() }
func Banner(p BannerProps) ui.Element

type MonogramProps struct { Name string; Kind string; Size float32 }
func Monogram(p MonogramProps) ui.Element

type CardProps struct { Title string; Subtitle string; Children func() }
func Card(p CardProps) ui.Element

// whitelist.go
type WhitelistRowProps struct {
    Entry    core.WhitelistEntry
    Nodes    func() []string
    OnToggle func(on bool)
    OnMode   func(mode core.Mode, node string)
    OnRemove func()
}
func WhitelistRow(p WhitelistRowProps) ui.Element

type FilterCounts struct { All, Enabled, CLI int }
type FilterBarProps struct {
    Query  *ui.Signal[string]
    Filter *ui.Signal[int]
    Counts FilterCounts
    OnAdd  func()
}
func FilterBar(p FilterBarProps) ui.Element

// settings.go
type SubscriptionCardProps struct { Sub core.Subscription; Busy func() bool; OnUpdate func() }
func SubscriptionCard(p SubscriptionCardProps) ui.Element

type NodeSelectProps struct { Nodes func() []string; Selected func() string; OnSelect func(node string) }
func NodeSelect(p NodeSelectProps) ui.Element

type SettingsPanelProps struct { Settings core.Settings; OnChange func(core.Settings) }
func SettingsPanel(p SettingsPanelProps) ui.Element

// popup.go
type PopupProps struct {
    Status          func() core.Status
    Settings        func() core.Settings
    Nodes           func() []string
    OnToggle        func(on bool)
    OnNode          func(node string)
    OnOpenWhitelist func()
    OnExit          func()
}
func Popup(p PopupProps) ui.Element
```

Behavior contract for Wave 2:

- `Pill`: dot + label, tone styles, `ui.Animate(theme.Snappy)`.
- `Banner`: amber row, title, body, optional action button (`Notice.Action`), optional dismiss `×` (`Dismissible`), `EnterFade`/`ExitFade` + `Snappy`.
- `Monogram`: 32pt rounded tile, first rune uppercase, Menlo bold, `#1B2028` bg; CLI variant `#14181E`.
- `Card`: surface card with optional title/subtitle and children.
- `WhitelistRow`: monogram, name + mono path, mode dropdown (`Smart`/`Proxy`/`Direct`/nodes via `ui.Popover`), toggle (`ui.Switch` with local signal + `ui.Watch` ready guard), hover-revealed remove `×`; `RowTr` + `EnterRow`/`ExitRow`; `Group()` for hover actions.
- `FilterBar`: search input (`Query`), `ui.Segmented(Filter, "All", "Enabled (N)", "CLI")`, `+ Add Path` button.
- `SubscriptionCard`: title, `N Nodes · Updated HH:MM`, `Read-Only Cache · Whitelist Isolated` emerald pill, `Update Now` button disabled while `Busy()`.
- `NodeSelect`: button showing selected node + `▾`, popover listing `Nodes()` with `OnSelect`.
- `SettingsPanel`: mixed port input + auto-shift toggle, bypass list input, auto-sync NIC toggle, launch on login toggle; emits `OnChange` on submit/toggle (ready guard to skip mount).
- `Popup`: 280pt column: title + master switch (synced to `Status().Running`, calls `OnToggle` only on user change), mono `127.0.0.1:<port>`, default node quick-select (popover lists `Nodes()` with `OnNode`, plus manual node-name entry), `Whitelist…` (`OnOpenWhitelist`), `Safe Exit` (`OnExit`), `EnterPanel`/`ExitPanel` + `Snappy`.

## 9. Pages & shell API

```go
// internal/ui/pages
func Whitelist(st *state.State)
func Settings(st *state.State)

// internal/ui/shell
type App struct { State *state.State; Main *mygo.Window; Popup *mygo.Window; Tray *mygo.Tray }
func New(st *state.State) *App
func (a *App) Ready() // create tray, popup, main window; called from mygo.App.WhenReady
func (a *App) MainView() // main window view: status bar + sidebar + banners + tabs
func (a *App) PopupView() // 280pt popup view
func (a *App) ShowMain()
func (a *App) HidePopup()
func (a *App) TogglePopup()
```

Main window: 1000×660 (min 860×560), `StateKey: "main"`, `BackgroundColor: theme.Bg`. Layout: top status bar (48pt) with `Network Healthy` emerald pill left and `System Proxy` emerald + `TUN Mode` slate pills right; sidebar 200pt with `Soar` / `Process Whitelist` and nav items (M1: Whitelist, Subscription & Settings; M2 seams: Overview, Connections, Proxies, Rules, Kernel); content area with banners (`ui.Show` + `ui.For` over `Notices`), `ui.Tabs(st.Tab, "Whitelist", "Subscription & Settings")`, `ui.TabPanels(st.Tab, ...)`. Footer: core status (`● Core Running · 127.0.0.1:9090 · Wi-Fi` or `○ Core Stopped`) and `N Whitelisted · Auto-reload active`.

Whitelist page: title + subtitle, `FilterBar`, scrollable card list with `ui.For(filtered(st), key ID, WhitelistRow)`. The footer is rendered by the shell only (one footer for both tabs). Filtering: query matches name/path case-insensitively; Enabled filter; CLI filter (`Kind == "cli"`). `+ Add Path` opens a path prompt (Wave 2: `ui.Dialog` with `TextInput`, or `mygo.Dialog` file chooser; keep simple text input for M1).

Settings page: title + subtitle, `SubscriptionCard`, `Default Node` card with `NodeSelect`, `SettingsPanel`, scrollable.

## 10. Animation policy

- Standardize on springs: `ui.Snappy` for interactive/state changes (hover, pressed, toggles, pills, popovers, banners, rows); `ui.Smooth` for layout/panel transitions; `ui.Bouncy` only for success/celebration (e.g., master switch on, restore complete), never for routine hover.
- Every animated element carries `ui.Animate(theme.Snappy)` (or `RowTr` for rows). Paint-only props animate by default; enable `Position: true` for reordering rows, `Size`/`Width`/`Height` only for expanding panels.
- Enter/Exit: banners `EnterFade`/`ExitFade`; rows `EnterRow`/`ExitRow`; popup/panel `EnterPanel`/`ExitPanel`; tab content crossfade via `ui.TabPanels` + `Smooth`.
- Numeric text (port, counts, latency) uses `ContentTransition(ui.ContentTransition{Numeric: true, Animation: ui.Snappy})`.
- Hover/pressed via `s.Hover`/`s.Pressed`/`s.GroupHover` (no signal-driven style functions); focus rings via `s.FocusVisible`.
- Reduced motion: rely on MyGo; tests can call `tt.SetReduceMotion(true)` and assert no `tt.Animating()` after settle.

## 11. Test strategy

- Core unit tests (`internal/core/*_test.go`):
  - `config_test.go`: golden test for `Compile` (fixture subscription cache + entries covering Smart/Proxy/Node/Direct, CLI exact path, app wildcard, overrides, missing node fallback); assert L1→L5 order, `SUB-RULE`/`PROCESS-PATH-WILDCARD`, `MATCH,DIRECT` last. Integration: if `SOAR_MIHOMO` set, write compiled config and run `mihomo -t -f` (must exit 0).
  - `whitelist_test.go`: store load/save/add/update/remove, idempotent add, `.app` scanner with temp dirs.
  - `sysproxy_test.go`: `ParseProxy`/`ParseBypass` fixtures (enabled/disabled, empty bypass), snapshot JSON round-trip, `DetectResidue`.
  - `port_test.go`: occupy a port with `net.Listen`, assert fallback picks next free port and reports shifted; auto-shift off returns error.
  - `kernel_test.go`: `ResolveKernel` env precedence; version parse; controller health/select/reload against `httptest` server.
- View tests with `ui.NewTester`:
  - `internal/ui/components/*_test.go`: Pill tones, Banner action/dismiss, Monogram initial, WhitelistRow toggle/mode callbacks, FilterBar query/filter/add, SubscriptionCard busy, NodeSelect select, SettingsPanel change, Popup toggle/open/exit.
  - `internal/ui/pages/*_test.go`: Whitelist filtering (All/Enabled/CLI + search), Settings renders subscription/settings.
  - `internal/ui/shell/*_test.go`: MainView status pills/tabs/banners; PopupView 280pt content; `tt.Untracked()` empty; `tt.Advance(time.Second)` settles animations (`!tt.Animating()`).
- `scripts/verify.sh`: exports `SOAR_MIHOMO` to `~/.capy/work/mihomo-dev/mihomo` when present, then runs `go build ./... && go vet ./... && go test ./... && scripts/loc.sh`.
- `scripts/loc.sh`: counts non-blank, non-comment lines in non-test `.go` files with a Go scanner tool (`scripts/loc.go`, string literals respected); enforces the per-file ≤ 1000 hard gate and reports per-package guidance budgets.

## 12. Wave 2 seams and handoff

| Issue | Seam | Files owned |
| --- | --- | --- |
| #2 | Kernel | `internal/core/kernel.go`, `kernel_test.go`, `port_test.go` |
| #3 | Config compiler | `internal/core/config.go`, `config_test.go`, `testdata/` fixtures |
| #4 | System proxy | `internal/core/sysproxy.go`, `sysproxy_test.go` |
| #5 | Whitelist store | `internal/core/whitelist.go`, `whitelist_test.go` |
| #6 | Orchestrator + state | `internal/core/app.go`, `app_test.go`, `internal/state/state.go` |
| #7 | Theme + components | `internal/ui/theme/theme.go`, `internal/ui/components/primitives.go`, `whitelist.go`, `settings.go`, tests |
| #8 | Whitelist page | `internal/ui/pages/whitelist.go`, `whitelist_test.go` |
| #9 | Settings page | `internal/ui/pages/settings.go`, `settings_test.go` |
| #10 | Popup + tray | `internal/ui/components/popup.go`, `internal/ui/shell/popup.go`, tests |
| #11 | Shell + banners | `internal/ui/shell/shell.go`, `shell_test.go`, `main.go` |
| #12 | Integration + verify | wiring fixes across seams after merges, `docs/architecture.md` sync |

Wave 2 threads must not touch files outside their seam. `docs/architecture.md` is the contract; if a signature must change, message the Captain first. Dependencies (kernel/config/sysproxy/whitelist) are implemented in parallel from the same stubs: code against the locked signatures, and make your tests pass against the stubs in your worktree (Wave 3 runs the real end-to-end checks).

## 13. Open questions / risks

- `networksetup -setwebproxy` may require admin authorization on some Macs; Wave 3 verifies the real round-trip. If it prompts, M1 documents the permission-lock notice (`NoticePermission`).
- mihomo `PROCESS-PATH-WILDCARD` runtime matching (not just dry-run) must be verified in Wave 3 with a real app + curl; dry-run accepts it.
- `Smart` mode in M1 maps to `PROXY`; M2 adds subscription rules/GEOIP inside the app sub-rule. The seam is the `compileRules` target function.
- Subscription fetching: M1 `UpdateSubscription` downloads to cache (never logs URL); tests use fixtures, never real subscription URLs.
- App icon/tray icon are generated placeholders; real branding can replace `resources/icon.png` and `internal/ui/shell/tray.png` without code changes.
