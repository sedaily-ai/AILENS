import { describe, expect, it } from 'vitest';
import { AGENTS, DEFAULT_AGENT, agentOf } from './agents';

describe('agents', () => {
  it('에디터 네 명이고 모르는 id는 기본 에디터로', () => {
    expect(AGENTS.map((a) => a.name)).toEqual(['준서', '민철', '하은', '소율']);
    expect(agentOf('nope').id).toBe(DEFAULT_AGENT);
    expect(agentOf(null).id).toBe(DEFAULT_AGENT);
    expect(agentOf('haeun').firstLayer).toBe('story');
  });
});
