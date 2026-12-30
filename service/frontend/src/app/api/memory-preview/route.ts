import sharp from 'sharp';

// Store only resized previews in this local process. Never use the public optimizer.
const thumbs = new Map<string,Uint8Array>();
const local = 'http://127.0.0.1:3246';
const headers = { 'Cache-Control': 'private, no-store', 'Cross-Origin-Resource-Policy': 'same-origin' };
export async function GET(request: Request) {
  if (process.env.NODE_ENV !== 'development' || request.headers.get('host') !== '127.0.0.1:3000' ||
      ['cross-site','same-site'].includes(request.headers.get('sec-fetch-site') ?? '')) {
    return new Response(null, {status:404});
  }
  const ref = new URL(request.url).searchParams.get('ref');
  if (!ref || !/^[a-f0-9]{64}$/.test(ref)) return new Response(null,{status:400});
  const small = new URL(request.url).searchParams.get('thumb')==='1';
  const thumbHeaders={...headers,'Content-Type':'image/webp'};
  const cached=small && thumbs.get(ref);
  if (cached) return new Response(new Uint8Array(cached),{headers:thumbHeaders});
  try {
    const response = await fetch(local + '/image/'+ref, {
      cache:'no-store', redirect:'error', signal:AbortSignal.timeout(15000)
    });
    if (!response.ok) return new Response(null,{status:response.status});
    if (small) {
      const resized=await sharp(await response.arrayBuffer()).rotate()
        .resize(480,600,{fit:'inside',withoutEnlargement:true}).webp({quality:78}).toBuffer();
      if (thumbs.size>=128) thumbs.delete(thumbs.keys().next().value!);
      thumbs.set(ref,resized);
      return new Response(new Uint8Array(resized),{headers:thumbHeaders});
    }
    return new Response(response.body,{headers:{...headers,'Content-Type':response.headers.get('content-type') || 'application/octet-stream'}});
  } catch {
    return new Response(null,{status:503});
  }
}
