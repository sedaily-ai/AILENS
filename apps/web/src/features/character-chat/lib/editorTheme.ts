import type { CastMember } from './cast';

import { designs, editorLabel } from '@/entities/editor';
export { designs };

/** 이름표에 쓰는 이름. 메인 화면과 같은 '민철 · 분석가' 모양이다. 문장 안에서는 editorName을 쓴다. */
export function editorFullName(editor: CastMember) {
  return designs[editor.id] ? editorLabel(editor.id) : editor.nickname;
}

export function editorName(editor: CastMember) {
  return designs[editor.id]?.name ?? editor.nickname;
}
