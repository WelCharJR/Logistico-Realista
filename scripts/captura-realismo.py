"""Captura de verificação da versão realista do pátio (Playwright + Chrome com SwiftShader).

Uso: com `npx vite --port 5176` rodando,
  python3 scripts/captura-realismo.py <pasta-de-saída> [nível]
Grava capturas, imprime os números de __site.stats() e todos os erros e avisos do console.
Faz: abertura e aproximação, 5 entradas e saídas de hangar e um arrasto de prédio.
O nível (padrao | alto | ultra) é forçado como escolha manual; o padrão é "alto".
"""
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "capturas")
LEVEL = sys.argv[2] if len(sys.argv) > 2 else "alto"
URL = "http://localhost:5176/?data=planta"
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
NOISE = ("GPU stall", "toNonIndexed", "favicon")

OUT.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    log = []
    page.on("pageerror", lambda e: log.append(f"pageerror: {e}"))
    page.on("console", lambda m: log.append(f"{m.type}: {m.text[:300]}") if m.type in ("error", "warning") else None)
    level = json.dumps({"level": LEVEL, "manual": True})
    page.add_init_script(f"localStorage.setItem('logistico:help-seen','1'); localStorage.setItem('logistico:qualidade', '{level}')")
    page.goto(URL)
    page.wait_for_timeout(15000)
    page.screenshot(path=str(OUT / "1-abertura.png"))
    print("abertura", page.evaluate("window.__site.stats()"))

    page.mouse.move(720, 450)
    for _ in range(5):
        page.mouse.wheel(0, -400)
        page.wait_for_timeout(300)
    page.wait_for_timeout(3000)
    page.screenshot(path=str(OUT / "2-perto.png"))

    # Arrasto de um prédio: centro do H-04 projetado na tela; durante o arrasto o GTAO pausa.
    pos = page.evaluate(
        """() => {
          const s = window.__site; const b = s.factory().buildings.find((x) => x.id === 'H-04');
          const v = s.camera.position.clone(); v.set(b.x, 2, b.z).project(s.camera);
          return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };
        }"""
    )
    page.mouse.move(pos["x"], pos["y"])
    page.mouse.down()
    page.mouse.move(pos["x"] + 20, pos["y"] + 10, steps=5)
    during = page.evaluate("window.__site.layer.isDragging()")
    page.keyboard.press("Escape")
    page.mouse.up()
    page.wait_for_timeout(500)
    after = page.evaluate("window.__site.layer.isDragging()")
    print("arrasto: durante", during, "depois", after)
    page.keyboard.press("Control+z")
    page.wait_for_timeout(500)
    page.screenshot(path=str(OUT / "2b-depois-do-arrasto.png"))

    # 5 entradas e saídas do hangar H-04.
    for i in range(5):
        if not page.get_by_role("button", name="Entrar").is_visible():
            page.get_by_text("H-04", exact=True).first.click()
            page.wait_for_timeout(800)
        page.get_by_role("button", name="Entrar").click()
        page.wait_for_timeout(4000)
        if i == 0:
            page.screenshot(path=str(OUT / "3-hangar.png"))
        page.get_by_title("Voltar ao pátio da fábrica").click()
        page.wait_for_timeout(4000)
    page.screenshot(path=str(OUT / "4-depois-dos-ciclos.png"))
    print("depois dos ciclos", page.evaluate("window.__site && window.__site.stats()"))

    shown = [line for line in log if not any(n in line for n in NOISE)]
    print("console:", len(shown))
    print("\n".join(shown[:30]))
    browser.close()
