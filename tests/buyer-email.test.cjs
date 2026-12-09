const {test}=require('node:test');
const assert=require('node:assert/strict');
const email=require('../lib/buyer-email.cjs');
test('customer email uses branded domain even if site URL is a deployment hostname',()=>{
 const m=email('signed-access-token',{VERCEL_ENV:'production',SITE_URL:'https://codex-example.vercel.app'});
 assert.match(m.html,/href="https:\/\/chiragsharma.co\/aiblueprint\/joined\/#signed-access-token"/);
 assert.match(m.html,/Open your toolkit/);
 assert.doesNotMatch(m.html+m.text,/vercel\.app|codex-example/);
 assert.match(m.text,/https:\/\/chiragsharma.co\/aiblueprint\/joined\//);
});
test('test email is clearly labelled and preserves test environment access',()=>{
 const m=email('signed-access-token',{VERCEL_ENV:'preview',SITE_URL:'https://preview.example'});
 assert.match(m.subject,/^\[TEST\]/);
 assert.match(m.html,/https:\/\/preview.example\/aiblueprint\/joined\/#signed-access-token/);
 assert.match(m.text,/no real payment/);
});
