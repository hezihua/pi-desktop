# pi-desktop

Electron 壳，窗口里打开 [Pi Web](https://github.com/agegr/pi-web)（`@agegr/pi-web` 0.22.2）。对话、模型和技能都由它提供，数据在 `~/.pi/agent`。本仓库只负责窗口、托盘，以及启动和退出时停掉本机页面。

需要 Node.js 24 或更高版本。`pnpm start` 用当前这个 Node 跑 Pi Web，不用 22。

```bash
pnpm install
pnpm start
```

关掉窗口后程序留在托盘里。退出会停掉 Pi Web。模型还没配置时，在页面的 Models 里填写。
