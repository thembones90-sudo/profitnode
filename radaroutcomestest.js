"use strict";
// RADAR outcomes: purchases followed into the Parts Vault, builds and sales. FICTIONAL data only (public repo).
const assert=require("assert"),O=require("./radar_outcomes_v1.js");
let n=0;const t=(name,ok)=>{assert.ok(ok,name);n++;console.log("PASS - "+name)};
const conv=(a,from,to)=>from===to?a:from==="EUR"&&to==="RSD"?a*117.2:a/117.2;
const picks={
  "100001":{s:"BOUGHT",at:"2040-03-01T10:00:00Z",hw:"NVIDIA RTX 3060 12GB",title:"RTX 3060 12GB Gigabyte",paidRsd:23000,marketRsd:28000,postageRsd:600,grade:"A"},
  "100002":{s:"BOUGHT",at:"2040-03-02T10:00:00Z",hw:"AMD Ryzen 5 5600",title:"Ryzen 5 5600 box",paidRsd:9000,marketRsd:11500,grade:"S"},
  "100003":{s:"BOUGHT",at:"2040-03-03T10:00:00Z",hw:"Samsung 970 EVO Plus 1TB",title:"970 EVO Plus",paidRsd:5000,marketRsd:6000,grade:"A"},
  "100004":{s:"BOUGHT",at:"2040-03-04T10:00:00Z",hw:"Corsair RM750x",title:"RM750x",paidRsd:7000,marketRsd:8000,grade:"A"},
  "100005":{s:"BOUGHT",at:"2040-03-05T10:00:00Z",hw:"Kingston Fury 16GB DDR4 3200",title:"Fury 16GB",paidRsd:3000,marketRsd:3500},
  "100006":{s:"MESSAGED",at:"2040-03-05T10:00:00Z",hw:"GTX 1070"},
  "100007":{s:"BOUGHT",removed:true,at:"2040-03-05T10:00:00Z",hw:"GTX 1080",paidRsd:10000}
};
const ledger={
  inventory:[
    {id:"i-gpu",category:"GPU",manufacturer:"Gigabyte",model:"RTX 3060 Gaming OC 12GB",purchaseDate:"2040-03-02",purchasePrice:23000,currency:"RSD",status:"IN_BUILD",assignedRigId:"rig-1"},
    {id:"i-cpu",category:"CPU",manufacturer:"AMD",model:"Ryzen 5 5600",purchaseDate:"2040-03-02",purchasePrice:76.8,currency:"EUR",status:"SOLD",assignedRigId:"rig-2"},
    {id:"i-ssd",category:"SSD",manufacturer:"Samsung",model:"970 EVO Plus 1TB",purchaseDate:"2040-03-04",purchasePrice:5000,currency:"RSD",status:"SOLD"},
    {id:"i-psu",category:"PSU",manufacturer:"Corsair",model:"RM750x 2021",purchaseDate:"2040-03-05",purchasePrice:7000,currency:"RSD",status:"AVAILABLE"},
    {id:"i-psu-old",category:"PSU",manufacturer:"Corsair",model:"RM750x",purchaseDate:"2039-01-01",purchasePrice:7000,currency:"RSD",status:"AVAILABLE"},
    {id:"i-ram-a",category:"RAM",manufacturer:"Kingston",model:"Fury 16GB DDR4 3200",purchaseDate:"2040-03-06",purchasePrice:3400,currency:"RSD",status:"AVAILABLE"},
    {id:"i-ram-b",category:"RAM",manufacturer:"Kingston",model:"Fury 16GB DDR4 3200",purchaseDate:"2040-03-07",purchasePrice:3600,currency:"RSD",status:"AVAILABLE"}
  ],
  rigs:[{id:"rig-1",family:"WRAITH",variantName:"II",status:"ASSEMBLED"},{id:"rig-2",family:"GHOUL",variantName:"MAIN",status:"SOLD"}],
  sales:[
    {id:"s1",rigId:"rig-2",itemName:"GHOUL / MAIN",buyerPrice:60000,originalInvestment:50000,additionalCosts:0,currency:"RSD",saleDate:"2040-04-01",rigSnapshot:{slots:{CPU:{kind:"INVENTORY",inventoryItemId:"i-cpu"}}}},
    {id:"s2",inventoryItemId:"i-ssd",itemName:"970 EVO",buyerPrice:60,originalInvestment:42.66,additionalCosts:0,currency:"EUR",saleDate:"2040-03-20"}
  ],
  projects:[]
};
const before=JSON.stringify([picks,ledger]);
const L=O.link(picks,ledger,conv);
t("only active Bought purchases are followed",Object.keys(L).sort().join()==="100001,100002,100003,100004,100005");
t("a purchase in an unsold rig shows that rig",L["100001"].stage==="IN_BUILD"&&L["100001"].where==="WRAITH II"&&L["100001"].itemId==="i-gpu");
t("saved at purchase counts postage",L["100001"].savedRsd===28000-23000-600);
t("a purchase in a sold rig shows the rig and the whole rig's profit, with EUR prices converted",L["100002"].stage==="SOLD"&&L["100002"].inRig&&L["100002"].where==="GHOUL"&&L["100002"].profitRsd===10000);
t("a part sold on its own shows its own sale profit",L["100003"].stage==="SOLD"&&!L["100003"].inRig&&Math.abs(L["100003"].profitRsd-Math.round((60-42.66)*117.2))<=1);
t("the newer Vault item is chosen over an old one with the same name and price",L["100004"].itemId==="i-psu"&&L["100004"].stage==="IN_VAULT");
t("with no price match and two possible items, nothing is guessed",L["100005"].stage==="NOT_FOUND");
t("the ledger and RADAR picks are never changed",JSON.stringify([picks,ledger])===before);
const twin={a:{s:"BOUGHT",at:"2040-03-01T10:00:00Z",hw:"RTX 3060 12GB",paidRsd:23000},b:{s:"BOUGHT",at:"2040-03-01T11:00:00Z",hw:"RTX 3060 12GB",paidRsd:23000}};
const T=O.link(twin,ledger,conv);
t("one Vault item is linked to one purchase only",[T.a.stage,T.b.stage].filter(s=>s!=="NOT_FOUND").length===1);
t("a different model is not linked",O.link({x:{s:"BOUGHT",at:"2040-03-01T10:00:00Z",hw:"RX 6600 8GB",paidRsd:23000}},ledger,conv).x.stage==="NOT_FOUND");
t("a Vault item bought long after the purchase is not linked",O.link({x:{s:"BOUGHT",at:"2039-06-01T10:00:00Z",hw:"RTX 3060 12GB",paidRsd:23000}},ledger,conv).x.stage==="NOT_FOUND");
const R=O.record(picks,L);
t("track record by grade at purchase",R.find(g=>g.grade==="A").bought===3&&R.find(g=>g.grade==="S").sold===1&&R.find(g=>g.grade==="S").avgProfitRsd===10000);
t("purchases without a saved grade are left out of the grade record",R.reduce((s,g)=>s+g.bought,0)===4);
const tot=O.totals(L);
t("totals",tot.bought===5&&tot.found===4&&tot.inBuild===1&&tot.sold===2&&tot.savedRsd===4400+2500+1000+1000+500);
t("rig names read like the app (family plus variant, MAIN left out)",O.rigName({family:"JUSUF",variantName:"MAIN"})==="JUSUF"&&O.rigName({family:"WRAITH",variantName:"II"})==="WRAITH II");
console.log("RADAR OUTCOMES: "+n+" checks passed");
