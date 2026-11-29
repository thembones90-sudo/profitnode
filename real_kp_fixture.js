"use strict";
/* Real KupujemProdajem graphics-card listings captured 2026-11-29 (newest first, price <= 180 EUR). Test-only data. */
const ADS = [
  ["RX 5700XT /6600XT / 6900XT /1070/ RTX 3060 12GB / 4070 12GB/","Subotica","Postovani kupci, prodajem polovne, potpuno ispravne graficke kartice. Radna ...","45 €","pre 4 dana","159041847",true],
  ["RTX 5090/4070TI/3090/6800xt/6700/ Na popustu.","Beograd | Voždovac","Akcijske cene ! Perfektni modeli karata u najboljim mogucim ...","60 €","pre 14 dana","173340159",false],
  ["XFX Radeon RX 580 GTS XXX Edition 8GB (RX-580P8D)","Kragujevac","XFX Radeon RX 580 GTS XXX Edition 8GB (RX-580P8D)","50 €","danas","197728220",false],
  ["MSI N9500GT","Beograd | Zvezdara","MSI N9500GT-MD1G Grafika nema sliku, nedostaje ventilator Prodaje se ...","200 din","danas","150149034",false],
  ["EVGA GTX 1070 8GB memorije 256 bita Perfektna","Subotica","Na prodaju kartica gtx 1070 sa 8gb 256bitne memorije proizvodjaca ...","125 €","danas","192091978",false],
  ["AMD Radeon RX 580 8GB GDDR5 – Top stanje","Leskovac","Na stanju više komada. .. Za 5 korekcija cene uz ...","50 €","danas","197727508",false],
  ["Grafika Quadro K4000 3gb 192bit ddr5","Vrbas","Ispravno sa radnom garancijom od 3 dana","2.800 din","danas","188629488",false],
  ["Amd RX vega 64","Novi Pazar","Na prodaju neispravna grafička kartica Sapphire NITRO Radeon RX Vega ...","4.000 din","danas","197726553",false],
  ["MSI GT 710 2GD3H LP GeForce GT 710 2GB DDR3 PCIE","Subotica","Svi artikli su NOVI, NEOTPAKOVANI, sa GARANCIJOM iz EU ...","8.800 din","danas","196785728",false],
  ["Sapphire Radeon HD 5850 1GB DDR5 256Bita!","Vranje","Gejmerska OC DirectX 12, 11.2 grafika Sapphire ATI Radeon ...","1.199 din","danas","197275791",false],
  ["Sapphire HD 6850 Toxic 1Gb GDDR5 256bit","Vranje","Gejmerska grafika koja je neispravna ili poluispravna jer pali ...","1.199 din","danas","197275743",false],
  ["Sapphire RX580 Nitro+ 4GB RX 580 4GB","Novi Sad","Prodajem grafiku Sapphire Nitro RX 580 4GB, 256 bita, GDDR5. ...","3.990 din","danas","46869520",false],
  ["Nvidia GTX 560 1Gb DDR5 256Bit,HDMI","Vranje","Gejmerska DX12, DX11 grafička kartica 256bit sa brzom GDDR5 ...","1.799 din","danas","197275583",false],
  ["Nvidia GeForce GT 640 OC 2Gb HDMI","Vranje","Dobro očuvana grafička kartica sa 2Gb DDR3 memorije 128bit ...","999 din","danas","197275548",false],
  ["Nvidia GeForce 9500GT 1Gb HDMI, 128Bit","Vranje","Odlična, potpuno ispravna i testirana PCI-E, DX10 graficka kartica ...","1.499 din","danas","197275509",false],
  ["MSI Nvidia GT 705 1Gb, HDMI","Vranje","Odlicna DX11 grafička kartica sa 1Gb DDR3 memorije i ...","1.799 din","danas","197275190",false],
  ["MSI GTX 960 GAMING 2Gb GDDR5 128bit","Vranje","Neispravna Gejmerska grafika. Kartica se pokreće i vrti kuler ...","1.499 din","danas","197275135",false],
  ["Graficka kartica Sapphire Pulse RX580 8gb ddr5 256Bit","Vrbas","GRAFICKA KARTICA SAPPHIRE PULSE RX580 2048SP- 8gb ddr5 - ...","49 €","danas","197129938",false],
  ["Inno3D GEFORCE GTX 1070","Kraljevo","Inno3D GEFORCE GTX 1070 Kuleri novi pasta zamenjena Cena ...","75 €","danas","197572058",false],
  ["MSI RX 580 8gb Armor / odlicno stanje","Beograd | Novi Beograd","Potpuno ispravna kartica na prodaju Nikada otvarana, ima stiker na ...","40 €","danas","197723862",false],
  ["sapphire nitro + radeon rx 570","Niš","Na prodaju Sapphire nitro radeon rx 570, 4 gb. Koriscena ...","40 €","danas","197723780",false],
  ["GTX 960 Asus Strix 4Gb DDR5","Vranje","Veoma dobra grafička kartica sa 4Gb GDDR5 memorije 256Bit ...","1.799 din","danas","197273560",false],
  ["GeForce GTX 1050 StormX 2Gb GDDR5","Vranje","Grafička kartica u odličnom fizičkom stanju. Neispravna-ne pali računar ...","1.799 din","danas","197273279",false],
  ["GeForce 210 1GB DDR3, HDMI Silent","Vranje","Potpuno ispravna i testirana PCI-E DX10.1 graficka kartica Nvidia ...","1.499 din","danas","197273240",false],
  ["MSI GTX 1060 3gb - 2 kom","Novi Sad","MSI GTX 1060 3GB 2 komada, 30 po komadu Prodajem ...","30 €","danas","196270216",false],
  ["Gigabyte GTX 1060 6gb - ostala još jedna","Novi Sad","Gigabyte GTX 1060 Windforce OC 6GB 50 po komadu Prodajem ...","50 €","danas","196270348",false],
  ["MAXSUN GeForce GT730 PH 2GB GDDR3 HDMI VGA DVI Ms gt730 ms","Subotica","Svi artikli su NOVI, NEOTPAKOVANI, sa GARANCIJOM iz EU ...","7.700 din","danas","196782804",false]
].map(a=>({title:a[0],location:a[1],desc:a[2],price:a[3],age:a[4],id:a[5],sponsored:a[6]}));
function textPage(){
  return ADS.map(a=>[a.title,a.location,a.desc,a.price,"12","3",a.age].join("\n")).join("\n\n");
}
module.exports={ADS,textPage};
