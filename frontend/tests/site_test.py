"""Drive every tool in a real browser: python tests/site_test.py [screenshot folder]

React and Laravel must be running. Set SITE to test another address, such as the built site.

Needs `pip install playwright` and Chrome (set CHROME to its path) or `playwright install chromium`.
"""
import asyncio, json, os, pathlib, sys
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
TOOLS = ["risk-map", "drought", "research", "flood-access", "flood-mapper", "flood-impact"]
failures = []


def check(name, ok, detail=""):
    print("ok  " if ok else "FAIL", name, detail)
    if not ok:
        failures.append(name)


async def main():
    url = os.environ.get("SITE", "http://localhost:8137") + "/"
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=os.environ.get("CHROME"), args=["--no-sandbox"])

        async def open_page(tool, width=1280, init=None):
            page = await browser.new_page(viewport={"width": width, "height": 900})
            page.on("pageerror", lambda e: check(f"{tool} script error", False, str(e)))
            await page.route("**/*fonts.g*/**", lambda r: r.abort())
            if init:
                await page.add_init_script(init)
            await page.goto(f"{url}#{tool}")
            await page.wait_for_timeout(3000)
            return page

        async def layout(tool, width):
            page = await open_page(tool, width)
            wide = await page.evaluate("document.documentElement.scrollWidth")
            check(f"{tool} fits {width}px", wide <= width, f"{wide}px")
            if SHOTS:
                await page.screenshot(path=f"{SHOTS}/{tool}-{width}.png", full_page=True)
            await page.close()

        async def risk_map():
            page = await open_page("risk-map")
            check("risk map top score", "8.9" in await page.inner_text("#card"))
            await page.select_option("#prov", "Takeo")
            check("risk map province filter", "Takeo" in await page.inner_text("#ln"))

        async def drought():
            page = await open_page("drought")
            check("drought latest month", "12 alert" in await page.inner_text("#sum"), await page.inner_text("#sum"))
            await page.click('#cal rect[data-i="387"]')
            check("drought pick a month", "Apr 2016: 25 severe" in await page.inner_text("#sum"))

        async def research():
            fake = """window.claude={use:async()=>async(q,o)=>({text:'Floods <img src=x> spread illness [1][2, 3]. No [99].',truncated:false})}"""
            page = await open_page("research", init=fake)
            await page.click("#ask")
            await page.wait_for_timeout(300)
            html = await page.inner_html("#ans")
            check("research answer is escaped", "&lt;img" in html and "<img" not in html)
            check("research citations link", html.count('href="#s') == 3)

        async def flood_access():
            page = await open_page("flood-access")
            check("flood access top district", "Kien Svay" in await page.inner_text("#top tr:first-child"))
            check("flood access schools", await page.locator(".over circle").count() == 1761)

        async def flood_mapper():
            page = await open_page("flood-mapper")
            for tile in json.loads((ROOT / "data/flood-mapper/model.json").read_text())["tiles"]:
                await page.click(f'[data-i="{tile["id"]}"]')
                # The picture may still be loading, so give the right counts up to 10 seconds to appear.
                for _ in range(50):
                    await page.wait_for_timeout(200)
                    got = [int(x) for x in (await page.get_attribute("#cv", "data-counts") or "0,0,0,0").split(",")]
                    gap = max(abs(a - b) for a, b in zip(got, tile["conf"]))
                    if gap <= 10:
                        break
                check(f"flood mapper tile {tile['id']} matches Python", gap <= 10, f"largest gap {gap} pixels")

        async def flood_impact():
            page = await open_page("flood-impact")
            await page.click("[data-m=year]")
            await page.select_option("#yr", "2013")
            check("flood impact replay", "18 provinces" in await page.inner_text("#lh"))

        async def moving_between_tools():
            page = await open_page("home")
            check("home lists six tools", await page.locator("#list a").count() == 6)
            for tool in TOOLS:
                await page.click(f'#nav a[href="#{tool}"]')
                await page.wait_for_timeout(1500)
                check(f"menu opens {tool}", await page.locator("#view h1").count() == 1)
            await page.click('#nav a[href="#drought"]')
            await page.click("#prev")
            await page.click('#nav a[href="#risk-map"]')
            await page.click('#nav a[href="#drought"]')
            check("settings survive moving away", "Nov 2026" in await page.inner_text("#sum"))

        await asyncio.gather(risk_map(), drought(), research(), flood_access(), flood_mapper(), flood_impact())
        await moving_between_tools()
        for width in (1280, 390):
            await asyncio.gather(*[layout(t, width) for t in ["home", *TOOLS]])
        await browser.close()
    print(f"{len(failures)} failed" if failures else "all passed")
    sys.exit(bool(failures))


asyncio.run(main())
