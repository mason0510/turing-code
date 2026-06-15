# Turing Code

Turing Code 是 Turing 多模态 CLI 的客户端安装包。

它不是通用聊天壳，而是一个面向创业者、独立开发者和科研人员的命令行入口，用来把编码、研究、内容生成和多模型协作组织到同一条终端工作流里。

## 这个仓库是什么

这个仓库公开的是 **`turing-code` npm 客户端包**。

它负责：

- 提供全局命令 `turing`
- 在安装后按当前系统下载对应平台的客户端二进制
- 提供若干 provider wrapper 入口

它不负责公开完整私有源码历史，也不承载其他独立子项目。

## 适用人群

- 创业者：快速把想法变成原型、脚本和演示材料
- 独立开发者：在一个终端入口里组织编码、调试和多模型调用
- 科研人员：把资料整理、实验辅助和结果产出串起来

## 安装

要求：

- Node.js >= 18
- 支持 macOS / Linux / Windows

全局安装：

```bash
npm i -g turing-code
```

安装后默认提供：

```bash
turing
```

## 支持平台

安装时会自动下载对应平台二进制：

- macOS x64
- macOS arm64 / Apple Silicon
- Linux x64
- Windows x64

当前默认下载源：

- `https://turing.tap365.org/v1.1.7/`

如果你在国内网络环境下需要镜像，可在安装前指定：

```bash
TURING_DOWNLOAD_BASE_URL=https://tap365.cn/turing/v1.1.7 npm i -g turing-code
```

## 常用 provider wrapper

仓库内包含这些入口脚本：

- `turing`
- `turingopenai`
- `turinggoogle`
- `turinggrok`
- `turingclaude`
- `turinggemini`
- `turingp`

如需额外生成 provider wrapper，可在安装后执行：

```bash
curl -fsSL https://turing.tap365.org/v1.1.7/setup-provider-wrappers.sh | bash
```

## 配置方式

Turing 的 `provider / base_url / api_key / model` 属于运行时配置。

默认建议：

- 日常统一用 `turing`
- 需要兼容特定上游时，再用 `turingopenai` / `turinggoogle` / `turinggrok` 等入口

当前默认路由：

- `turing` → `https://sub-lb.tap365.org/v1`
- `turingopenai` → `https://progpt.tap365.org/c2a-4a57f72b/v1`
- `turinggoogle` → `https://google.tap365.org/v1`
- `turinggrok` → `https://grok74.tap365.org/v1`

## 示例

```bash
turing --help
```

```bash
GOOGLE_API_KEY="your-google-key" turinggoogle -p "只回复 ok"
```

```bash
turinggoogle image generate \
  --api-key "your-google-key" \
  --model "gemini-3.1-flash-image" \
  "一只极简黑猫插画，白底，单主体，海报感" \
  -o ./black-cat.jpg
```

## 文档与反馈

文档：

- `https://turing.tap365.org/`
- `https://turing.tap365.org/v1.0.0/`

反馈入口：

- `https://turing.tap365.org/feedback-simple/`

## 开源说明

当前仓库以客户端分发与安装链路为主，目标是让用户能稳定获取和使用 Turing CLI。

如果后续会拆分更多模块（例如 SDK、协作工作台或其他子项目），建议分别独立建仓，避免边界混乱。
