// Meta Pixel for the sales page only. Never load this on the guide or access pages: their addresses carry private access tokens.
(()=>{
const ID='1563638235592958',PRODUCT={content_ids:['blueprint-prompts-1'],content_name:'AI Dropshipping Automation',content_type:'product',value:1999,currency:'INR'};
if(!/^(www\.)?chiragsharma\.co$/.test(location.hostname))return;
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('set','autoConfig',false,ID);
fbq('init',ID);
fbq('track','PageView');
fbq('track','ViewContent',PRODUCT);
window.blueprintTrack=(name,data={},eventID)=>{try{fbq('track',name,{...PRODUCT,...data},eventID?{eventID}:{})}catch{}};
})();
