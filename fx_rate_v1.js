"use strict";
(function(root){
  const rate=Object.freeze({EUR_RSD:117.5});
  globalThis.PN_FX=rate;
  root.PN_FX=rate;
  if(typeof module!=="undefined"&&module.exports)module.exports=rate;
})(typeof window!=="undefined"?window:globalThis);
