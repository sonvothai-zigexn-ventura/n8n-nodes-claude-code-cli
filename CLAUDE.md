# n8n-nodes-claude-code-cli — Agent Instructions

## Project overview

This is an n8n community node package that integrates the **Claude Code CLI** into n8n workflows.
It lets you execute AI-assisted coding tasks (prompt, continue session, resume session, execute with context)
against a local process, SSH remote, Docker container, or Kubernetes pod.

## Architecture

```
nodes/ClaudeCode/
  ClaudeCode.node.ts      ← n8n node entry point (operations, parameters, execution)
  utils/
    commandBuilder.ts     ← builds the `claude` CLI command-line arguments
    optionsBuilder.ts     ← maps n8n parameters → ClaudeCodeExecutionOptions
    outputParser.ts       ← parses JSON / stream-JSON output from the CLI
    sshKeyUtils.ts        ← SSH key file handling helpers
  transport/
    LocalExecutor.ts      ← runs claude as a child process on the n8n host
    SshExecutor.ts        ← runs claude over SSH
    DockerExecutor.ts     ← runs claude inside a Docker container
    K8sEphemeralExecutor.ts   ← Kubernetes one-shot pod executor
    K8sPersistentExecutor.ts  ← Kubernetes persistent-session executor
    ExecutorFactory.ts    ← selects the right executor from credentials
  interfaces/             ← shared TypeScript interfaces
credentials/              ← n8n credential definitions (Local, SSH, Docker, K8s)
tests/
  utils/                  ← unit tests for every utils/ module
  integration/            ← integration tests (requires Docker)
  fixtures/               ← shared mock data and n8n context helpers
```

## Commands

```bash
npm run build          # typecheck + bundle + copy icons
npm run typecheck      # tsc --noEmit only (fast type-check)
npm run lint           # biome check (lint + format)
npm run format         # biome format --write (auto-fix formatting)
npm run test           # vitest run tests/utils  (unit tests only, fast)
npm run test:all       # vitest run (all tests including integration)
npm run test:coverage  # vitest run --coverage
```

## Development guidelines

- **No `any` casts** without a comment explaining why.
- All new utility functions must have a matching test in `tests/utils/`.
- Integration tests in `tests/integration/` require a running Docker daemon and should be skipped in CI when Docker is unavailable.
- Use `biome` for formatting — tabs, double-quoted strings (see `biome.json`).
- Keep transports thin: all business logic (command construction, output parsing) lives in `utils/`.

## Agent-specific notes

When asked to modify this project:
1. Run `npm run typecheck` before claiming a change is correct.
2. Run `npm run test` to verify unit tests pass.
3. For transport changes, check `tests/integration/` to understand what integration scenarios exist.
4. The `outputParser.ts` is security-sensitive — any changes there need a test that proves malformed input doesn't crash or leak.
5. The `commandBuilder.ts` `escapeShellArg` function is the primary injection-prevention boundary. Do not weaken it.

## Pre-commit hook

Install once after cloning:

```bash
npm run prepare   # copies scripts/hooks/pre-commit → .git/hooks/pre-commit
```

The hook runs `npm run typecheck` and `npm run test` before every commit.
