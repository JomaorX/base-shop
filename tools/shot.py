import sys, asyncio
from playwright.async_api import async_playwright

async def main():
    urls = sys.argv[1:]
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        for spec in urls:
            name, url, w = spec.split("|")
            pg = await b.new_page(viewport={"width": int(w), "height": 900})
            msgs = []
            pg.on("console", lambda m: msgs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
            pg.on("pageerror", lambda e: msgs.append(f"pageerror: {e}"))
            await pg.goto(url, wait_until="networkidle")
            await pg.wait_for_timeout(800)
            # Recorre la página para que carguen las imágenes diferidas.
            await pg.evaluate("""async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } window.scrollTo(0, 0); }""")
            await pg.wait_for_timeout(600)
            # Muestra los bloques con animación de entrada (no se ven sin hacer scroll).
            await pg.evaluate("document.querySelectorAll('.aparece').forEach(e => e.classList.add('visto'))")
            await pg.wait_for_timeout(900)
            await pg.screenshot(path=f"/home/claude/tienda/tools/shots/{name}.png", full_page=True)
            print(name, "ok", *msgs[:6], sep="\n  ")
            await pg.close()
        await b.close()

asyncio.run(main())
