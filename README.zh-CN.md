<p align="center">
  <img src="resources/claude.png" alt="claude-devtools for CodeAgent" width="600" />
</p>

<h1 align="center">claude-devtools for CodeAgent</h1>

<p align="center">
  <a href="README.md">English</a> | 简体中文
</p>

<p align="center">
  <strong>在一个桌面应用里查看 Claude Code 和 CodeAgent 的 session 日志。</strong>
</p>

<p align="center">
  <sub>基于 <a href="https://github.com/matt1398/claude-devtools">matt1398/claude-devtools</a> 改造，新增 CodeAgent session 日志支持。</sub>
</p>

---

> [!NOTE]
> 本仓库是基于 [matt1398/claude-devtools](https://github.com/matt1398/claude-devtools) 的 CodeAgent 定制版本。它保留原有 Claude Code 日志查看能力，并新增 CLI provider 切换、CodeAgent session 日志发现和渲染能力。

## 项目说明

原版 claude-devtools 用来读取 Claude Code 已保存在本机的 session 日志，并把终端里被折叠的工具调用、上下文、token 使用、subagent 活动等信息还原成可浏览、可搜索、可复制的界面。

本改造版在此基础上新增 CodeAgent 支持：

- **Claude Code sessions**：读取 `~/.claude/projects/`
- **CodeAgent sessions**：读取 CodeAgent provider 的 session 数据目录
- **Provider 切换**：项目列表、session 列表、搜索、缓存、上下文快照按 provider 隔离，避免 Claude Code 和 CodeAgent 数据串台
- **CodeAgent 展示**：CodeAgent session 在对话渲染中显示为 CodeAgent，而不是 Claude

## 用法

### 查看 Claude Code Session

1. 开发环境运行 `pnpm dev`，或打开打包后的应用。
2. 在 CLI/provider 选择器中选择 Claude Code。
3. 应用会扫描 `~/.claude/projects/` 下的 Claude Code session 日志。
4. 打开项目或仓库分组，即可查看对话、工具调用、subagent、上下文和 token 信息。

### 查看 CodeAgent Session

1. 启动应用。
2. 在 CLI/provider 选择器中切换到 **CodeAgent**。
3. 应用会扫描 CodeAgent provider 的 session 日志目录。
4. 打开 CodeAgent 项目或 session，即可查看时间线、工具调用、subagent 活动、上下文和 token 使用。

### Browser / HTTP 模式

HTTP 客户端和服务端路由会透传 `cliType` 查询参数，因此浏览器模式也能加载指定 provider 的数据：

```text
/api/projects?cliType=codeagent
/api/search?q=keyword&cliType=codeagent
```

## 安装与开发

### 从源码运行

**环境要求：** Node.js 20+，pnpm 10+

```bash
git clone https://github.com/Ricardo-cai531/claude-devtools.git
cd claude-devtools
pnpm install
pnpm dev
```

常用命令：

| 命令 | 说明 |
|------|------|
| `pnpm dev` | 启动开发模式 |
| `pnpm build` | 生产构建 |
| `pnpm typecheck` | TypeScript 类型检查 |
| `pnpm test` | 运行测试 |
| `pnpm audit:cac` | 检查本地 CAC 改动是否符合同步边界规则 |

## 主要功能

- **Session 时间线**：按用户消息、AI 回复、工具调用和系统事件组织对话
- **工具调用查看器**：查看 Read、Edit、Bash 等工具调用的输入输出
- **Subagent 树**：查看 subagent 执行链路、耗时、token 和成本
- **上下文追踪**：查看每轮对话中哪些内容占用了上下文窗口
- **跨 session 搜索**：通过命令面板搜索项目和会话内容
- **多 provider 支持**：在 Claude Code 和 CodeAgent session 日志之间切换
- **HTTP / standalone 模式**：可在浏览器或 Docker/Node 环境中运行

## CAC 同步规则

为了后续和社区 upstream 同步时减少冲突，本仓库对本地 CodeAgent/CAC 改动约定了边界规则：

- 新增 CAC-only 文件尽量使用 `-cac` 后缀
- 修改社区原有文件时，新增代码片段使用 `// region CAC ...` / `// endregion CAC` 包裹
- 较大的 CAC-only 逻辑优先拆到 `*-cac` 模块
- 同步 upstream 前运行 `pnpm audit:cac`

完整规则见 [docs/cac-sync-rules-cac.md](docs/cac-sync-rules-cac.md)。

## 与原项目的关系

本项目不是从零开发，而是基于 [matt1398/claude-devtools](https://github.com/matt1398/claude-devtools) 的改造版本。原项目的核心 UI、日志解析、工具调用查看、上下文展示等能力仍然保留；本仓库主要增加 CodeAgent session 日志支持和 provider 隔离。

## License

[MIT](LICENSE)
