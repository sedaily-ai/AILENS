import {archive} from '@/widgets/TimemachinePage/journey/archiveSource';
import {similarStories} from '@/widgets/TimemachinePage/journey/similarStory';

const headers={'Cache-Control':'private, no-store','Cross-Origin-Resource-Policy':'same-origin'};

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
