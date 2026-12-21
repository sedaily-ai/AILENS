import { redirect } from 'next/navigation';

// 내 보관함은 마이페이지(/timemachine/my)가 되었다. 옛 주소(/timemachine/drawer)는 그쪽으로 보낸다.
export default function Page() {
  redirect('/timemachine/my');
}
