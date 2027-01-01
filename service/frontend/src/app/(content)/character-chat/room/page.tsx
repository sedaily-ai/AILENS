import EditorTalk from '../EditorTalk';

export const metadata = {
  title: '에디터 톡 대화방',
  robots: { index: false, follow: false },
  alternates: { canonical: '/character-chat/room' },
};

export default function RoomPage() {
  return <EditorTalk privateRoom />;
}
