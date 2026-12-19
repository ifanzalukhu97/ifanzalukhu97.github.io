/* Zoom screenshot: klik screenshot (atau tekan Z) → tampil full layar. Klik / Esc / Z lagi → tutup. */
(function () {
  "use strict";
  if (/[?&](presenter|embed)/.test(location.search)) return;
  const box = document.createElement("div");
  box.id = "zoom";
  document.body.appendChild(box);
  const close = () => { box.classList.remove("show"); box.innerHTML = ""; };
  const open = (src) => { if (!src) return; box.innerHTML = `<img src="${src}" alt="">`; box.classList.add("show"); };
  function visibleShot() {
    const slide = document.querySelector(".slide.active");
    if (!slide) return null;
    const imgs = Array.from(slide.querySelectorAll(".shot-frame .illu img, .phone .illu img"));
    const shown = imgs.filter((im) => {
      const il = im.closest(".illu"), fr = im.closest(".shot-frame") || im.closest(".article-card");
      const hidden = (el) => el && (el.classList.contains("off") || (el.hasAttribute("data-step") && !el.classList.contains("on")));
      return !hidden(il) && !hidden(fr);
    });
    return shown.length ? shown[shown.length - 1].src : null;
  }
  document.getElementById("stage").addEventListener("click", (e) => {
    const fr = e.target.closest(".shot-frame, .phone");
    if (!fr) return;
    e.stopPropagation();
    const imgs = Array.from(fr.querySelectorAll(".illu img")).filter((im) => !im.closest(".illu").classList.contains("off") && (!im.closest(".illu").hasAttribute("data-step") || im.closest(".illu").classList.contains("on")));
    open(imgs.length ? imgs[imgs.length - 1].src : null);
  }, true);
  box.addEventListener("click", close);
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (box.classList.contains("show")) {
      if (e.key === "Escape" || e.key === "z" || e.key === "Z") { close(); e.preventDefault(); e.stopImmediatePropagation(); }
      return;
    }
    if (e.key === "z" || e.key === "Z") { open(visibleShot()); e.preventDefault(); }
  }, true);
})();
