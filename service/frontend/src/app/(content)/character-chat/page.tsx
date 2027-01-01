import { serviceMeta } from '@/shared/lib/seo/meta/servicePage';
import EditorTalk, { page } from './EditorTalk';

export const metadata = serviceMeta(page);

export default function CharacterChatPage() {
  return <EditorTalk />;
}
