import { afterEach, expect, it, vi } from 'vitest';
import { fetchLensCards, loadArticle } from '@/shared/lib/api/cmsPostsApi';
import { loadRelay } from './loadRelay';

vi.mock('@/shared/lib/api/cmsPostsApi', () => ({fetchLensCards:vi.fn(), loadArticle:vi.fn()}));
afterEach(() => vi.resetAllMocks());

it('공개 목록에 없는 글은 불러오지 않는다', async () => {
  vi.mocked(fetchLensCards).mockResolvedValue([]);
  expect(await loadRelay('unknown', [])).toBeNull();
  expect(loadArticle).not.toHaveBeenCalled();
});

it('연속 읽기도 레터 도표와 웹툰 정보를 유지하고 다른 포맷은 제외한다', async () => {
  const card = {id:'story', category:'산업', headline:'패키징', date:'2026-12-23', context:'', cover_image_url:null};
  const letter = {label:'레터',question:'',bullets:[],paragraphs:['본문'],panels:[],visuals:[]};
  const images = [{url:'https://example.org/1.webp',caption:'펭귄　질문',text_caption:true,penguin:{title:'실험실'}}];
  vi.mocked(fetchLensCards).mockResolvedValue([card]);
  vi.mocked(loadArticle).mockResolvedValue({...card,is_cms:true,editor_id:'',source_url:null,
    lenses:[letter,{label:'팟캐스트',question:'',bullets:[],transcript:'대본'},{label:'웹툰',question:'',bullets:[],images}]});
  const result = await loadRelay(card.id, []);
  expect(result?.lens.lenses).toHaveLength(2);
  expect(result?.lens.lenses[0]).toMatchObject(letter);
  expect(result?.lens.lenses[1]).toMatchObject({format:'webtoon',images});
  expect(result?.next).toEqual([]);
});
