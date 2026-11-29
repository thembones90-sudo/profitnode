"use strict";
/* Synthetic KP results-page fixtures for the RADAR tests (test-only, never loaded in production).
 * Layout follows what a copied KP results page looks like: title, city, snippet, price, two counters, age.
 * No real seller data. */
const ADS = [
  {id:"900000101",slug:"sapphire-rx-5700-xt-nitro",title:"Sapphire RX 5700 XT Nitro+ 8GB",city:"Beograd | Zvezdara",desc:"Odlicna karta, ispravna, bez problema...",price:"160 €",age:"pre 2 dana"},
  {id:"900000102",slug:"gigabyte-rx-5700-xt-gaming-oc",title:"Gigabyte RX 5700 XT Gaming OC 8GB",city:"Beograd | Voždovac",desc:"Hitno prodajem...",price:"13.000 din",age:"danas"},
  {id:"900000103",slug:"ryzen-5-5600-asus-b450",title:"Ryzen 5 5600 + ASUS B450 Prime",city:"Novi Sad",desc:"Procesor i maticna ploca komplet...",price:"12.000 din",age:"juče"},
  {id:"900000104",slug:"rtx-3070-8gb",title:"RTX 3070 8GB Gigabyte",city:"Niš",desc:"Ispravna, bez kvara...",price:"200 €",age:"pre 5 dana"},
  {id:"900000105",slug:"rx-580-8gb-neispravna",title:"RX 580 8GB",city:"Beograd",desc:"Ne radi, za delove",price:"10 €",age:"pre 5 dana"},
  {id:"900000106",slug:"intel-core-i5-8400",title:"Intel Core i5-8400 procesor",city:"Kragujevac",desc:"Radi odlicno",price:"4.500 din",age:"pre 1 dan"},
  {id:"900000107",slug:"kingston-fury-16gb",title:"Kingston Fury 16GB (2x8GB) DDR4 3200MHz",city:"Beograd",desc:"Kao nov",price:"2.500 din",age:"danas"},
  {id:"900000108",slug:"rx-6600-pulse",title:"RX 6600 8GB Sapphire Pulse",city:"Beograd",desc:"Pozovite",price:"Kontakt",age:"danas"},
  {id:"900000109",slug:"kutija-rx-5700-xt",title:"Kutija rx 5700 xt rx 5700 inno3D GTX 1070",city:"Kragujevac",desc:"Kutija od graficke karte, bez kartice...",price:"1.000 din",age:"juče"},
  {id:"900000110",slug:"otkup-grafickih",title:"Otkup - RX 580 8GB, RX 5700 XT, RX 5700, RX 6600",city:"Beograd",desc:"Kupujem grafičke kartice, plaćam odmah...",price:"",age:"pre 11 dana",sponsored:true},
  {id:"900000111",slug:"gaming-pc-ryzen-7-5700",title:"Gaming PC Ryzen 7 5700/RX 5700 XT/16GB DDR4/512 GB SSD",city:"Novi Sad",desc:"Kompletan gaming racunar, sve ispravno...",price:"725 €",age:"danas"},
  {id:"900000112",slug:"lenovo-laptop-rtx",title:"Lenovo laptop RTX 3060 16GB",city:"Beograd",desc:"Laptop u odlicnom stanju",price:"700 €",age:"danas"},
  {id:"900000113",slug:"rtx-3060-zotac",title:"RTX 3060 Zotac twin edge",city:"Subotica",desc:"Radi odlicno...",price:"120 €",age:"danas"},
  {id:"900000114",slug:"rtx-3060-12gb",title:"RTX 3060 12GB Zotac",city:"Subotica",desc:"Radi odlicno...",price:"190 €",age:"pre 3 dana"},
  {id:"900000115",slug:"gtx-1060-6gb",title:"GTX1060 6gb MSI gaming x",city:"Beograd",desc:"Ispravna",price:"3.000 din",age:"pre 3 dana"},
  {id:"900000116",slug:"core-i5-4570",title:"Intel Core i5-4570 procesor",city:"Beograd",desc:"Radi",price:"1.500 din",age:"pre 6 dana"},
  {id:"900000117",slug:"servis",title:"Servis racunara popravka",city:"Beograd",desc:"Popravka racunara",price:"2.000 din",age:"pre 6 dana"},
  {id:"900000118",slug:"rx-580-16gb",title:"RX 580 16GB kineska",city:"Beograd",desc:"Nova kineska karta",price:"50 €",age:"pre 9 dana"},
  {id:"900000119",slug:"razno",title:"Razno hardver paket",city:"Beograd",desc:"Paket",price:"5.000 din",age:"pre 9 dana"},
  {id:"900000120",slug:"graficka-gtx-1070",title:"Графичка карта GTX 1070 8GB",city:"Beograd",desc:"Ispravna",price:"70 €",age:"pre 9 dana"}
];
function textPage(){
  return ADS.map(a=>[(a.sponsored?"Sponzorisano\n":"")+a.title,a.city,a.desc].concat(a.price?[a.price]:[]).concat(["401","17",a.age]).join("\n")).join("\n")+"\n";
}
function htmlPage(){
  const card=a=>'<div class="AdItem_adOuterHolder__x"><a href="/kompjuteri-desktop/graficke-kartice/'+a.slug+'/oglas/'+a.id+'"><img src="x.jpg" alt="'+a.title+'"></a><section class="AdItem_adInfoHolder"><a class="Link_link" href="/kompjuteri-desktop/graficke-kartice/'+a.slug+'/oglas/'+a.id+'"><div>'+a.title+'</div></a><div class="AdItem_adCity">'+a.city+'</div><div class="AdItem_description">'+a.desc+'</div>'+(a.price?'<div class="AdItem_price"><span>'+a.price+'</span></div>':'')+'<div class="AdItem_stats"><span>401</span><span>17</span></div><div class="AdItem_age">'+a.age+'</div></section></div>';
  return '<html><body><h1>Rx 5700 xt - Rezultati pretrage</h1>'+ADS.map(card).join("")+'<footer>Sledeća strana</footer></body></html>';
}
module.exports={ADS,textPage,htmlPage};
