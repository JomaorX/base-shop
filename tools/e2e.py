"""Compra de prueba de punta a punta. Uso: python3 e2e.py [nif]  (con nif pide factura completa)"""
import asyncio, sys
from playwright.async_api import async_playwright

B = "http://localhost:8000/es"
S = "/home/claude/tienda/tools/shots/"
NIF = sys.argv[1] if len(sys.argv) > 1 else None

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width": 1366, "height": 900})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(f"{B}/producto/clasico-39/?esfera=Gris%20pizarra", wait_until="networkidle")
        await pg.wait_for_timeout(1500)
        await pg.check("input[type=checkbox]")
        await pg.fill("input[placeholder^='Por ejemplo']", "Para Ana 14.02.27")
        await pg.click("button:has-text('Añadir a la cesta')")
        await pg.wait_for_selector("text=Tramitar pedido", timeout=10000)
        await pg.click("text=Tramitar pedido")
        await pg.wait_for_selector("text=1. Envío", timeout=15000)
        f = lambda n: f"input[name='{n}']"
        await pg.fill(f("shipping.firstName"), "Ana")
        await pg.fill(f("shipping.lastName"), "García López")
        await pg.fill(f("shipping.address"), "Calle Mayor 1, 2º B")
        await pg.fill(f("shipping.postalCode"), "28013")
        await pg.fill(f("shipping.city"), "Madrid")
        await pg.fill(f("email"), "ana@ejemplo.com")
        await pg.fill(f("phone"), "600123123")
        if NIF:
            await pg.check(f("quiereFactura"))
            await pg.fill(f("facturaNombre"), "Relojería Ejemplo SL")
            await pg.fill(f("facturaNif"), "123")
            await pg.click("button:has-text('Continuar')")
            await pg.wait_for_timeout(500)
            print("NIF erróneo rechazado:", await pg.locator("text=Ese NIF no parece correcto").count() > 0)
            await pg.fill(f("facturaNif"), NIF)
            await pg.screenshot(path=S + "e2e-nif.png", full_page=True)
        await pg.click("button:has-text('Continuar')")
        await pg.wait_for_selector("text=Continuar al pago", timeout=15000)
        await pg.wait_for_timeout(800)
        await pg.click("button:has-text('Continuar al pago')")
        await pg.wait_for_selector("button:has-text('Pagar y confirmar')", timeout=15000)
        await pg.wait_for_timeout(1200)
        await pg.click("button:has-text('Pagar y confirmar')")
        await pg.wait_for_url("**/pedido/confirmado**", timeout=20000)
        await pg.wait_for_selector("text=Descargar factura", timeout=15000)
        enlace = await pg.get_attribute("a:has-text('Descargar factura')", "href")
        print("enlace factura:", enlace)
        await pg.screenshot(path=S + "e2e-confirmado.png", full_page=True)
        print("errores JS:", errs[:5])
        await b.close()

asyncio.run(main())
