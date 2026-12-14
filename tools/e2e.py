import asyncio
from playwright.async_api import async_playwright

B = "http://localhost:8000/es"
S = "/home/claude/tienda/tools/shots/"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width": 1366, "height": 900})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(f"{B}/producto/forja-01/", wait_until="networkidle")
        await pg.click("text=Acero martillada")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=S + "e2e-variante.png")
        await pg.click("text=Negra martillada")
        await pg.check("input[type=checkbox]")
        await pg.fill("input[placeholder^='Por ejemplo']", "Para Ana 14.02.27")
        await pg.click("button:has-text('Añadir a la cesta')")
        await pg.wait_for_selector("text=Tramitar pedido", timeout=10000)
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=S + "e2e-cesta.png")
        await pg.click("text=Tramitar pedido")
        await pg.wait_for_selector("text=1. Envío", timeout=15000)
        f = lambda n: f"input[name='{n}']"
        await pg.fill(f("shipping.firstName"), "Ana")
        await pg.fill(f("shipping.lastName"), "García López")
        await pg.fill(f("shipping.address"), "Calle Mayor 1, 2º B")
        await pg.fill(f("shipping.postalCode"), "38001")
        await pg.fill(f("shipping.city"), "Santa Cruz")
        await pg.fill(f("email"), "ana@ejemplo.com")
        await pg.fill(f("phone"), "600123123")
        await pg.click("button:has-text('Continuar')")
        await pg.wait_for_timeout(600)
        canarias = await pg.locator("text=solo enviamos a la Península").count()
        print("bloqueo Canarias:", canarias > 0)
        await pg.fill(f("shipping.postalCode"), "28013")
        await pg.fill(f("shipping.city"), "Madrid")
        await pg.click("button:has-text('Continuar')")
        await pg.wait_for_selector("text=Continuar al pago", timeout=15000)
        await pg.wait_for_timeout(800)
        await pg.screenshot(path=S + "e2e-entrega.png", full_page=True)
        await pg.click("button:has-text('Continuar al pago')")
        await pg.wait_for_selector("button:has-text('Pagar y confirmar')", timeout=15000)
        await pg.wait_for_timeout(1200)
        await pg.screenshot(path=S + "e2e-pago.png", full_page=True)
        await pg.click("button:has-text('Pagar y confirmar')")
        await pg.wait_for_url("**/pedido/confirmado**", timeout=20000)
        await pg.wait_for_timeout(800)
        await pg.screenshot(path=S + "e2e-confirmado.png", full_page=True)
        print("errores JS:", errs[:5])
        await b.close()

asyncio.run(main())
