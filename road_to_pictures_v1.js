"use strict";
/* ROAD TO pictures: every goal shows the thing it is about (owner, 2026-12-27).
   Order: the owner's own picture (`picture` on the roadTo record), then a photo of that exact model, then a photo of
   the same kind of part, then the ship. Only the owner's own picture is saved; the rest is worked out while drawing,
   so nothing is written by itself. Library photos are shown straight from Wikimedia Commons with their credit, and no
   goal name is ever sent anywhere. */
(function installRoadToPicturesV1(){
  if (typeof ROUTES === "undefined" || typeof Store === "undefined" || globalThis.PN_ROAD_PICTURES) return;
  const route = ROUTES.find(r => r && r.key === "roadto");
  if (!route) return;

  const HOST = "https://thumb.wikimedia.org/wikipedia/commons/thumb/", PAGE = "https://commons.wikimedia.org/wiki/File:";
  /* path, author, licence, whole = see-through picture shown whole, at = part of the photo kept in view */
  const PHOTO = {
    rtx5070ti:{path:"0/03/PNY_RTX_5070_Ti_at_Computex_2025.jpg", by:"4300streetcar", lic:"CC BY 4.0", at:"50% 62%"},
    rtx4070:{path:"2/2e/2023_Gigabyte_GeForce_RTX_4070_Aero_OC_12GB_%283%29.jpg", by:"Jacek Halicki", lic:"CC BY-SA 4.0"},
    rtx5090:{path:"5/5a/Palit_GeForce_RTX_5090_Gamerock_20250530_HOF4166_RAW-Export.png", by:"PantheraLeo1359531", lic:"CC BY 4.0", whole:true},
    radeon:{path:"6/69/Schiefe_Ansicht_des_Sapphire_Radeon_RX_560_4G_GDDR5_20250830.png", by:"PantheraLeo1359531", lic:"CC BY 4.0", whole:true},
    r5600x:{path:"e/eb/Ryzen_5_5600X_in_socket.jpg", by:"Phiarc", lic:"CC BY-SA 4.0"},
    ryzen:{path:"8/86/Ryzen_5_1600_CPU_on_a_motherboard.jpg", by:"Ilya Plekhanov", lic:"CC BY-SA 4.0", at:"50% 55%"},
    intel:{path:"7/70/Intel_Core_i5_13600K.jpg", by:"4300streetcar", lic:"CC BY 4.0"},
    monitor:{path:"4/42/ASUS_curved_monitor_20170603.jpg", by:"Devan Hsu", lic:"CC BY-SA 2.0"},
    ram:{path:"6/66/Viper_DDR4_Ram_-_3004.png", by:"Amada44", lic:"CC BY-SA 3.0", whole:true},
    ssd:{path:"e/e2/Samsung_960_EVO_NVME_M.2_SSD_by_Daniel_Aleksandersen.jpg", by:"Daniel Aleksandersen", lic:"CC BY-SA 2.0", at:"100% 50%"},
    hdd:{path:"9/9a/Seagate_500gb_Barracuda_7200rpm_3.5_SATA_Hard_Disk.jpg", by:"Adryan R. Villanueva", lic:"CC BY-SA 4.0"},
    psu:{path:"a/a6/Kolink-Continuum-1200W-Netzteil_Anschl%C3%BCsse_20201120_DSC6061.jpg", by:"PantheraLeo1359531", lic:"CC BY 4.0"},
    cooler:{path:"3/32/Fanless_CPU_Cooler.jpg", by:"Verbcatcher", lic:"CC BY-SA 4.0", at:"50% 35%"},
    pc:{path:"0/04/MSI-Gaming-PC_2024-09-30.png", by:"MoreThanTech", lic:"CC BY 3.0"},
    keyboard:{path:"5/50/Logitech_G_PRO_TKL_gaming_keyboard_-_English_%28United_States%29_layout.jpg", by:"AzureSaturn", lic:"CC0"},
    mouse:{path:"3/3c/Mouse_Trust_Gaming_GXT_105.jpg", by:"The42grabber", lic:"CC BY-SA 4.0"},
    headset:{path:"6/6f/Sound_BlasterX_H5_Gaming_Headset.jpg", by:"Dinopkk", lic:"CC BY-SA 3.0", at:"50% 30%"}
  };
  /* The exact model, by the goal's own words. "5070 Ti" is not "5070", and "5600X" is not "5600X3D". */
  const EXACT = [
    [/\b5070\s*ti\b(?!\s*super)/i, "rtx5070ti", "GPU"], [/\b4070\b(?!\s*(?:ti|super))/i, "rtx4070", "GPU"], [/\b5090\b(?!\s*d\b)/i, "rtx5090", "GPU"],
    [/\b5600x\b/i, "r5600x", "CPU"], [/\bi5[\s-]*13600k\b/i, "intel", "CPU"], [/\b960\s*evo\b/i, "ssd", "STORAGE"]
  ];
  const WORDS = [[/\b(?:monitor|display|ekran)\b/i, "monitor"], [/\b(?:keyboard|tastatura)\b/i, "keyboard"], [/\b(?:mouse|mi[sš])(?![a-zšđčćž])/i, "mouse"], [/\b(?:headset|headphones?|slu[sš]alice)(?![a-zšđčćž])/i, "headset"], [/\b(?:pc|computer|rig|ra[cč]unar)\b/i, "pc"]];
  const KIND = {
    GPU:t => /radeon|\brx\s*\d|\bamd\b/i.test(t) ? "radeon" : "rtx5090", CPU:t => /intel|\bi[3579][\s-]*\d|\bultra\s*\d/i.test(t) ? "intel" : "ryzen",
    MOTHERBOARD:() => "ryzen", RAM:() => "ram", STORAGE:t => /\bhdd\b|hard\s*(?:disk|drive)|barracuda/i.test(t) ? "hdd" : "ssd", PSU:() => "psu", CASE:() => "pc", COOLING:() => "cooler",
    OTHER:t => (WORDS.find(w => w[0].test(t)) || [])[1] || ""
  };
  const MAX_CHARS = 60000, MAX_WIDTH = 960;
  const ui = {open:"", error:"", busy:false, link:""};
  const attr = v => escAttr(String(v == null ? "" : v)), esc = v => escHtml(String(v == null ? "" : v));

  const goalOf = id => (Store.all("roadTo") || []).find(g => g && g.id === id && g.status !== "BUDGET") || null;
  function wordsOf(g){
    const o = g.op, it = o && o.partId && Store.get("inventory", o.partId);
    if (!o) return [g.name];
    return [it ? (it.manufacturer || "") + " " + (it.model || "") : o.target || "", g.name, o.objective];
  }
  const safeSrc = s => typeof s === "string" && (/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(s) || /^https:\/\/[^\s"'<>]+$/.test(s));
  /* What a goal shows: {src, small, whole, at, own, exact, by, lic, page}, or null for the ship. */
  function pictureOf(g){
    if (!g) return null;
    if (g.picture && safeSrc(g.picture.src)) return {src:g.picture.src, small:g.picture.src, whole:!!g.picture.whole, own:true};
    const words = wordsOf(g).filter(Boolean), kind = g.op && g.op.icon === "MONITOR" ? "OTHER" : g.category || "OTHER";
    const hit = words.length ? EXACT.find(x => x[2] === kind && x[0].test(words[0])) : null;
    const key = hit ? hit[1] : g.op && g.op.icon === "MONITOR" ? "monitor" : (KIND[kind] || KIND.OTHER)(words.join(" "));
    const p = PHOTO[key];
    if (!p) return null;
    const file = p.path.split("/").pop();
    return {key, src:HOST + p.path + "/1280px-" + file, small:HOST + p.path + "/500px-" + file, whole:!!p.whole, at:p.at, exact:!!hit, by:p.by, lic:p.lic, page:PAGE + file};
  }

  /* ---------- the owner's own picture ---------- */
  function save(id, picture){
    const g = goalOf(id);
    if (!g) return {ok:false, error:"This goal is no longer there."};
    if (Store._writeLocked) return {ok:false, error:"Changes cannot be saved while the ledger is locked."};
    if (picture && !safeSrc(picture.src)) return {ok:false, error:"That is not a picture."};
    const before = g.picture || null;
    Store.update("roadTo", id, {picture});
    if (Store.error && Store.error.type === "STORAGE_WRITE"){ Store.update("roadTo", id, {picture:before}); return {ok:false, error:"There is no room to save this picture."}; }
    return {ok:true};
  }
  /* Shop photos stand on white, which glares on a dark page: white joined to the edge becomes see-through.
     Returns how much of the picture was cleared; a picture without a white surround is left as it is. */
  function clearWhite(px, w, h){
    const white = i => px[i] > 238 && px[i + 1] > 238 && px[i + 2] > 238, n = w * h;
    if ([0, w - 1, n - w, n - 1].filter(i => px[i * 4 + 3] > 250 && white(i * 4)).length < 3) return 0;
    const seen = new Uint8Array(n), stack = [];
    const push = i => { if (!seen[i] && white(i * 4)){ seen[i] = 1; stack.push(i); } };
    for (let x = 0; x < w; x++){ push(x); push(n - w + x); }
    for (let y = 0; y < h; y++){ push(y * w); push(y * w + w - 1); }
    let count = 0;
    while (stack.length){
      const i = stack.pop(), x = i % w;
      count++;
      if (x) push(i - 1);
      if (x < w - 1) push(i + 1);
      if (i >= w) push(i - w);
      if (i < n - w) push(i + w);
    }
    if (count > n * 0.97) return 0;
    for (let i = 0; i < n; i++){
      if (seen[i]){ px[i * 4 + 3] = 0; continue; }
      const x = i % w, edge = x && seen[i - 1] || x < w - 1 && seen[i + 1] || i >= w && seen[i - w] || i < n - w && seen[i + w];
      if (edge){ const k = i * 4, low = Math.min(px[k], px[k + 1], px[k + 2]); if (low > 150) px[k + 3] = Math.round(255 * (255 - low) / 105); }
    }
    return count / n;
  }
  /* The part of a see-through picture that holds something, so the product fills its place. */
  function filled(px, w, h){
    let l = w, t = h, r = -1, b = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 12){ if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
    return r < l ? null : {x:l, y:t, w:r - l + 1, h:b - t + 1};
  }
  async function shrink(blob){
    if (!blob || !/^image\//.test(blob.type || "")) throw Error("That is not a picture.");
    if (blob.size > 40e6) throw Error("That picture is too big.");
    let bmp;
    try { bmp = await createImageBitmap(blob); } catch (_e) { throw Error("This picture cannot be opened. Try a JPG or PNG."); }
    let w = Math.min(MAX_WIDTH, bmp.width), whole = false;
    for (let pass = 0; pass < 6; pass++, w = Math.round(w * 0.8)){
      const cv = document.createElement("canvas"), k = Math.min(1, w / bmp.width, 1100 / bmp.height);
      cv.width = Math.max(1, Math.round(bmp.width * k)); cv.height = Math.max(1, Math.round(bmp.height * k));
      const cx = cv.getContext("2d", {willReadFrequently:true});
      cx.imageSmoothingQuality = "high";
      cx.drawImage(bmp, 0, 0, cv.width, cv.height);
      const im = cx.getImageData(0, 0, cv.width, cv.height), px = im.data;
      whole = [0, cv.width - 1, cv.width * (cv.height - 1), cv.width * cv.height - 1].filter(i => px[i * 4 + 3] < 10).length >= 3;
      if (!whole && clearWhite(px, cv.width, cv.height)){ cx.putImageData(im, 0, 0); whole = true; }
      let out = cv;
      const box = whole && filled(px, cv.width, cv.height);
      if (box && (box.w < cv.width || box.h < cv.height)){
        out = document.createElement("canvas");
        out.width = box.w; out.height = box.h;
        out.getContext("2d").drawImage(cv, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
      }
      for (const q of [0.84, 0.72, 0.6]){
        const src = out.toDataURL("image/webp", q);
        if (src.length <= MAX_CHARS) return {src, whole};
      }
    }
    throw Error("That picture is too big.");
  }
  const loads = src => new Promise(res => { const i = new Image(); i.referrerPolicy = "no-referrer"; i.onload = () => res(i.naturalWidth > 1); i.onerror = () => res(false); setTimeout(() => res(false), 12000); i.src = src; });
  async function fromLink(link){
    const url = String(link || "").trim();
    if (!safeSrc(url) || url.startsWith("data:")) throw Error("Paste a link that starts with https://");
    try {
      const r = await fetch(url, {referrerPolicy:"no-referrer", credentials:"omit"});
      if (r.ok && /^image\//.test(r.headers.get("content-type") || "")) return await shrink(await r.blob());
    } catch (_e) { /* the shop does not allow a copy: show it from the link */ }
    if (url.length < 2000 && await loads(url)) return {src:url, whole:false};
    throw Error("That link is not a picture. Right-click the picture, choose Copy image, then press Ctrl+V here.");
  }
  async function take(id, work){
    if (ui.busy) return;
    ui.busy = true; ui.error = ""; draw();
    let error = "";
    try { const r = save(id, await work()); if (!r.ok) error = r.error; } catch (e) { error = e && e.message || "This picture could not be used."; }
    ui.busy = false;
    if (ui.open === id){ ui.error = error; if (!error){ ui.open = ""; ui.link = ""; } }
    draw();
  }
  const draw = () => { if (state.route === "roadto") render(); };

  /* ---------- drawing ---------- */
  function photoHtml(p, small){
    return '<img class="rt-photo' + (p.whole ? " is-whole" : "") + '" src="' + attr(small ? p.small : p.src) + '" alt="" decoding="async" referrerpolicy="no-referrer"' + (p.at ? ' style="object-position:' + p.at + '"' : "") + ">";
  }
  const creditHtml = p => p.own ? "" : '<a class="rt-credit" href="' + attr(p.page) + '" target="_blank" rel="noopener noreferrer">' + (p.exact ? "Photo" : "Similar photo") + ": " + esc(p.by) + ", " + esc(p.lic) + "</a>";
  function panelHtml(g){
    return '<section class="pn-rt-acquire op-panel rt-pick" data-rt-pick="' + attr(g.id) + '"><h3>Picture</h3><p>Copy any picture and press <b>Ctrl+V</b> here, or drop it on this box.</p><form class="op-form" data-rt-pick-form><label class="wide"><span>Or paste a link to a picture</span><input name="link" value="' + attr(ui.link) + '" placeholder="https://" autocomplete="off"></label>' +
      (ui.busy ? '<p role="status">Saving the picture…</p>' : ui.error ? '<p class="op-error" role="alert">' + esc(ui.error) + "</p>" : "") +
      '<div class="op-acts"><button type="submit" class="btn btn-primary">Use link</button><button type="button" class="btn" data-rt-pic="file">Choose a file</button>' + (g.picture ? '<button type="button" class="btn" data-rt-pic="auto">Remove my picture</button>' : "") + '<button type="button" class="btn" data-rt-pic="close">Close</button></div></form></section>';
  }
  function decorate(html){
    if (html.indexOf("pn-rt-page") < 0) return html;
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    const root = tpl.content;
    const hero = (el, g) => { const p = pictureOf(g); if (el && p){ el.classList.add("has-photo"); el.insertAdjacentHTML("afterbegin", photoHtml(p)); } return p; };
    const feat = root.querySelector(".pn-rt-feature[data-roadto-open-card]");
    if (feat) hero(feat.querySelector(".rt-scenery"), goalOf(feat.dataset.roadtoOpenCard));
    const dossier = root.querySelector(".pn-rt-dossier"), g = dossier && goalOf(RoadToUI.focusId);
    if (g){
      const top = dossier.querySelector(".rt-scenery"), p = hero(top, g);
      if (top){
        top.insertAdjacentHTML("beforeend", '<div class="rt-pic-bar">' + (p ? creditHtml(p) : "") + '<button type="button" class="btn" data-rt-pic="open" data-id="' + attr(g.id) + '">Change picture</button></div>');
        if (ui.open === g.id) top.insertAdjacentHTML("afterend", panelHtml(g));
      }
    }
    root.querySelectorAll(".op-quest,.pn-roadto-card").forEach(card => {
      const p = pictureOf(goalOf(card.dataset.roadtoOpenCard));
      if (!p) return;
      card.classList.add("has-photo");
      card.insertAdjacentHTML("afterbegin", '<div class="rt-thumb">' + photoHtml(p, true) + "</div>");
    });
    return tpl.innerHTML;
  }
  const baseRender = route.render;
  route.render = function(){
    if (ui.open && RoadToUI.focusId !== ui.open){ ui.open = ""; ui.error = ""; ui.link = ""; }
    const html = String(baseRender.apply(this, arguments));
    try { return decorate(html); } catch (_e) { return html; }
  };

  const R = ".content.pn-rt-page";
  const style = document.createElement("style");
  style.id = "pn-road-to-pictures-v1";
  style.textContent = `
    ${R} .rt-photo{display:block;object-fit:cover;object-position:center;filter:brightness(.68)}
    ${R} .rt-photo.is-whole{object-fit:contain;filter:brightness(.92)}
    ${R} .rt-scenery{position:relative;isolation:isolate}
    ${R} .rt-scenery.has-photo{background:radial-gradient(60% 120% at 78% 50%,#33222b,transparent 72%),#16121e!important;overflow:hidden}
    ${R} .rt-scenery>.rt-photo{position:absolute;z-index:-1;inset:0 0 0 auto;width:60%;height:100%;max-width:none;-webkit-mask-image:linear-gradient(90deg,transparent,#000 46%);mask-image:linear-gradient(90deg,transparent,#000 46%)}
    ${R} .rt-scenery>.rt-photo.is-whole{width:46%;box-sizing:border-box;padding:18px 24px;-webkit-mask-image:none;mask-image:none}
    ${R} .rt-pic-bar{position:absolute;right:16px;bottom:14px;display:flex;align-items:center;gap:12px;max-width:none!important}
    ${R} .rt-pic-bar .btn{height:34px;background:#16121ee0!important}
    ${R} .rt-credit{padding:3px 8px;border-radius:6px;background:#16121eb8;font-size:12px;color:#cfc4d6;text-decoration:none}
    ${R} .rt-credit:hover{text-decoration:underline}
    ${R} .pn-rt-dossier>.rt-pick{margin:18px var(--inset)!important}
    ${R} .rt-pick p{margin:6px 0 14px;font-size:14px;color:#cfc4d6}
    ${R} .rt-pick.is-over{border-color:#ffac69!important}
    ${R} .op-quest.has-photo{overflow:hidden}
    ${R} .op-quest>.rt-thumb{flex:none;height:132px;margin:-20px -20px 16px;background:radial-gradient(70% 120% at 50% 40%,#33222b,transparent 75%),#16121e;-webkit-mask-image:linear-gradient(#000 62%,transparent);mask-image:linear-gradient(#000 62%,transparent)}
    ${R} .rt-thumb .rt-photo{width:100%;height:100%;box-sizing:border-box}
    ${R} .rt-thumb .rt-photo.is-whole{padding:10px}
    ${R} .pn-roadto-card.has-photo{position:relative}
    ${R} .pn-roadto-card>.rt-thumb{position:absolute;z-index:0;top:0;right:0;width:min(46%,520px);height:124px;pointer-events:none;-webkit-mask-image:linear-gradient(90deg,transparent,#000 55%),linear-gradient(#000 60%,transparent);-webkit-mask-composite:source-in;mask-image:linear-gradient(90deg,transparent,#000 55%),linear-gradient(#000 60%,transparent);mask-composite:intersect}
    ${R} .pn-roadto-card.has-photo>.panel-body{position:relative;z-index:1}
    ${R} .pn-roadto-card.has-photo .pn-roadto-meta .chip{background:#16121ee0!important}
    @media(max-width:600px){
      ${R} .op-quest>.rt-thumb{margin:-16px -14px 14px}
      ${R} .rt-scenery>.rt-photo,${R} .rt-scenery>.rt-photo.is-whole{inset:0 0 auto 0;width:100%;height:clamp(102px,35vw,160px);-webkit-mask-image:linear-gradient(#000 60%,transparent);mask-image:linear-gradient(#000 60%,transparent)}
      ${R} .rt-scenery>.rt-photo.is-whole{padding:10px}
      ${R} .rt-pic-bar{position:static;flex-wrap:wrap}
    }`;
  document.head.appendChild(style);

  /* ---------- behaviour ---------- */
  const panelId = () => { const p = document.querySelector("[data-rt-pick]"); return p ? p.getAttribute("data-rt-pick") : ""; };
  const imageIn = d => d ? Array.from(d.files || []).find(f => /^image\//.test(f.type)) : null;
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-rt-pic]");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const what = b.getAttribute("data-rt-pic"), id = b.dataset.id || panelId();
    if (what === "open"){ ui.open = ui.open === id ? "" : id; ui.error = ""; ui.link = ""; draw(); const i = document.querySelector("[data-rt-pick] input"); if (i) i.focus({preventScroll:true}); }
    if (what === "close"){ ui.open = ""; draw(); }
    if (what === "auto"){
      if (b.dataset.armed !== "1"){ b.dataset.armed = "1"; b.textContent = "Yes, remove it"; return; }
      const r = save(id, null);
      ui.error = r.ok ? "" : r.error; if (r.ok) ui.open = ""; draw();
    }
    if (what === "file"){
      const i = document.createElement("input");
      i.type = "file"; i.accept = "image/*";
      i.addEventListener("change", () => { if (i.files[0]) take(id, () => shrink(i.files[0])); });
      i.click();
    }
  }, true);
  document.addEventListener("submit", e => {
    if (!e.target.matches || !e.target.matches("[data-rt-pick-form]")) return;
    e.preventDefault(); e.stopPropagation();
    const link = e.target.elements.link.value;
    ui.link = link;
    take(panelId(), () => fromLink(link));
  }, true);
  document.addEventListener("input", e => { if (e.target.closest && e.target.closest("[data-rt-pick-form]")) ui.link = e.target.value; });
  document.addEventListener("paste", e => {
    const id = panelId(), file = id && imageIn(e.clipboardData);
    if (file){ e.preventDefault(); take(id, () => shrink(file)); }
  });
  for (const type of ["dragover", "dragleave", "drop"]) document.addEventListener(type, e => {
    const box = e.target.closest && e.target.closest("[data-rt-pick]");
    if (!box) return;
    e.preventDefault();
    box.classList.toggle("is-over", type === "dragover");
    if (type !== "drop") return;
    const file = imageIn(e.dataTransfer), link = e.dataTransfer && e.dataTransfer.getData("text/uri-list");
    if (file) take(box.getAttribute("data-rt-pick"), () => shrink(file)); else if (link) take(box.getAttribute("data-rt-pick"), () => fromLink(link.split("\n")[0]));
  });
  /* A photo that cannot load (offline, or taken down) gives way to the ship. */
  document.addEventListener("error", e => {
    const img = e.target;
    if (!img || !img.classList || !img.classList.contains("rt-photo")) return;
    const box = img.closest(".has-photo"), thumb = img.closest(".rt-thumb");
    if (box) box.classList.remove("has-photo");
    (thumb || img).remove();
  }, true);

  globalThis.PN_ROAD_PICTURES = {of:id => pictureOf(goalOf(id)), pictureOf, save, clearWhite, shrink, PHOTO};
})();
