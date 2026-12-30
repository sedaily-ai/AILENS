import {SITE_URL} from '@/shared/constants/site';
import {buildArchive} from '@/widgets/TimemachinePage/journey/archive';
import {similarStories} from '@/widgets/TimemachinePage/journey/similarStory';
import {withPreview} from '@/widgets/TimemachinePage/journey/preview';
import {directory,withPublished,withEditions} from '@/widgets/TimemachinePage/journey/published';

const headers={'Cache-Control':'private, no-store','Cross-Origin-Resource-Policy':'same-origin'};
const cache = new Map<boolean,{until:number, value:Promise<ReturnType<typeof buildArchive>>}>();

async function read(url:string) {
  const res=await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  if (!res.ok) throw new Error('Catalog unavailable');
  const rows=await res.json();
  if (!Array.isArray(rows)) throw new Error('Invalid catalog');
  return rows;
}

function archive(preview:boolean) {
  const hit=cache.get(preview);
  if (hit && hit.until>Date.now()) return hit.value;
  const value=Promise.all([
    read(SITE_URL+directory+'catalog.json').catch(()=>[]),
    preview ? read('http://127.0.0.1:3246/list') : read(SITE_URL+directory+'editions/index.json'),
  ]).then(([live,drafts])=>buildArchive((preview ? withPreview : withEditions)(withPublished(live),drafts)));
  cache.set(preview,{value,until:Date.now()+30000});
  value.catch(()=>{if(cache.get(preview)?.value===value) cache.delete(preview);});
  return value;
}

export async function GET(request:Request) {
  const params=new URL(request.url).searchParams;
  const preview=params.get('preview')==='1';
  if (preview && (process.env.NODE_ENV!=='development' ||
      request.headers.get('host')!=='127.0.0.1:3000' ||
      ['cross-site','same-site'].includes(request.headers.get('sec-fetch-site')??''))) {
    return new Response(null,{status:404,headers});
  }
  try {
    const search=await archive(preview);
    const card=params.get('card');
    if (card!==null) {
      const found=search.related(card);
      return found ? Response.json({...found,...similarStories(found.card,found.topic)},{headers}) : Response.json({error:'not_found'},{status:404,headers});
    }
    return Response.json(search(params),{headers});
  } catch(error) {
    return Response.json({error:error instanceof RangeError?'invalid_query':'unavailable'},
      {status:error instanceof RangeError?400:503,headers});
  }
}
