const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const valid=require('../lib/owner-access.cjs');
const token='owner_'+'a'.repeat(64),grant={digest:createHash('sha256').update(token).digest('hex'),expires:2000};
test('temporary owner access requires the exact secret and production environment',()=>{assert.equal(valid(token,'production',1000,grant),true);assert.equal(valid(token,'preview',1000,grant),false);assert.equal(valid('owner_'+'b'.repeat(64),'production',1000,grant),false);assert.equal(valid(undefined,'production',1000,grant),false);});
test('owner access expires and rejects malformed tokens',()=>{assert.equal(valid(token,'production',2000,grant),false);assert.equal(valid(grant.digest,'production',1000,grant),false);assert.equal(valid(token+'x','production',1000,grant),false);});
