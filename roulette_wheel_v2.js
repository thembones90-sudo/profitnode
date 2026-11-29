/* THE ROULETTE - wheel v2 (casino-premium).
 * Display and animation only. It never touches the RNG, the odds, the stake,
 * the 50/50 split, the daily verdict lock or any ledger posting: the winning
 * slice is still chosen by roulette_extension.js; this layer only
 *   - paints the wheel (bronze rim with gold studs, metallic hub, crisp dividers, gloss),
 *   - slows the spin down (longer, heavier ease-out; the timeout is read from PN_ROULETTE_SPIN_MS),
 *   - flicks the pointer on every slice that passes under it and keeps labels upright,
 *   - marks the landed slice (others dim, the winner is lit, rim lamps flash once).
 */
(function installRouletteWheelV2(){
  if (typeof ROUTES === "undefined") return;
  const route = ROUTES.find(r => r && r.key === "roulette");
  if (!route || route.__pnRouletteWheelV2) return;
  route.__pnRouletteWheelV2 = true;

  const SPIN_MS = 5400;
  const TURNS = 7;
  window.PN_ROULETTE_SPIN_MS = SPIN_MS;
  window.PN_ROULETTE_TURNS = TURNS;
  try { document.documentElement.style.setProperty("--pnrw-spin", SPIN_MS + "ms"); } catch (_e) {}

  const reduce = () => {
    try { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (_e) { return false; }
  };

  /* ---------- markup: winner + dim overlay + gloss ---------- */
  function winnerFor(wheel){
    if (!wheel) return "";
    const v = wheel.hasAttribute("data-r3-verdict-wheel") ? state.rouletteVerdict
      : wheel.hasAttribute("data-r3-wager-wheel") ? state.rouletteWager : "";
    return v ? String(v).toUpperCase() : "";
  }

  const prevRender = route.render;
  route.render = function(){
    const html = String(prevRender.apply(this, arguments));
    try {
      const tpl = document.createElement("template");
      tpl.innerHTML = html;
      const root = tpl.content.querySelector(".content.pn-r3-content");
      if (!root) return html;
      root.setAttribute("data-rw", "2");
      root.querySelectorAll(".pn-r3-wheel-shell").forEach(shell => {
        const wheel = shell.querySelector(".pn-r3-wheel");
        if (!wheel) return;
        const labels = Array.from(wheel.querySelectorAll(".pn-r3-wheel-label"));
        const n = labels.length || 1;
        const win = winnerFor(wheel);
        if (win){
          const idx = labels.findIndex(l => l.textContent.trim().toUpperCase() === win);
          if (idx >= 0){
            const s = 360 / n;
            labels[idx].classList.add("pn-rw-win");
            wheel.setAttribute("data-rw-win", String(idx));
            wheel.setAttribute("style", (wheel.getAttribute("style") || "") + ";--ws:" + (idx * s).toFixed(4) + "deg;--we:" + ((idx + 1) * s).toFixed(4) + "deg");
            const dim = document.createElement("i");
            dim.className = "pn-rw-dim";
            dim.setAttribute("aria-hidden", "true");
            wheel.appendChild(dim);
          }
        }
        if (!shell.querySelector(".pn-rw-gloss")){
          const g = document.createElement("i");
          g.className = "pn-rw-gloss";
          g.setAttribute("aria-hidden", "true");
          shell.appendChild(g);
        }
      });
      return tpl.innerHTML;
    } catch (_e) { return html; }
  };

  /* ---------- motion: pointer flick, upright labels, landing ---------- */
  function angleOf(el){
    const t = getComputedStyle(el).transform;
    if (!t || t === "none") return 0;
    const m = t.match(/matrix\(([^)]+)\)/);
    if (!m) return 0;
    const p = m[1].split(",").map(Number);
    return Math.atan2(p[1], p[0]) * 180 / Math.PI;
  }

  let tracking = false;

  function track(kind){
    if (tracking) return;
    const wheelSel = kind === "verdict" ? "[data-r3-verdict-wheel]" : "[data-r3-wager-wheel]";
    const wheel = document.querySelector(wheelSel + ".spinning");
    if (!wheel) return;
    const shell = wheel.closest(".pn-r3-wheel-shell");
    const pointer = shell && shell.querySelector(".pn-r3-pointer");
    const labels = Array.from(wheel.querySelectorAll(".pn-r3-wheel-label"));
    const slice = 360 / (labels.length || 3);
    const still = reduce();

    tracking = true;
    if (shell) shell.setAttribute("data-rw-spin", "1");

    let prev = angleOf(wheel);
    let abs = null; // unwrapped angle, seeded from the first frame (boundaries repeat every slice, which divides 360)
    let lastTick = null;
    let kick = 0;
    let last = performance.now();
    const t0 = last;

    function frame(now){
      const dt = Math.min(64, now - last);
      last = now;
      if (!document.contains(wheel)){ landed(); return; }
      if (now - t0 > SPIN_MS + 2500){ finish(); return; }

      const a = angleOf(wheel);
      let d = a - prev;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      prev = a;
      abs = (abs == null ? a : abs + d);

      const tick = Math.floor(abs / slice);
      if (lastTick == null) lastTick = tick;
      if (tick !== lastTick){
        lastTick = tick;
        kick = Math.min(1, kick + 0.85);
      }
      kick *= Math.exp(-dt / 70);
      if (kick < 0.01) kick = 0;

      if (pointer && !still) pointer.style.setProperty("--rw-flick", (-kick * 26).toFixed(2) + "deg");
      const neg = (-a).toFixed(2) + "deg";
      for (let i = 0; i < labels.length; i++) labels[i].style.setProperty("--neg-r", neg);
      requestAnimationFrame(frame);
    }

    function finish(){ tracking = false; if (shell) shell.removeAttribute("data-rw-spin"); }

    function landed(){
      tracking = false;
      const fresh = document.querySelector(wheelSel);
      const sh = fresh && fresh.closest(".pn-r3-wheel-shell");
      if (sh && !still){
        sh.setAttribute("data-rw-land", "1");
        setTimeout(() => { try { sh.removeAttribute("data-rw-land"); } catch (_e) {} }, 2200);
      }
    }

    requestAnimationFrame(frame);
  }

  document.addEventListener("click", function(ev){
    const btn = ev.target && ev.target.closest && ev.target.closest("[data-r3-spin-verdict],[data-r3-spin-wager]");
    if (!btn) return;
    const kind = btn.hasAttribute("data-r3-spin-verdict") ? "verdict" : "wager";
    // the original handler starts the spin in the same tick; look once it has
    setTimeout(() => track(kind), 0);
  }, true);

  /* ---------- artwork ---------- */
  const W = ".content.pn-r3-content[data-bw-rl]";
  const style = document.createElement("style");
  style.id = "pn-roulette-wheel-v2";
  style.textContent = `
    ${W} .pn-r3-wheel-shell{container-type:inline-size;position:relative}

    /* rim: dark bronze ring with bevel bands */
    ${W} .pn-r3-wheel-shell:before{content:""!important;display:block!important;position:absolute!important;inset:-18px!important;border-radius:50%!important;pointer-events:none;z-index:1;
      background:conic-gradient(from 0deg,#2a1c0b,#8a6126 6%,#2a1c0b 12%,#a97c30 19%,#2a1c0b 26%,#8a6126 33%,#2a1c0b 40%,#a97c30 47%,#2a1c0b 54%,#8a6126 61%,#2a1c0b 68%,#a97c30 75%,#2a1c0b 82%,#8a6126 89%,#2a1c0b 100%)!important;
      -webkit-mask:radial-gradient(closest-side,transparent calc(100% - 18px),#000 calc(100% - 17px))!important;mask:radial-gradient(closest-side,transparent calc(100% - 18px),#000 calc(100% - 17px))!important;
      box-shadow:none!important;opacity:1!important;animation:none!important}

    /* studs: bright lamps, dim lamps between them */
    ${W} .pn-r3-wheel-shell:after{content:""!important;display:block!important;position:absolute!important;inset:-18px!important;border-radius:50%!important;pointer-events:none;z-index:2;
      background:
        repeating-conic-gradient(from -1.6deg,#ffeab0 0 3.2deg,transparent 3.2deg 15deg),
        repeating-conic-gradient(from 5.9deg,rgba(255,226,150,.30) 0 3.2deg,transparent 3.2deg 15deg)!important;
      -webkit-mask:radial-gradient(closest-side,transparent calc(100% - 14px),#000 calc(100% - 13px),#000 calc(100% - 6px),transparent calc(100% - 5px))!important;
      mask:radial-gradient(closest-side,transparent calc(100% - 14px),#000 calc(100% - 13px),#000 calc(100% - 6px),transparent calc(100% - 5px))!important;
      opacity:.92!important;animation:pnrwTwinkle 3.4s ease-in-out infinite!important;box-shadow:none!important}
    ${W} .pn-r3-wheel-shell[data-rw-spin]:after{animation:pnrwChase .34s steps(1,end) infinite!important;opacity:1!important}
    ${W} .pn-r3-wheel-shell[data-rw-land]:after{animation:pnrwChase .2s steps(1,end) 9!important;opacity:1!important}
    ${W} .pn-r3-wheel-shell[data-rw-land]:before{animation:pnrwGlow 1.2s ease-out 1!important}

    /* a settled wheel stays vivid; the dim overlay does the focusing */
    ${W} .pn-r3-panel.pn-r3-locked-wheel{opacity:.94!important;filter:none!important}
    ${W} .pn-r3-panel.pn-r3-locked-wheel .pn-r3-wheel-shell{opacity:1!important;filter:none!important}

    /* wheel disc */
    ${W} .pn-r3-wheel{border:2px solid #d9b25e!important;overflow:hidden;
      box-shadow:0 0 0 1px #140c04,0 14px 34px rgba(0,0,0,.55),inset 0 0 0 1px rgba(255,255,255,.14),inset 0 0 34px rgba(0,0,0,.55)!important;
      transition:transform var(--pnrw-spin,5400ms) cubic-bezier(.16,.58,.1,1)!important}
    ${W} .pn-r3-verdict-wheel{background:
      radial-gradient(circle,rgba(0,0,0,.62) 0,rgba(0,0,0,0) 24%),
      radial-gradient(circle,transparent 56%,rgba(0,0,0,.42) 100%),
      conic-gradient(#b8173f 0 120deg,#1b1920 120deg 240deg,#12754d 240deg 360deg)!important}
    ${W} .pn-r3-wager-wheel{background:
      radial-gradient(circle,rgba(0,0,0,.62) 0,rgba(0,0,0,0) 24%),
      radial-gradient(circle,transparent 56%,rgba(0,0,0,.42) 100%),
      conic-gradient(#b8173f 0 51.4286deg,#16141b 51.4286deg 102.8571deg,#b8173f 102.8571deg 154.2857deg,#16141b 154.2857deg 205.7143deg,
        #5b2a8c 205.7143deg 257.1429deg,#8e2a6f 257.1429deg 308.5714deg,#2e2a68 308.5714deg 360deg)!important}

    /* crisp gold dividers + inner track near the rim */
    ${W} .pn-r3-verdict-wheel:after{background:repeating-conic-gradient(from -.45deg,rgba(246,222,150,.95) 0 .9deg,transparent .9deg 120deg)!important;opacity:1!important;mix-blend-mode:normal!important}
    ${W} .pn-r3-wager-wheel:after{background:repeating-conic-gradient(from -.45deg,rgba(246,222,150,.95) 0 .9deg,transparent .9deg 51.428571deg)!important;opacity:1!important;mix-blend-mode:normal!important}
    ${W} .pn-r3-wheel:before{background:radial-gradient(closest-side,transparent calc(100% - 15px),rgba(0,0,0,.5) calc(100% - 14px),rgba(0,0,0,.12) 100%)!important;mix-blend-mode:normal!important;opacity:1!important}

    /* gloss sits on top and does not spin */
    ${W} .pn-rw-gloss{position:absolute;inset:0;border-radius:50%;pointer-events:none;z-index:7;
      background:radial-gradient(ellipse 70% 46% at 32% 16%,rgba(255,255,255,.17),transparent 62%),conic-gradient(from 210deg,transparent,rgba(255,255,255,.05) 26deg,transparent 60deg)}

    /* labels */
    ${W} .pn-r3-verdict-wheel .pn-r3-wheel-label,${W} .pn-r3-wager-wheel .pn-r3-wheel-label{color:#fff6e0!important;font-weight:800!important;text-transform:uppercase!important;
      text-shadow:0 1px 2px rgba(0,0,0,.95),0 0 6px rgba(0,0,0,.7)!important;border-radius:999px}
    ${W} .pn-r3-verdict-wheel .pn-r3-wheel-label{font-size:10px!important;font-size:max(9px,3.5cqw)!important;letter-spacing:.06em!important}
    ${W} .pn-r3-wager-wheel .pn-r3-wheel-label{font-size:8px!important;font-size:max(8px,2.9cqw)!important;letter-spacing:.03em!important}
    ${W} .pn-r3-wheel-label.pn-rw-win{width:auto!important;max-width:none!important;padding:4px 8px!important;color:#241606!important;text-shadow:none!important;
      background:linear-gradient(180deg,#ffeeb8,#e2b457)!important;box-shadow:0 0 0 1px #8a6126,0 0 16px rgba(255,214,120,.75),0 3px 8px rgba(0,0,0,.5)}

    /* hub: metallic dome (spins with the wheel, so it carries no lettering) */
    ${W} .pn-r3-core{width:19cqw!important;height:19cqw!important;min-width:48px;min-height:48px;font-size:0!important;color:transparent!important;border:2px solid #f2d78a!important;
      background:radial-gradient(circle at 34% 28%,#fff3c9 0,#e7be68 22%,#a57426 56%,#3e2708 100%)!important;
      box-shadow:0 0 0 5px rgba(18,10,3,.6),0 5px 14px rgba(0,0,0,.65),inset 0 -5px 9px rgba(0,0,0,.4),inset 0 2px 3px rgba(255,255,255,.5)!important}
    ${W} .pn-r3-core:before{content:""!important;position:absolute;inset:16%;border-radius:50%;z-index:-1;opacity:1!important;
      background:repeating-conic-gradient(rgba(60,36,8,.38) 0 8deg,transparent 8deg 45deg),radial-gradient(circle,rgba(255,255,255,.4),transparent 62%)!important}
    ${W} .pn-r3-core:after{content:""!important;position:absolute;left:50%!important;top:50%!important;width:22%;height:22%;border-radius:50%;transform:translate(-50%,-50%);
      background:radial-gradient(circle at 35% 30%,#fff8dc,#d8a948 60%,#6a4716)!important;box-shadow:0 1px 3px rgba(0,0,0,.6)!important}
    ${W} .pn-r3-core{z-index:6}
    ${W} .pn-r3-wheel-shell[data-rw-land] .pn-r3-core{animation:pnrwHub 1s ease-out 1}

    /* pointer: gold pennant with a ruby, flicks on each slice */
    ${W} .pn-r3-pointer{border:0!important;width:30px!important;height:44px!important;top:-26px!important;left:50%!important;z-index:9!important;filter:none!important;
      background:linear-gradient(90deg,#6a4716,#f6e3a6 42%,#c69a42 62%,#5a3b10)!important;
      clip-path:polygon(50% 100%,3% 36%,20% 0,80% 0,97% 36%)!important;
      transform:translateX(-50%) rotate(var(--rw-flick,0deg))!important;transform-origin:50% 14%}
    ${W} .pn-r3-pointer:before{content:none!important;display:none!important}
    ${W} .pn-r3-pointer:after{content:""!important;position:absolute!important;left:50%!important;top:8px!important;width:9px!important;height:9px!important;margin-left:-4.5px;border-radius:50%!important;
      background:radial-gradient(circle at 35% 30%,#ffb0bd,#d4163c 55%,#650720)!important;box-shadow:none!important;animation:none!important}

    /* landing: dim the rest, light the winner */
    ${W} .pn-r3-wheel .pn-rw-dim{position:absolute;inset:0;border-radius:50%;pointer-events:none;z-index:3;
      background:
        conic-gradient(transparent 0 var(--ws,0deg),rgba(255,226,150,.14) var(--ws,0deg) var(--we,0deg),transparent var(--we,0deg) 360deg),
        conic-gradient(rgba(9,5,13,.68) 0 var(--ws,0deg),transparent var(--ws,0deg) var(--we,0deg),rgba(9,5,13,.68) var(--we,0deg) 360deg)}
    ${W} .pn-r3-wheel-shell[data-rw-land] .pn-rw-dim{animation:pnrwFade .8s ease-out both}
    ${W} .pn-r3-wheel-shell[data-rw-land] .pn-rw-win{animation:pnrwWin .9s cubic-bezier(.2,1.5,.3,1) both}

    @keyframes pnrwTwinkle{0%,100%{opacity:.78}50%{opacity:1}}
    @keyframes pnrwChase{0%{transform:rotate(0)}50%{transform:rotate(7.5deg)}100%{transform:rotate(0)}}
    @keyframes pnrwGlow{0%{filter:brightness(2.1) saturate(1.3)}100%{filter:none}}
    @keyframes pnrwHub{0%{box-shadow:0 0 0 5px rgba(18,10,3,.6),0 0 34px 8px rgba(255,214,120,.9)}100%{box-shadow:0 0 0 5px rgba(18,10,3,.6),0 5px 14px rgba(0,0,0,.65),inset 0 -5px 9px rgba(0,0,0,.4),inset 0 2px 3px rgba(255,255,255,.5)}}
    @keyframes pnrwFade{from{opacity:0}to{opacity:1}}
    @keyframes pnrwWin{0%{scale:.6;opacity:.2}60%{scale:1.16;opacity:1}100%{scale:1;opacity:1}}

    @media (prefers-reduced-motion: reduce){
      ${W} .pn-r3-wheel-shell:after,${W} .pn-r3-wheel-shell[data-rw-spin]:after,${W} .pn-r3-wheel-shell[data-rw-land]:after{animation:none!important}
      ${W} .pn-r3-wheel-shell[data-rw-land] .pn-rw-win,${W} .pn-r3-wheel-shell[data-rw-land] .pn-rw-dim,${W} .pn-r3-wheel-shell[data-rw-land] .pn-r3-core{animation:none!important}
    }
  `;
  document.head.appendChild(style);

  globalThis.PN_ROULETTE_WHEEL_V2 = {__v2:true, spinMs:SPIN_MS, turns:TURNS};
})();
