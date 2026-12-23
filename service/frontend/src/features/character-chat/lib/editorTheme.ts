import type { CastMember } from './cast';

import { designs } from '@/entities/editor';
export { designs };

export function editorName(editor: CastMember) {
  return designs[editor.id]?.name ?? editor.nickname;
}
