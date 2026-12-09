import handler from '../lib/blueprint.cjs';
// Web-standard entry point preserves the exact webhook bytes before JSON parsing.
export default { async fetch(request) {
 const chunks=[];let size=0;
 if(request.body){for await(const chunk of request.body){size+=chunk.length;if(size>32768)return Response.json({error:'Request is too large.'},{status:413});chunks.push(Buffer.from(chunk));}}
 const headers=new Headers();let status=200,content;
 const res={setHeader(k,v){headers.set(k,v)},set statusCode(v){status=v},get statusCode(){return status},end(value){content=value}};
 await handler({url:request.url,method:request.method,headers:Object.fromEntries(request.headers),body:Buffer.concat(chunks)},res);
 return new Response(content,{status,headers});
}};
