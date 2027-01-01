"""Drive the 31 project prototypes in a real browser: python tests/projects_test.py [screenshot folder]

Same needs as site_test.py, and the Vite address, because it imports the tools one by one.
It adds a few records and removes them again, so point Laravel at a test database. The live forecast is replaced by a refusal, so the test needs no connection.
"""
import asyncio, os, pathlib, re, sys
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
IDS = re.findall(r"^    \['([a-z-]+)', \d+,", (ROOT / "src/lib/projects.js").read_text("utf-8"), re.M)
BROKEN = re.compile(r"\b(NaN|undefined|Infinity|null|\[object)\b")
failures = []


def check(name, ok, detail=""):
    if not ok:
        failures.append(name)
        print("FAIL", name, detail)


# Moves every slider, number and list to its ends, and reports any broken value that appears.
SWEEP = """async () => {
  const bad = [], root = document.querySelector('#view'), seen = () => {
    const m = root.innerText.match(/\\b(NaN|undefined|Infinity|null)\\b.{0,40}/) || [...root.querySelectorAll('svg *, .row i')].map(e => e.outerHTML).join('').match(/.{0,60}(NaN|undefined|Infinity).{0,20}/);
    return m && m[0];
  };
  const fire = (e) => { e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); };
  for (const el of root.querySelectorAll('.alt input[type=range], .alt input[type=number], .alt select')) {
    if (el.id === 'src' || !el.isConnected) continue;
    const old = el.value;
    const tries = el.tagName === 'SELECT' ? [el.options[0]?.value, el.options[el.options.length - 1]?.value] : el.type === 'number' ? [el.min, '', '7'] : [el.min, el.max];
    for (const v of tries) {
      if (v == null) continue;
      el.value = v; fire(el);
      const b = seen(); if (b) bad.push(`${el.id || el.name}=${v}: ${b}`);
    }
    el.value = old; fire(el);
    await new Promise(r => setTimeout(r));
  }
  return bad;
}"""

# Known answers for the calculations, worked out by hand or from published tables.
LOGIC = """async () => {
  const m = (p) => import(new URL('/src/' + p, location.href).href), out = [];
  const is = (n, a, b, tol = 0) => out.push([n, Math.abs(a - b) <= tol, `${a} against ${b}`]);
  const P = await m('lib/proto.js');
  is('heat index 32.2 C, 70% (NWS 106 F)', P.heatIndex(32.22, 70), 41.1, 0.6);
  is('distance of one degree of latitude', P.km([105, 12], [105, 13]), 111.2, 0.3);
  const W = await m('tools/worker-heat/tool.js');
  is('wet bulb at 20 C, 50% (Stull 13.7)', P.wetBulb(20, 50), 13.7, 0.05);
  is('sunrise is cooler than noon', P.wbgt(28, 80, 0) < P.wbgt(28, 80, 1), 1);
  is('cool hour needs no rest', W.workMinutes(24, 300, true), 60);
  is('extreme hour stops work', W.workMinutes(36, 415, false), 0);
  const L = await m('tools/livestock/tool.js');
  is('THI at 100% humidity is Fahrenheit', L.thi(30, 100), 86, 0.01);
  const T = await m('tools/typhoon/tool.js');
  is('wind peaks at the radius of maximum wind', T.windAt(100, 40), 100, 0.01);
  const R = await m('tools/riverbank/tool.js');
  is('bank speed', R.trend([{date: '2025-01-01', dist: 30}, {date: '2026-01-01', dist: 24}]), 6, 0.05);
  const H = await m('tools/harvest/tool.js');
  is('regression recovers 2 + 3x - y', H.fit([[1, 0], [2, 1], [3, 5], [4, 2]], [5, 7, 6, 12])([10, 4]), 28, 1e-6);
  const D = await m('tools/dam-flow/tool.js');
  is('10 km3 held back in August', D.change(30000, 7, 10, 0), 29060, 0.01);
  const X = await m('tools/displacement/tool.js');
  const a = X.assign([104, 12], 120, [[104.5, 12, '', '', 100], [104.1, 12, '', '', 50]]);
  is('nearest site fills first', a.out[0].n, 50); is('rest go on', a.out[1].n, 70); is('nobody left', a.left, 0);
  const Pl = await m('tools/planner/tool.js'), c = Pl.choose({flood: 9, drought: 1, wind: 1, heat: 1, water: 1}, 30000);
  is('plan stays in budget', c.plan.reduce((s, f) => s + f[1], 0) + c.cash, 30000); is('flood risk falls', c.left.flood < 9, 1);
  const A = await m('tools/assistant/tool.js');
  for (const [q, id] of [['I hear thunder', 'lightning'], ['ឮផ្គរលាន់', 'lightning'], ['ទឹកជំនន់', 'flood'], ['my child has diarrhoea', 'health'], ['ភ្លើងឆេះផ្ទះ', 'fire']]) is(`assistant: ${q}`, A.find(q)?.id === id, 1, 0);
  is('assistant refuses other questions', A.find('who won the football') === null, 1);
  const Z = await m('tools/disease/tool.js');
  is('unusual week', Z.unusual(12, [3, 4, 2, 5, 3, 4]).high, 1); is('usual week', Z.unusual(5, [3, 4, 2, 5, 3, 4]).high, 0);
  const Po = await m('tools/pond/tool.js'), day = {rain: Array(50).fill(0), et0: Array(50).fill(0)};
  is('pond with 100 m3 and 4 m3 a day', Po.run(day, 0, {area: 100, depth: 1, full: 100, catch: 0, runoff: 0, seep: 0, people: 100, litres: 40, cows: 0}).dry, 23);
  const TC = await m('tools/trash-collection/tool.js'), tp = TC.plan({made: 767, taken: 123, target: 60, load: 5, trips: 2, cost: 25});
  is('Prey Veng to 60% needs 337.2 t more', tp.extra, 337.2, 1e-6); is('and 34 trucks', tp.trucks, 34); is('a met target needs nothing', TC.plan({made: 100, taken: 90, target: 60, load: 5, trips: 2, cost: 25}).trucks, 0);
  const TF = await m('tools/trash-flood/tool.js'), ex = TF.exposed({'0101': [100, 20, 40], '0102': [300, 60, null], '0201': [50, null, 5]}, 1);
  is('districts add up to a province', ex.KH01.wet / ex.KH01.people, 0.2, 1e-9); is('a province with no figure is left out', ex.KH02 === undefined, true); is('no flood means no overlap', TF.overlap(600, 0, 600, 70), 0);
  const Co = (await m('tools/trash-compost/tool.js')).compost({tonnes: 365, food: 71, caught: 30, yields: 30, price: 60, cost: 20});
  is('compost input', Co.input, 77.745, 1e-6); is('break-even price', Co.even, 66.667, 0.01); is('sold under break-even loses money', Co.profit < 0, true);
  is('methane to CO2', (await m('tools/trash-methane/tool.js')).co2e(10), 270);
  const B = (await m('tools/trash-bins/tool.js')).share([{people: 1000, carts: 1}, {people: 900, carts: 0}, {people: 100, carts: 1}], 3);
  is('carts go to the most crowded', B.map(k => k.add).join() === '1,2,0', true);
  is('bridge count scaled to the river', (await m('tools/river-plastic/tool.js')).flux({items: 4, minutes: 10, watched: 15, width: 900}), 1440, 1e-9);
  return out;
}"""


async def main():
    url = os.environ.get("SITE", "http://localhost:8137") + "/"
    check("31 projects listed", len(IDS) == 31, str(len(IDS)))
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=os.environ.get("CHROME"), args=["--no-sandbox"])
        gate = asyncio.Semaphore(4)

        async def open_page(tool, width):
            context = await browser.new_context(viewport={"width": width, "height": 900})
            page = await context.new_page()
            page.on("pageerror", lambda e: check(f"{tool} script error", False, str(e)))
            page.on("console", lambda m: m.type == "error" and "open-meteo" not in m.text and "ERR_FAILED" not in m.text and "500" not in m.text and not (tool == "reporting" and "409" in m.text) and check(f"{tool} console error", False, m.text))
            page.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
            await page.route("**/*fonts.g*/**", lambda r: r.abort())
            await page.route("**/*open-meteo.com/v1/**", lambda r: r.abort())
            await page.goto(f"{url}#{tool}")
            await page.wait_for_selector("#view h1")
            await page.wait_for_load_state("networkidle")
            await page.wait_for_timeout(500)
            return context, page

        async def tool(id, width):
            async with gate:
                context, page = await open_page(id, width)
                text = await page.inner_text("#view")
                check(f"{id} loads its data", "did not load" not in text and len(text) > 600)
                check(f"{id} has no broken values", not BROKEN.search(text), str(BROKEN.search(text)))
                wide = await page.evaluate("document.documentElement.scrollWidth")
                check(f"{id} fits {width}px", wide <= width, f"{wide}px")
                if SHOTS:
                    await page.screenshot(path=f"{SHOTS}/{id}-{width}.png", full_page=True)
                if width > 1000:
                    bad = await page.evaluate(SWEEP)
                    check(f"{id} survives every control", not bad, "; ".join(bad[:4]))
                    if await page.locator("#src").count():
                        await page.select_option("#src", "live")
                        await page.wait_for_timeout(300)
                        check(f"{id} says the forecast failed", "did not load, so this is still" in await page.inner_text("#view"))
                await context.close()

        async def reporting():
            context, page = await open_page("reporting", 1280)
            before = int((await page.inner_text("#tot h2")).split()[0])
            await page.select_option("[name=type]", "fire")
            await page.fill("[name=houses]", "10")
            await page.click("#f button:not([data-a])")
            await page.wait_for_selector("#dup .note")
            check("new report is saved", "saved as a new event" in await page.inner_text("#dup"), await page.inner_text("#dup"))
            await page.fill("[name=houses]", "14")
            await page.click("#f button:not([data-a])")
            await page.wait_for_selector("[data-a=merge]")
            await page.click("[data-a=merge]")
            await page.wait_for_function("document.querySelector('#dup').innerText.includes('updated')")
            check("double report is not counted twice", (await page.inner_text("#tot h2")).startswith(f"{before + 1} event"))
            other, second = await open_page("reporting", 1280)
            check("another browser sees the report", (await second.inner_text("#tot h2")).startswith(f"{before + 1} event"))
            check("another browser cannot remove it", await second.is_disabled("#clear"))
            await other.close()
            await page.click("#clear")
            await page.wait_for_function(f"document.querySelector('#tot h2').innerText.startsWith('{before} event')")
            await context.close()

        async def database_down():
            context, page = await open_page("projects", 1280)
            await page.route("**/api/records/**", lambda r: r.fulfill(status=500, body="{}"))
            await page.evaluate("location.hash = 'riverbank'")
            await page.wait_for_selector("[role=alert]")
            check("a stopped database is explained", "MySQL" in await page.inner_text("[role=alert]"))
            await page.fill("[name=site]", "Lost house")
            await page.click("#f button")
            await page.wait_for_timeout(500)
            check("an unsaved entry is not shown as saved", "not saved" in await page.inner_text("[role=alert]") and "Lost house" not in await page.inner_text("#sites"))
            await context.close()

        async def forms_escape():
            context, page = await open_page("riverbank", 1280)
            await page.fill("[name=site]", "<img src=x onerror=alert(1)>")
            await page.click("#f button")
            await page.wait_for_selector("#clear:not([hidden])")
            check("typed text is escaped", await page.locator("#sites img").count() == 0 and "<img" in await page.inner_text("#sites"))
            await page.click("#clear")
            await page.wait_for_selector("#clear", state="hidden")
            await context.close()

        async def plastic():
            context, page = await open_page("river-plastic", 1280)
            await page.fill("[name=bridge]", "<b>Test bridge</b>")
            await page.fill("#items", "10")
            await page.fill("#width", "5")
            await page.click("#f button")
            check("a river narrower than the watched water is refused", await page.is_visible("#msg"))
            await page.fill("#width", "150")
            await page.click("#f button")
            await page.wait_for_selector("#clear:not([hidden])")
            check("count is scaled up and escaped", "600 an hour" in await page.inner_text("#log") and await page.locator("#log b").count() == 0)
            await page.click("#clear")
            await page.wait_for_selector("#clear", state="hidden")
            await context.close()

        async def logic():
            context, page = await open_page("projects", 1280)
            check("index links to 31", await page.locator("#view .list a").count() == 31)
            for name, ok, detail in await page.evaluate(LOGIC):
                check(name, ok, detail)
            await context.close()

        await asyncio.gather(logic(), plastic(), reporting(), forms_escape(), database_down(), *[tool(i, w) for i in IDS for w in (1280, 390)])
        await browser.close()
    print(f"{len(failures)} failed" if failures else "all 31 projects passed")
    sys.exit(bool(failures))


asyncio.run(main())
