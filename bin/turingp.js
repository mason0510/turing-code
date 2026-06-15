#!/usr/bin/env node

import {
  buildTuringpArgv,
  buildTuringpEnv,
  launchBinaryPath,
  resolvePackageBinaryPath,
} from './presetLauncher.js'

launchBinaryPath({
  binaryPath: resolvePackageBinaryPath(import.meta.url),
  argv: buildTuringpArgv(process.argv.slice(2)),
  env: buildTuringpEnv(process.env),
  missingBinaryMessage: '错误：Turing Code 二进制不存在，请重新执行 npm 安装。',
})

