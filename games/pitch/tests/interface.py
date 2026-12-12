"""Exercise the home screen, input persistence and real multi-touch in Chromium."""
from playwright.sync_api import sync_playwright, expect

URL = "http://127.0.0.1:8030/games/pitch/"
errors = []

def check_page(browser, width, height, mobile):
    page = browser.new_page(viewport={"width": width, "height": height},
                            has_touch=mobile, reduced_motion="reduce")
    page.set_default_timeout(5000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda e: errors.append(e.text) if e.type == "error" else None)
    page.goto(URL)
    page.evaluate("document.fonts.ready")
    page.screenshot(path=f"docs/home-{width}.png")
    assert page.evaluate("document.querySelector('#home').scrollWidth<=innerWidth")
    assert page.locator("#online").count()==0
    assert page.evaluate("getComputedStyle(document.querySelector('.night')).backgroundImage.includes('stadium')")
    page.click("#prevSize")
    expect(page.locator("#quickSize")).to_have_text("11v11")
    page.keyboard.press("ArrowRight")
    expect(page.locator("#quickSize")).to_have_text("1v1")
    page.keyboard.press("a")
    page.keyboard.press("Enter")
    page.click("#score")
    expect(page.locator("#summary")).to_contain_text("11 × 11")
    page.click("#report button")
    page.click("#homeButton")
    page.click("#audioToggle")
    expect(page.locator("#audioToggle")).to_have_attribute("aria-pressed","false")
    page.click('[data-panel="guide"]')
    page.click("#guide [data-close]")
    page.click('#home [data-panel="preferences"]')
    page.fill("#nickname", "Deniz")
    page.select_option("#zoom", "1.2")
    page.select_option("#classic", "classic")
    page.select_option("#resolution", "1")
    page.click("#preferences summary >> nth=0")
    page.check("#swap")
    page.locator("#stickY").press("End")
    page.click("#preferences summary >> nth=1")
    page.click('[data-action="KeyR"]')
    page.keyboard.press("z")
    page.click("#preferences [data-close]")
    page.reload()
    page.click('[data-mode="practice"]')
    expect(page.locator("#red")).to_have_text("Deniz")
    expect(page.locator("#reset")).to_be_visible()
    if mobile:
        pad = page.locator("#pad").bounding_box()
        kick = page.locator("#kick").bounding_box()
        assert pad["x"] > kick["x"] and pad["y"] < kick["y"]
        session = page.context.new_cdp_session(page)
        touches = [{"x": pad["x"] + pad["width"]*.9, "y": pad["y"] + pad["height"]/2, "id":1},
                   {"x": kick["x"] + 24, "y":kick["y"] + 24, "id":2}]
        session.send("Input.dispatchTouchEvent", {"type":"touchStart","touchPoints":touches})
        expect(page.locator("#pad i")).not_to_have_css("transform","none")
        page.wait_for_timeout(450)
        session.send("Input.dispatchTouchEvent", {"type":"touchEnd","touchPoints":[]})
        expect(page.locator("#pad i")).to_have_css("transform","none")
    else:
        expect(page.locator("#help")).to_contain_text("Z")
        page.keyboard.down("d")
        page.wait_for_timeout(400)
        page.keyboard.up("d")
        page.keyboard.press("z")
    page.keyboard.press("Tab")
    expect(page.locator("#report")).to_be_visible()
    page.click("#report button")
    page.click("#homeButton")
    page.click("#resume")
    page.click("#menu")
    page.click('footer [data-panel="preferences"]')
    expect(page.locator("#zoom")).to_have_value("1.2")
    expect(page.locator("#classic")).to_have_value("classic")
    page.click("#defaults")
    expect(page.locator("#zoom")).to_have_value("1")
    page.click("#preferences [data-close]")
    page.click("#homeButton")
    for mode in ("local", "cpu", "watch"):
        page.click(f'[data-mode="{mode}"]')
        expect(page.locator("#mode")).to_have_value(mode)
        page.click("#close")
    page.click('[data-mode="penalty"]')
    expect(page.locator("#series")).to_be_visible()
    page.close()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    for view in [(1280,720,False),(844,390,True),(390,844,True)]:
        check_page(browser,*view)
        print("Passed",view)
    assert not errors,errors
