import { describe, expect, test } from 'bun:test'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import {
  TURINGP_BASE_URL,
  TURINGP_ENV_FILE,
  TURINGP_MODEL,
  TURING_CLAUDE_MODEL,
  TURING_GOOGLE_BASE_URL,
  TURING_GOOGLE_MODEL,
  TURING_GROK_BASE_URL,
  TURING_GROK_MODEL,
  TURING_GROK_IMAGE_MODEL,
  TURING_OPENAI_IMAGE_MODEL,
  TURING_OPENAI_MODEL,
  buildTuringClaudeArgv,
  buildTuringClaudeEnv,
  buildTuringGoogleArgv,
  buildTuringGoogleEnv,
  buildTuringGoogleSettings,
  buildTuringGrokArgv,
  buildTuringGrokEnv,
  buildTuringGrokSettings,
  buildTuringMainEnv,
  buildTuringOpenAIArgv,
  buildTuringOpenAIEnv,
  buildTuringOpenAISettings,
  buildTuringpArgv,
  buildTuringpEnv,
  parseSimpleEnvFile,
} from './presetLauncher.js'

function extractInlineSettings(argv: string[]) {
  const settingsIndex = argv.indexOf('--settings')
  if (settingsIndex === -1) {
    return null
  }
  return JSON.parse(argv[settingsIndex + 1]!)
}

function createTuringConfigDir(config: Record<string, unknown> = {}) {
  void config
  const dir = mkdtempSync(join(tmpdir(), 'turing-config-'))
  return dir
}

function withoutGrokSecretFile(env: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'turing-grok-no-secret-'))
  return {
    ...env,
    CODEX_TURINGGROK_SUB_LB_KEY_FILE: join(dir, 'missing-key'),
  }
}

describe('provider 预设入口', () => {
  test('gemini 普通调用会强制落到 gemini-3.1-flash-lite-preview', () => {
    const argv = buildTuringpArgv(
      ['-p', 'hello'],
      {
        TURING_CONFIG_DIR: createTuringConfigDir(),
      },
      {},
    )

    expect(argv.slice(0, 6)).toEqual([
      '-p',
      'hello',
      '--model',
      TURINGP_MODEL,
      '--setting-sources',
      'user',
    ])
    expect(extractInlineSettings(argv)).toEqual({
      model: TURINGP_MODEL,
      env: {
        CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST: '1',
        TURING_DISABLE_GLOBAL_CONFIG: '1',
        TURING_PROVIDER_PRESET: 'gemini',
        CLAUDE_CODE_USE_GEMINI: '1',
        CLAUDE_CODE_USE_OPENAI_RESPONSES: '',
        CLAUDE_CODE_USE_BEDROCK: '',
        CLAUDE_CODE_USE_VERTEX: '',
        CLAUDE_CODE_USE_FOUNDRY: '',
        GEMINI_MODEL: TURINGP_MODEL,
        GEMINI_BASE_URL: TURINGP_BASE_URL,
      },
    })
  })

  test('gemini 已有 --model 时会剥离旧值并改成固定模型', () => {
    expect(
      buildTuringpArgv(
        [
          '-p',
          'hello',
          '--model',
          'gemini-2.5-flash',
        ],
        { TURING_CONFIG_DIR: createTuringConfigDir() },
        {},
      ).slice(0, 6),
    ).toEqual([
      '-p',
      'hello',
      '--model',
      TURINGP_MODEL,
      '--setting-sources',
      'user',
    ])

    expect(
      buildTuringpArgv(
        [
          '-p',
          'hello',
          '--model=gemini-2.5-flash',
        ],
        { TURING_CONFIG_DIR: createTuringConfigDir() },
        {},
      ).slice(0, 6),
    ).toEqual([
      '-p',
      'hello',
      '--model',
      TURINGP_MODEL,
      '--setting-sources',
      'user',
    ])
  })

  test('帮助、版本与子命令透传，不额外追加模型参数', () => {
    const baseEnv = { TURING_CONFIG_DIR: createTuringConfigDir() }
    expect(buildTuringpArgv(['--help'], baseEnv)).toEqual(['--help'])
    expect(buildTuringpArgv(['-v'], baseEnv)).toEqual(['-v'])
    expect(buildTuringpArgv(['auth', 'login'], baseEnv)).toEqual(['auth', 'login'])
  })

  test('openai image 子命令前带全局 flag 时，不再误注入 --setting-sources', () => {
    expect(
      buildTuringOpenAIArgv(
        ['--bare', 'image', 'generate', '--model', 'gpt-image-2', 'test prompt'],
        { TURING_CONFIG_DIR: createTuringConfigDir() },
      ),
    ).toEqual([
      '--bare',
      'image',
      'generate',
      '--model',
      'gpt-image-2',
      'test prompt',
    ])
  })

  test('grok image 子命令前带全局 flag 时，不再误注入 --setting-sources', () => {
    expect(
      buildTuringGrokArgv(
        ['--bare', 'image', 'generate', '--model', TURING_GROK_IMAGE_MODEL, 'test prompt'],
        { TURING_CONFIG_DIR: createTuringConfigDir() },
      ),
    ).toEqual([
      '--bare',
      'image',
      'generate',
      '--model',
      TURING_GROK_IMAGE_MODEL,
      'test prompt',
    ])
  })

  test('gemini 与 claude 默认忽略项目级 settings，避免默认 openai 污染 alias', () => {
    const baseEnv = { TURING_CONFIG_DIR: createTuringConfigDir() }
    const geminiArgv = buildTuringpArgv(['-p', 'hello'], baseEnv, {})
    expect(geminiArgv.slice(0, 6)).toEqual([
      '-p',
      'hello',
      '--model',
      TURINGP_MODEL,
      '--setting-sources',
      'user',
    ])
    expect(extractInlineSettings(geminiArgv)?.env.CLAUDE_CODE_USE_OPENAI_RESPONSES).toBe('')

    const claudeArgv = buildTuringClaudeArgv(['-p', 'hello'], baseEnv)
    expect(claudeArgv.slice(0, 6)).toEqual([
      '-p',
      'hello',
      '--model',
      TURING_CLAUDE_MODEL,
      '--setting-sources',
      'user',
    ])
    expect(extractInlineSettings(claudeArgv)).toEqual({
      model: TURING_CLAUDE_MODEL,
      env: {
        CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST: '1',
        TURING_DISABLE_GLOBAL_CONFIG: '1',
        TURING_PROVIDER_PRESET: 'claude',
        CLAUDE_CODE_USE_GEMINI: '',
        CLAUDE_CODE_USE_OPENAI_RESPONSES: '',
        CLAUDE_CODE_USE_BEDROCK: '',
        CLAUDE_CODE_USE_VERTEX: '',
        CLAUDE_CODE_USE_FOUNDRY: '',
        OPENAI_BASE_URL: '',
        OPENAI_API_KEY: '',
        OPENAI_MODEL: '',
        GEMINI_BASE_URL: '',
        GEMINI_API_KEY: '',
        GEMINI_MODEL: '',
        GOOGLE_GEMINI_BASE_URL: '',
        GOOGLE_GEMINI_API_KEY: '',
        ANTHROPIC_BASE_URL: 'https://sub-lb.tap365.org',
        ANTHROPIC_MODEL: TURING_CLAUDE_MODEL,
      },
    })
  })

  test('显式传入 --setting-sources 时保留调用者选择', () => {
    expect(
      buildTuringpArgv(
        ['-p', 'hello', '--setting-sources', 'user,project'],
        { TURING_CONFIG_DIR: createTuringConfigDir() },
        {},
      ).slice(0, 6),
    ).toEqual(['-p', 'hello', '--setting-sources', 'user,project', '--model', TURINGP_MODEL])

    expect(
      buildTuringClaudeArgv(
        ['-p', 'hello', '--setting-sources=user,project'],
        { TURING_CONFIG_DIR: createTuringConfigDir() },
      ).slice(0, 5),
    ).toEqual(['-p', 'hello', '--setting-sources=user,project', '--model', TURING_CLAUDE_MODEL])
  })

  test('显式传入 --settings 时保留调用者自定义 settings', () => {
    expect(
      buildTuringpArgv(
        ['-p', 'hello', '--settings', '{"model":"custom"}'],
        { TURING_CONFIG_DIR: createTuringConfigDir() },
        {},
      ),
    ).toEqual([
      '-p',
      'hello',
      '--settings',
      '{"model":"custom"}',
      '--model',
      TURINGP_MODEL,
      '--setting-sources',
      'user',
    ])

    expect(
      buildTuringClaudeArgv(
        ['-p', 'hello', '--settings={"model":"custom"}'],
        { TURING_CONFIG_DIR: createTuringConfigDir() },
      ),
    ).toEqual([
      '-p',
      'hello',
      '--settings={"model":"custom"}',
      '--model',
      TURING_CLAUDE_MODEL,
      '--setting-sources',
      'user',
    ])
  })

  test('gemini 环境会强制切到 gemini 并清掉其他 provider 标记', () => {
    const env = buildTuringpEnv(
      {
        TURING_CONFIG_DIR: createTuringConfigDir(),
        CLAUDE_CODE_USE_BEDROCK: '1',
        CLAUDE_CODE_USE_OPENAI_RESPONSES: '1',
        FOO: 'bar',
      },
      {},
    )

    expect(env.CLAUDE_CODE_USE_GEMINI).toBe('1')
    expect(env.TURING_PROVIDER_PRESET).toBe('gemini')
    expect(env.GEMINI_MODEL).toBe(TURINGP_MODEL)
    expect(env.GEMINI_BASE_URL).toBe(TURINGP_BASE_URL)
    expect(env.CLAUDE_CODE_USE_BEDROCK).toBeUndefined()
    expect(env.CLAUDE_CODE_USE_OPENAI_RESPONSES).toBeUndefined()
    expect(env.FOO).toBe('bar')
  })

  test('turingp 默认不再读取 ~/.claude/turingp.env', () => {
    const claudeConfigDir = mkdtempSync(join(tmpdir(), 'turingp-env-'))
    writeFileSync(
      join(claudeConfigDir, TURINGP_ENV_FILE),
      [
        'export GEMINI_BASE_URL="https://sub-lb.tap365.org/v1"',
        'export GEMINI_API_KEY="gemini-file-key"',
      ].join('\n'),
      'utf8',
    )

    const env = buildTuringpEnv({
      TURING_CONFIG_DIR: createTuringConfigDir(),
      CLAUDE_CONFIG_DIR: claudeConfigDir,
    })

    expect(env.GEMINI_BASE_URL).toBe(TURINGP_BASE_URL)
    expect(env.GEMINI_API_KEY).toBeUndefined()
  })

  test('turingp 只从环境变量读取 key，不再默认读取 ~/.claude/turingp.env', () => {
    const claudeConfigDir = mkdtempSync(join(tmpdir(), 'turingp-env-'))
    writeFileSync(
      join(claudeConfigDir, TURINGP_ENV_FILE),
      [
        'export GEMINI_BASE_URL="https://sub-lb.tap365.org/v1"',
        'export GEMINI_API_KEY="gemini-file-key"',
      ].join('\n'),
      'utf8',
    )

    const env = buildTuringpEnv({
      TURING_CONFIG_DIR: createTuringConfigDir({
        GEMINI_API_KEY: 'gemini-config-key',
      }),
      CLAUDE_CONFIG_DIR: claudeConfigDir,
      GEMINI_BASE_URL: 'https://example.com/v1',
      GEMINI_API_KEY: 'gemini-shell-key',
    })

    expect(env.GEMINI_BASE_URL).toBe('https://example.com/v1')
    expect(env.GEMINI_API_KEY).toBe('gemini-shell-key')
  })

  test('openai alias 文本链路固定走 progpt，图片链路固定走 studio 图片服务', () => {
    const env = buildTuringOpenAIEnv({
      CLAUDE_CODE_USE_GEMINI: '1',
      GEMINI_MODEL: 'gemini-3.1-flash-lite-preview',
      OPENAI_API_KEY: 'openai-env-key',
    })

    expect(env.CLAUDE_CODE_USE_OPENAI_RESPONSES).toBe('1')
    expect(env.CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST).toBe('1')
    expect(env.TURING_PROVIDER_PRESET).toBe('openai')
    expect(env.CLAUDE_CODE_USE_GEMINI).toBeUndefined()
    expect(env.GEMINI_MODEL).toBeUndefined()
    expect(env.OPENAI_BASE_URL).toBe('https://progpt.tap365.org/c2a-4a57f72b/v1')
    expect(env.OPENAI_API_KEY).toBe('openai-env-key')
    expect(env.OPENAI_MODEL).toBe(TURING_OPENAI_MODEL)
    expect(env.TURING_OPENAI_TRANSPORT).toBe('chat_completions')
    expect(env.TURING_IMAGE_BASE_URL).toBe('https://studio.tap365.org/v1')
  })

  test('turing 主入口默认补 sublb openai-compatible base url，但保留显式环境变量', () => {
    const env = buildTuringMainEnv({
      OPENAI_API_KEY: 'openai-env-key',
    })

    expect(env.OPENAI_API_KEY).toBe('openai-env-key')
    expect(env.OPENAI_BASE_URL).toBe('https://sub-lb.tap365.org/v1')
    expect(env.OPENAI_MODEL).toBe(TURING_OPENAI_MODEL)
    expect(env.CLAUDE_CODE_USE_OPENAI_RESPONSES).toBe('1')
    expect(env.TURING_OPENAI_TRANSPORT).toBe('responses')
    expect(env.TURING_PROVIDER_PRESET).toBe('openai')
    expect(env.TURING_DISABLE_GLOBAL_CONFIG).toBe('1')
  })

  test('turing 主入口显式指定其他 openai-compatible 上游时，保留调用者设置', () => {
    const env = buildTuringMainEnv({
      OPENAI_API_KEY: 'openai-env-key',
      OPENAI_BASE_URL: 'https://example.com/v1',
      CLAUDE_CODE_USE_OPENAI_RESPONSES: '1',
    })

    expect(env.OPENAI_API_KEY).toBe('openai-env-key')
    expect(env.OPENAI_BASE_URL).toBe('https://example.com/v1')
    expect(env.CLAUDE_CODE_USE_OPENAI_RESPONSES).toBe('1')
    expect(env.TURING_DISABLE_GLOBAL_CONFIG).toBe('1')
    expect(env.TURING_PROVIDER_PRESET).toBe('openai')
  })

  test('turing 主入口遇到 claude 原生环境时，不再强塞 sublb openai 默认值', () => {
    const env = buildTuringMainEnv({
      ANTHROPIC_AUTH_TOKEN: 'anthropic-env-key',
      ANTHROPIC_BASE_URL: 'https://api.anthropic.com',
    })

    expect(env.ANTHROPIC_AUTH_TOKEN).toBe('anthropic-env-key')
    expect(env.ANTHROPIC_BASE_URL).toBe('https://api.anthropic.com')
    expect(env.CLAUDE_CODE_USE_OPENAI_RESPONSES).toBeUndefined()
    expect(env.OPENAI_BASE_URL).toBeUndefined()
    expect(env.OPENAI_MODEL).toBeUndefined()
    expect(env.TURING_PROVIDER_PRESET).toBeUndefined()
    expect(env.TURING_DISABLE_GLOBAL_CONFIG).toBe('1')
  })

  test('turing 主入口遇到 bedrock 标记时，不再强塞 sublb openai 默认值', () => {
    const env = buildTuringMainEnv({
      CLAUDE_CODE_USE_BEDROCK: '1',
    })

    expect(env.CLAUDE_CODE_USE_BEDROCK).toBe('1')
    expect(env.CLAUDE_CODE_USE_OPENAI_RESPONSES).toBeUndefined()
    expect(env.OPENAI_BASE_URL).toBeUndefined()
    expect(env.OPENAI_MODEL).toBeUndefined()
    expect(env.TURING_PROVIDER_PRESET).toBeUndefined()
    expect(env.TURING_DISABLE_GLOBAL_CONFIG).toBe('1')
  })

  test('openai alias 文本链路会固定模型并追加 inline settings', () => {
    const baseEnv = {
      OPENAI_API_KEY: 'openai-env-key',
      OPENAI_BASE_URL: 'https://sub-lb.tap365.org/v1',
    }
    const argv = buildTuringOpenAIArgv(['-p', 'hello'], baseEnv)

    expect(argv.slice(0, 6)).toEqual([
      '-p',
      'hello',
      '--model',
      TURING_OPENAI_MODEL,
      '--setting-sources',
      'user',
    ])
    expect(extractInlineSettings(argv)).toEqual(buildTuringOpenAISettings(baseEnv))
  })

  test('openai alias 只从环境变量读取 key，文本默认 base url 固定到 progpt 文本链路', () => {
    const env = buildTuringOpenAIEnv({
      TURING_CONFIG_DIR: createTuringConfigDir({
        PROGPT_IMAGE_KEY: 'progpt-config-key',
      }),
      OPENAI_API_KEY: 'progpt-env-key',
    })

    expect(env.OPENAI_API_KEY).toBe('progpt-env-key')
    expect(env.OPENAI_BASE_URL).toBe('https://progpt.tap365.org/c2a-4a57f72b/v1')
    expect(env.TURING_OPENAI_TRANSPORT).toBe('chat_completions')
  })

  test('openai alias 在无显式 key 时不再注入默认 key', () => {
    const env = buildTuringOpenAIEnv({})

    expect(env.OPENAI_API_KEY).toBeUndefined()
    expect(env.TURING_IMAGE_API_KEY).toBeUndefined()
    expect(env.TURING_OPENAI_TRANSPORT).toBe('chat_completions')
  })

  test('openai image 子命令不再注入额外参数，完全透传调用者输入', () => {
    const argv = buildTuringOpenAIArgv(['image', 'generate', '--output', '/tmp/a.png', 'hello'])

    expect(argv).toEqual([
      'image',
      'generate',
      '--output',
      '/tmp/a.png',
      'hello',
    ])
  })

  test('openai image 子命令如果已显式传 --model，则保留调用者选择', () => {
    const argv = buildTuringOpenAIArgv(['image', 'edit', '--model', 'custom-image-model', '--image', '/tmp/a.png', 'hello'])

    expect(argv).toEqual([
      'image',
      'edit',
      '--model',
      'custom-image-model',
      '--image',
      '/tmp/a.png',
      'hello',
    ])
  })

  test('openai alias 会给图片链路注入独立图片环境变量', () => {
    const env = buildTuringOpenAIEnv({
      OPENAI_API_KEY: 'openai-env-key',
    })

    expect(env.TURING_IMAGE_BASE_URL).toBe('https://studio.tap365.org/v1')
    expect(env.TURING_IMAGE_API_KEY).toBe('openai-env-key')
    expect(env.TURING_IMAGE_MODEL).toBe('gpt-image-2')
  })

  test('openai alias 会优先把 GPT_IMG_AUTH_KEY 注入到图片链路', () => {
    const env = buildTuringOpenAIEnv({
      GPT_IMG_AUTH_KEY: 'studio-auth-key',
    })

    expect(env.OPENAI_API_KEY).toBeUndefined()
    expect(env.TURING_IMAGE_BASE_URL).toBe('https://studio.tap365.org/v1')
    expect(env.TURING_IMAGE_API_KEY).toBe('studio-auth-key')
    expect(env.TURING_IMAGE_MODEL).toBe('gpt-image-2')
  })

  test('openai inline settings 也会给图片链路注入独立图片环境变量', () => {
    const settings = buildTuringOpenAISettings({
      OPENAI_API_KEY: 'openai-env-key',
    })

    expect(settings?.env?.CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST).toBe('1')
    expect(settings?.env?.TURING_IMAGE_BASE_URL).toBe('https://studio.tap365.org/v1')
    expect(settings?.env?.TURING_IMAGE_API_KEY).toBe('openai-env-key')
    expect(settings?.env?.TURING_IMAGE_MODEL).toBe('gpt-image-2')
    expect(settings?.env?.TURING_OPENAI_TRANSPORT).toBe('chat_completions')
  })

  test('openai inline settings 也支持 GPT_IMG_AUTH_KEY', () => {
    const settings = buildTuringOpenAISettings({
      GPT_IMG_AUTH_KEY: 'studio-auth-key',
    })

    expect(settings?.env?.TURING_IMAGE_BASE_URL).toBe('https://studio.tap365.org/v1')
    expect(settings?.env?.TURING_IMAGE_API_KEY).toBe('studio-auth-key')
    expect(settings?.env?.TURING_IMAGE_MODEL).toBe('gpt-image-2')
  })

  test('google alias 会强制走 google.tap365.org chat.completions + 默认图片模型', () => {
    const env = buildTuringGoogleEnv({
      CLAUDE_CODE_USE_GEMINI: '1',
      GOOGLE_API_KEY: 'google-env-key',
      OPENAI_API_KEY: 'openai-fallback-key',
    })

    expect(env.CLAUDE_CODE_USE_OPENAI_RESPONSES).toBe('1')
    expect(env.CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST).toBe('1')
    expect(env.TURING_PROVIDER_PRESET).toBe('google')
    expect(env.CLAUDE_CODE_USE_GEMINI).toBeUndefined()
    expect(env.OPENAI_BASE_URL).toBe(TURING_GOOGLE_BASE_URL)
    expect(env.OPENAI_MODEL).toBe(TURING_GOOGLE_MODEL)
    expect(env.GOOGLE_BASE_URL).toBe(TURING_GOOGLE_BASE_URL)
    expect(env.OPENAI_API_KEY).toBe('google-env-key')
    expect(env.GOOGLE_API_KEY).toBe('google-env-key')
    expect(env.FLOW2API_API_KEY).toBe('google-env-key')
    expect(env.TURING_OPENAI_TRANSPORT).toBe('chat_completions')
  })

  test('google alias 不再继承通用 OPENAI_BASE_URL / OPENAI_MODEL，避免被默认 openai 环境带偏', () => {
    const env = buildTuringGoogleEnv({
      OPENAI_BASE_URL: 'https://sub-lb.tap365.org/v1',
      OPENAI_MODEL: 'gpt-5.4',
      FLOW2API_API_KEY: 'flow-key',
    })

    expect(env.OPENAI_BASE_URL).toBe(TURING_GOOGLE_BASE_URL)
    expect(env.OPENAI_MODEL).toBe(TURING_GOOGLE_MODEL)
    expect(env.OPENAI_API_KEY).toBe('flow-key')
  })

  test('google alias 文本链路会固定模型并追加 inline settings', () => {
    const baseEnv = {
      FLOW2API_API_KEY: 'flow2api-env-key',
    }
    const argv = buildTuringGoogleArgv(['-p', 'hello'], baseEnv)

    expect(argv.slice(0, 6)).toEqual([
      '-p',
      'hello',
      '--model',
      TURING_GOOGLE_MODEL,
      '--setting-sources',
      'user',
    ])
    expect(extractInlineSettings(argv)).toEqual(buildTuringGoogleSettings(baseEnv))
  })

  test('google inline settings 会注入 Google 渠道运行时环境', () => {
    const settings = buildTuringGoogleSettings({
      GOOGLE_API_KEY: 'google-env-key',
    })

    expect(settings?.model).toBe(TURING_GOOGLE_MODEL)
    expect(settings?.env?.CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST).toBe('1')
    expect(settings?.env?.TURING_PROVIDER_PRESET).toBe('google')
    expect(settings?.env?.GOOGLE_BASE_URL).toBe(TURING_GOOGLE_BASE_URL)
    expect(settings?.env?.OPENAI_BASE_URL).toBe(TURING_GOOGLE_BASE_URL)
    expect(settings?.env?.OPENAI_MODEL).toBe(TURING_GOOGLE_MODEL)
    expect(settings?.env?.OPENAI_API_KEY).toBe('google-env-key')
    expect(settings?.env?.GOOGLE_API_KEY).toBe('google-env-key')
    expect(settings?.env?.FLOW2API_API_KEY).toBe('google-env-key')
    expect(settings?.env?.TURING_OPENAI_TRANSPORT).toBe('chat_completions')
  })

  test('claude alias 会固定到 anthropic 原生 + claude-sonnet-4-6', () => {
    const env = buildTuringClaudeEnv({
      CLAUDE_CODE_USE_GEMINI: '1',
      ANTHROPIC_AUTH_TOKEN: 'anthropic-env-key',
    })

    expect(env.CLAUDE_CODE_USE_GEMINI).toBeUndefined()
    expect(env.CLAUDE_CODE_USE_OPENAI_RESPONSES).toBeUndefined()
    expect(env.CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST).toBe('1')
    expect(env.TURING_PROVIDER_PRESET).toBe('claude')
    expect(env.OPENAI_BASE_URL).toBeUndefined()
    expect(env.OPENAI_API_KEY).toBeUndefined()
    expect(env.ANTHROPIC_BASE_URL).toBe('https://sub-lb.tap365.org')
    expect(env.ANTHROPIC_API_KEY).toBe('anthropic-env-key')
    expect(env.ANTHROPIC_AUTH_TOKEN).toBe('anthropic-env-key')
    expect(env.ANTHROPIC_MODEL).toBe(TURING_CLAUDE_MODEL)
  })

  test('claude image 子命令不再强注入文本模型，避免 image models 被错塞 --model', () => {
    const argv = buildTuringClaudeArgv(['image', 'models'])

    expect(argv).toEqual(['image', 'models'])
  })

  test('grok alias 会强制走 openai-compatible + grok-4.3 默认模型', () => {
    const env = buildTuringGrokEnv(withoutGrokSecretFile({
      CLAUDE_CODE_USE_GEMINI: '1',
      GEMINI_MODEL: 'gemini-3.1-flash-lite-preview',
      GROK_API_KEY: 'grok-env-key',
    }))

    expect(env.CLAUDE_CODE_USE_OPENAI_RESPONSES).toBe('1')
    expect(env.CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST).toBe('1')
    expect(env.TURING_PROVIDER_PRESET).toBe('grok')
    expect(env.CLAUDE_CODE_USE_GEMINI).toBeUndefined()
    expect(env.GEMINI_MODEL).toBeUndefined()
    expect(env.OPENAI_BASE_URL).toBe(TURING_GROK_BASE_URL)
    expect(env.OPENAI_API_KEY).toBe('grok-env-key')
    expect(env.GROK_API_KEY).toBe('grok-env-key')
    expect(env.OPENAI_MODEL).toBe(TURING_GROK_MODEL)
    expect(env.TURING_OPENAI_TRANSPORT).toBe('chat_completions')
  })

  test('grok alias 只从环境变量读取 key，不再默认读取 ~/.turing/config.json', () => {
    const env = buildTuringGrokEnv(withoutGrokSecretFile({
      TURING_CONFIG_DIR: createTuringConfigDir({
        TURING_KEY: 'openai-config-key',
      }),
      GROK_API_KEY: 'grok-env-key',
    }))

    expect(env.OPENAI_API_KEY).toBe('grok-env-key')
    expect(env.GROK_API_KEY).toBe('grok-env-key')
    expect(env.OPENAI_BASE_URL).toBe(TURING_GROK_BASE_URL)
    expect(env.OPENAI_MODEL).toBe(TURING_GROK_MODEL)
    expect(env.TURING_OPENAI_TRANSPORT).toBe('chat_completions')
  })

  test('grok alias 文本链路会固定模型并追加 inline settings', () => {
    const baseEnv = withoutGrokSecretFile({
      TURING_CONFIG_DIR: createTuringConfigDir({
        GROK_API_KEY: 'grok-config-key',
      }),
      GROK_BASE_URL: 'http://127.0.0.1:18777/v1',
    })
    const argv = buildTuringGrokArgv(['-p', 'hello'], baseEnv)

    expect(argv.slice(0, 7)).toEqual([
      '--tools=',
      '-p',
      'hello',
      '--model',
      TURING_GROK_MODEL,
      '--setting-sources',
      'user',
    ])
    expect(extractInlineSettings(argv)).toEqual(buildTuringGrokSettings(baseEnv))
  })

  test('grok alias 默认禁用 Turing 内置工具，避免 grok chat/completions 上游 502', () => {
    expect(buildTuringGrokArgv(['hello'])).toContain('--tools=')
    expect(buildTuringGrokArgv(['--tools', 'Read', 'hello'])).not.toContain('--tools=')
  })

  test('grok inline settings 会同时注入 GROK_API_KEY，避免运行时只认 grok preset 键时回退到 TURING_KEY', () => {
    const settings = buildTuringGrokSettings(withoutGrokSecretFile({
      GROK_API_KEY: 'grok-env-key',
    }))

    expect(settings?.env?.CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST).toBe('1')
    expect(settings?.env?.GROK_API_KEY).toBe('grok-env-key')
    expect(settings?.env?.OPENAI_API_KEY).toBe('grok-env-key')
    expect(settings?.env?.TURING_OPENAI_TRANSPORT).toBe('chat_completions')
  })


  test('grok image 子命令不再注入额外参数，完全透传调用者输入', () => {
    const argv = buildTuringGrokArgv(['image', 'generate', '--output', '/tmp/a.png', 'hello'])

    expect(argv).toEqual(['image', 'generate', '--output', '/tmp/a.png', 'hello'])
  })

  test('grok image 子命令如果已显式传 --model，则保留调用者选择', () => {
    const argv = buildTuringGrokArgv(['image', 'generate', '--model', 'custom-image-model', 'hello'])

    expect(argv).toEqual(['image', 'generate', '--model', 'custom-image-model', 'hello'])
  })

  test('grok alias 会给图片链路注入独立图片环境变量', () => {
    const env = buildTuringGrokEnv(withoutGrokSecretFile({
      GROK_API_KEY: 'grok-env-key',
    }))

    expect(env.TURING_IMAGE_BASE_URL).toBe(TURING_GROK_BASE_URL)
    expect(env.TURING_IMAGE_API_KEY).toBe('grok-env-key')
    expect(env.TURING_IMAGE_MODEL).toBe(TURING_GROK_IMAGE_MODEL)
  })

  test('grok inline settings 也会给图片链路注入独立图片环境变量', () => {
    const settings = buildTuringGrokSettings(withoutGrokSecretFile({
      GROK_API_KEY: 'grok-env-key',
    }))

    expect(settings?.env?.CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST).toBe('1')
    expect(settings?.env?.TURING_IMAGE_BASE_URL).toBe(TURING_GROK_BASE_URL)
    expect(settings?.env?.TURING_IMAGE_API_KEY).toBe('grok-env-key')
    expect(settings?.env?.TURING_IMAGE_MODEL).toBe(TURING_GROK_IMAGE_MODEL)
  })

  test('支持解析 export 与引号写法', () => {
    const parsed = parseSimpleEnvFile(`
      # comment
      export GEMINI_BASE_URL="https://sub-lb.tap365.org/v1"
      GEMINI_API_KEY='gemini-test-key'
    `)

    expect(parsed).toEqual({
      GEMINI_BASE_URL: 'https://sub-lb.tap365.org/v1',
      GEMINI_API_KEY: 'gemini-test-key',
    })
  })
})
