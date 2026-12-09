// One temporary creator-review grant. Only its SHA-256 digest is stored in source.
// Revoke by removing this grant; it never creates or marks a payment as paid.
const {createHash,timingSafeEqual}=require('node:crypto');
const GRANT={digest:'a76a00c89dcfe579cba80ba1844c28fc2ce0eaeb8cb9d1e19a7364af72c92e38',expires:1797451284291};
function valid(value,environment,now=Date.now(),grant=GRANT){
 if(environment!=='production'||!Number.isFinite(grant.expires)||now>=grant.expires||typeof value!=='string'||!/^owner_[a-f0-9]{64}$/.test(value))return false;
 const digest=createHash('sha256').update(value).digest();
 const expected=Buffer.from(grant.digest,'hex');
 return expected.length===digest.length&&timingSafeEqual(digest,expected);
}
module.exports=valid;
