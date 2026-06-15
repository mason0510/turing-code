#!/usr/bin/env node

import {
  buildTuringOpenAIArgv,
  buildTuringOpenAIEnv,
  launchBinaryPath,
  resolvePackageBinaryPath,
} from './presetLauncher.js'

launchBinaryPath({
  binaryPath: resolvePackageBinaryPath(import.meta.url),
  argv: buildTuringOpenAIArgv(process.argv.slice(2)),
  env: buildTuringOpenAIEnv(process.env),
  missingBinaryMessage: '错误：Turing Code 二进制不存在，请重新执行 npm 安装。',
})
