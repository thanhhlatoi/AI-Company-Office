import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBackedByBe } from './beRoutes.ts'

test('endpoint BE Ä‘Ã£ cÃ³ thÃ¬ gá»i BE tháº­t', () => {
  assert.ok(isBackedByBe('GET', '/agents'))
  assert.ok(isBackedByBe('POST', '/agents'))
  assert.ok(isBackedByBe('PUT', '/agents/abc-123'))
  assert.ok(isBackedByBe('GET', '/agents/abc-123/tasks'))
  assert.ok(isBackedByBe('GET', '/approvals?status=ALL'))
  assert.ok(isBackedByBe('POST', '/goals/g1/approve-plan'))
  assert.ok(isBackedByBe('PUT', '/tasks/t1/priority'))
  assert.ok(isBackedByBe('GET', '/hermes/status'))
  assert.ok(isBackedByBe('GET', '/agents/a1/hermes/bot'))
  assert.ok(isBackedByBe('PUT', '/agents/a1/hermes/bot'))
  assert.ok(isBackedByBe('PUT', '/agents/a1/hermes/skills/obsidian'))
  assert.ok(isBackedByBe('POST', '/agents/a1/hermes/sync'))
  assert.ok(isBackedByBe('GET', '/events?afterId=5&limit=500'))
  assert.ok(isBackedByBe('POST', '/system/pause'))
})

test('kanban, dá»± Ã¡n, chi phÃ­ Ä‘Ã£ ná»‘i BE', () => {
  assert.ok(isBackedByBe('GET', '/tasks/t1'))
  assert.ok(isBackedByBe('GET', '/tasks/t1/history'))
  assert.ok(isBackedByBe('POST', '/tasks/t1/move'))
  assert.ok(isBackedByBe('POST', '/tasks/t1/assign'))
  assert.ok(isBackedByBe('GET', '/kanban/columns/FAILED_CANCELLED?limit=50'))
  assert.ok(isBackedByBe('GET', '/projects?status=ACTIVE'))
  assert.ok(isBackedByBe('POST', '/projects/p1/reopen'))
  assert.ok(isBackedByBe('POST', '/goals/g1/project'))
  assert.ok(isBackedByBe('GET', '/usage?from=a&to=b&groupBy=agent'))
  assert.ok(isBackedByBe('PUT', '/budgets/b1'))
  assert.ok(isBackedByBe('GET', '/departments/d1/stats'))
  assert.ok(!isBackedByBe('DELETE', '/budgets/b1'))
  assert.ok(isBackedByBe('GET', '/notifications?unread=true'))
  assert.ok(isBackedByBe('GET', '/stats/overview?from=a&to=b'))
  assert.ok(isBackedByBe('GET', '/notifications/unread-count'))
  assert.ok(isBackedByBe('POST', '/notifications/n1/read'))
  assert.ok(isBackedByBe('POST', '/notifications/read-all'))
  assert.ok(isBackedByBe('PUT', '/notification-settings'))
  assert.ok(isBackedByBe('POST', '/notification-channels/telegram/link'))
  assert.ok(isBackedByBe('GET', '/conversations?q=a'))
  assert.ok(isBackedByBe('GET', '/conversations/c1/messages?limit=40'))
  assert.ok(isBackedByBe('DELETE', '/conversations/c1'))
})

test('endpoint BE chÆ°a cÃ³ thÃ¬ váº«n Ä‘i mock', () => {
  assert.ok(!isBackedByBe('GET', '/embedding-models'))
  assert.ok(!isBackedByBe('GET', '/collections'))
  assert.ok(isBackedByBe('GET', '/settings/ai'))
  assert.ok(isBackedByBe('PUT', '/settings/ai'))
  assert.ok(isBackedByBe('GET', '/settings/ai/models?source=ollama'))
  assert.ok(isBackedByBe('POST', '/settings/ai/test'))
  assert.ok(!isBackedByBe('GET', '/settings/ai/hermes'))
  assert.ok(!isBackedByBe('POST', '/hermes/status'))
})

test('phòng ban: giao mục tiêu và đổi trưởng phòng đi BE thật', () => {
  assert.ok(isBackedByBe('POST', '/departments/d1/goals'))
  assert.ok(isBackedByBe('POST', '/departments/d1/head'))
  assert.ok(!isBackedByBe('GET', '/departments/d1/goals'))
})

test('mẫu agent đi BE thật', () => {
  for (const [m, p] of [['GET', '/templates'], ['GET', '/templates/t1'], ['GET', '/templates/t1/agents'], ['POST', '/templates'],
    ['POST', '/templates/import'], ['POST', '/templates/t1/clone'], ['POST', '/templates/t1/instantiate'], ['DELETE', '/templates/t1'],
    ['POST', '/agents/a1/save-as-template'], ['POST', '/agents/a1/template-sync']] as const) assert.ok(isBackedByBe(m, p), `${m} ${p}`)
})

test('Agent Studio đi BE thật', () => {
  for (const [m, p] of [['GET', '/agents/a1/studio'], ['PUT', '/agents/a1/studio'], ['GET', '/agents/a1/prompt-versions'],
    ['POST', '/agents/a1/prompt-versions'], ['POST', '/agents/a1/prompt-versions/v1/restore'], ['POST', '/prompt/lint']] as const) assert.ok(isBackedByBe(m, p), `${m} ${p}`)
})

test('model và định tuyến đi BE thật', () => {
  for (const [m, p] of [['GET', '/models'], ['POST', '/models'], ['PUT', '/models/cloud.mid'], ['POST', '/models/cloud.mid/check'],
    ['POST', '/models/local.small/test'], ['GET', '/agents/a1/model-policy'], ['PUT', '/agents/a1/model-policy'], ['GET', '/model-policies'],
    ['GET', '/routing-rules'], ['PUT', '/routing-rules'], ['POST', '/routing/simulate'], ['POST', '/comparisons/estimate'],
    ['POST', '/comparisons/run'], ['POST', '/comparisons'], ['GET', '/comparisons']] as const) assert.ok(isBackedByBe(m, p), `${m} ${p}`)
  assert.ok(!isBackedByBe('DELETE', '/models/cloud.mid'))
})
