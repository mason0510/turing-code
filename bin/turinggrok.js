#!/usr/bin/env node

import {
  buildTuringGrokArgv,
  buildTuringGrokEnv,
  runDirectTuringGrokIfHandled,
  launchBinaryPath,
  resolvePackageBinaryPath,
} from './presetLauncher.js'

const rawArgv = process.argv.slice(2)
const runtimeEnv = buildTuringGrokEnv(process.env)

if (!(await runDirectTuringGrokIfHandled(rawArgv, runtimeEnv))) {
  launchBinaryPath({
    binaryPath: resolvePackageBinaryPath(import.meta.url),
    argv: buildTuringGrokArgv(rawArgv),
    env: runtimeEnv,
    missingBinaryMessage: '错误：Turing Code 二进制不存在，请重新执行 npm 安装。',
  })
}
