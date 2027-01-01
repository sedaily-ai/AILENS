import Link from 'next/link';
import { digestLead, pendingReport } from './digest';
import { useState } from 'react';
import { Mail, MessageCircle } from 'lucide-react';
import type { Summary } from './reports';

const schedules = ['매주 월요일 아침', '매일 아침', '매월 1일', '주요 변화가 생길 때'];
const channels = ['이메일', '피클'];
const key = 'lens.delivery.preview.v1';

function initial() {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (channels.includes(saved?.channel) && schedules.includes(saved?.schedule)) {
      return { channel: String(saved.channel), schedule: String(saved.schedule) };
    }
  } catch { /* 저장소가 없어도 예시를 볼 수 있다. */ }
  return { channel: channels[0], schedule: schedules[0] };
}

export function DeliveryPreview({ reports, sample, draft = false }: { reports: Summary[]; sample: Summary; draft?: boolean }) {
  const [prefs, setPrefs] = useState(initial);
  const [message, setMessage] = useState('');
  const list = reports.length ? reports : [sample];
  const shown = list.filter(r=>!pendingReport(r));
  const pending = list.filter(pendingReport);
  const lead = digestLead(shown.map(report=>({report})));
  const email = prefs.channel === channels[0];
  function save(clear: boolean) {
    try {
      if (clear) {
        localStorage.removeItem(key);
        setPrefs(initial());
      } else localStorage.setItem(key, JSON.stringify(prefs));
      setMessage(clear ? '선호 설정을 지웠습니다.' : '이 기기에 선호 설정을 저장했어요. 실제 발송은 시작되지 않습니다.');
    } catch { setMessage('기기 저장소를 이용할 수 없습니다.'); }
  }
  return <div className="ml-split">
    <div>
      <span className="ml-kicker">수신 예시</span>
      <h2>어떻게 받아보고 싶으세요?</h2>
      <p>관심 리포트 발송은 준비 중입니다. 채널과 주기를 바꿔 예시를 확인해 보세요.</p>
      <div className="ml-channels">{channels.map((channel,i) => <button key={channel} aria-pressed={channel===prefs.channel}
        onClick={() => {setMessage(''); setPrefs({...prefs,channel});}}>
        {i ? <MessageCircle size={21}/> : <Mail size={21}/>}{channel}
      </button>)}</div>
      <label>받고 싶은 시점<select value={prefs.schedule} onChange={e => {setMessage('');setPrefs({...prefs,schedule:e.target.value});}}>
        {schedules.map(s => <option key={s}>{s}</option>)}
      </select></label>
      <div className="ml-actions">
        <button className="ml-primary" onClick={() => save(false)}>이 기기에 선호 설정 저장</button>
        <button onClick={() => save(true)}>설정 삭제</button>
      </div>
      <p role="status">{message}</p>
      <div className="ml-account">
        <h3>회원용 마감 알림</h3>
        <p>공공서비스와 청약 접수 마감 전날에 보내는 이메일은 별도로 신청할 수 있어요.</p>
        <button data-do="mailSettings">마감 이메일 설정 →</button>
        <Link className="ml-signup" prefetch={false} href="/mylens/login?mode=signup">회원가입</Link>
      </div>
    </div>
    <article className={'ml-letter'+(email?'':' ml-chat')} aria-live="polite">
      <div className="ml-sender"><b>서울경제 MY LENS</b><small>{prefs.channel} 예시</small></div>
      <p>{prefs.schedule} · {reports.length ? '내 관심 리포트' : '샘플 리포트'}</p>
      {email && <h3>내 생활에 영향을 주는 숫자들</h3>}
      {lead && <p>{lead}</p>}
      {shown.map((r,index) =>
        <div key={index} className="ml-message">
          <b>{r.title}</b><p>{r.label}</p><strong>{r.value}</strong>
          {email && <>
            <p>{r.note}</p>
            {r.rows.map(([name,value],i)=><small key={i}>{name} · {value}</small>)}
          </>}<small>{r.source}</small>
        </div>)}
      {!!pending.length && <p>확인이 필요한 항목 · {pending.map(r=>r.label).join(' · ')}</p>}
      {draft ? <p>주제를 저장하면 내 리포트에서 다시 볼 수 있어요.</p> : <a data-do="nav"  data-id={reports.length?'reports':'discover'} href={reports.length?'/mylens#reports':'/mylens#discover'}>
        {reports.length?'내 리포트 열기':'관심사 고르기'} →</a>}
    </article>
  </div>;
}
