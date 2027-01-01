import { stripMarks } from '@ailens/domain';
import { useRef } from 'react';
import { Search, X } from 'lucide-react';
import { EditorPortrait } from '@/entities/editor';
import { portraitOf } from '../lib/editorScript';
import { designs, editorFullName } from '../lib/editorTheme';
import { threadRows, type Drafts } from '../lib/threads';
import type { Convo } from '../lib/localHistory';

const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
});

interface Props {
  convos: Record<string, Convo>;
  pending: Record<string, Convo>;
  drafts: Drafts;
  headlineOf: (id: string) => string | undefined;
  query: string;
  onQuery: (query: string) => void;
  onOpen: (id: string, editor: string) => void;
  onBrowse: () => void;
}

export function ConversationList({ convos, pending, drafts, headlineOf, query, onQuery, onOpen, onBrowse }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const rows = threadRows(convos, pending, drafts, headlineOf, query);
  const clear = () => {
    onQuery('');
    input.current?.focus();
  };
  return (
    <section className="cc-history" aria-label="내 대화">
      <div className="cc-heading">
        <h1>내 대화</h1>
        <small>이 기기에 저장돼요</small>
      </div>
      {rows.length > 0 || query ? (
        <>
          <div className="cc-find">
            <Search size={18} aria-hidden />
            <input ref={input} value={query} onChange={e => onQuery(e.target.value)}
              placeholder="에디터, 기사 제목, 대화 내용 검색" aria-label="내 대화 검색" />
            {query && <button aria-label="검색어 지우기" onClick={clear}><X size={17} /></button>}
          </div>
          <ul className="cc-threads">
            {rows.map(row => (
              <li key={row.key}>
                <button onClick={() => onOpen(row.storyId, row.editor)}>
                  <EditorPortrait className="cc-face" editorId={row.editor} size={48}
                    src={portraitOf(row.editor) ?? row.member.image} />
                  <span className="cc-thread-text">
                    <span className="cc-thread-meta">
                      <strong style={{ color: designs[row.editor]?.accent }}>{editorFullName(row.member)}</strong>
                      {row.status && <em>{row.status}</em>}
                      {row.at > 0 && <time>{dateFormat.format(row.at)}</time>}
                    </span>
                    <b>{stripMarks(row.headline)}</b>
                    <span>{stripMarks(row.preview)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {!rows.length && <p className="cc-empty" role="status">일치하는 대화가 없어요. <button onClick={clear}>검색 지우기</button></p>}
        </>
      ) : (
        <div className="cc-empty">
          <p>아직 나눈 대화가 없어요.</p>
          <button onClick={onBrowse}>에디터 둘러보기 →</button>
        </div>
      )}
      {rows.some(row => row.status === '작성 중') && <p className="cc-notice">작성 중인 질문은 이 탭을 닫으면 사라져요.</p>}
    </section>
  );
}
