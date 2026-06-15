#!/usr/bin/env node

import {
  buildTuringClaudeArgv,
  buildTuringClaudeEnv,
  launchBinaryPath,
  resolvePackageBinaryPath,
} from './presetLauncher.js'

launchBinaryPath({
  binaryPath: resolvePackageBinaryPath(import.meta.url),
  argv: buildTuringClaudeArgv(process.argv.slice(2)),
  env: buildTuringClaudeEnv(process.env),
  missingBinaryMessage: '错误：Turing Code 二进制不存在，请重新执行 npm 安装。',
})
