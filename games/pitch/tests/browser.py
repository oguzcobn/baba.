"""Run against a static server serving the repository on port 8030."""
from playwright.sync_api import sync_playwright
from pathlib import Path
base = "http://127.0.0.1:8030/"
game = base + "games/pitch/"
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    for mobile in [False,True]:
        page = browser.new_page(viewport={"width":844 if mobile else 1280,"height":390 if mobile else 720},has_touch=mobile)
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("console",lambda e:errors.append(e.text) if e.type=="error" else None)
        page.goto(game)
        page.set_default_timeout(5000)
        page.click("#start")
        if mobile:
            page.locator("#kick").tap()
            pad=page.locator("#pad").bounding_box()
            page.mouse.move(pad['x']+pad['width']*.9,pad['y']+pad['height']/2)
            page.mouse.down()
            page.wait_for_timeout(600)
            page.mouse.up()
        else:
            page.keyboard.down("KeyD")
            page.keyboard.down("Space")
            page.wait_for_timeout(1250)
            page.keyboard.up("KeyD")
            page.keyboard.up("Space")
        page.screenshot(path="docs/mobile.png" if mobile else "docs/desktop.png")
        page.click("#menu")
        page.click("#options")
        page.select_option("#mode","local")
        page.select_option("#size","3")
        page.click("#new")
        page.wait_for_timeout(250)
        assert page.inner_text("#red")=="P1"
        page.close()
    assert not errors,errors
    page=browser.new_page()
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.add_init_script("sessionStorage.setItem('baba_ok','1')")
    page.goto(base+"#oyunlar",wait_until="domcontentloaded")
    page.set_default_timeout(10000)
    page.click('.lb-card[data-id="pitch"]')
    page.frame_locator('iframe[src*="games/pitch"]').locator('#start').click()
    assert page.url.endswith("#pitch")
    assert not errors,errors
    print("Desktop, mobile, local play and library passed")
    page.goto(game+'dist/')
    page.click('#start')
    page.wait_for_function("document.querySelector('time').textContent==='01:59'")
    page.goto(game+'index.html')
    page.evaluate("navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready).then(()=>true)")
    page.reload()
    page.wait_for_timeout(1200)
    page.context.set_offline(True)
    page.reload()
    page.click('#start')
    page.wait_for_function("document.querySelector('time').textContent==='01:59'")
    assert not errors,errors
    print("Vite build and cached offline replay passed")
