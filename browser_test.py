"""Run against a local HTTP server with Playwright and Chromium installed."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page(permissions=["clipboard-read","clipboard-write"])
    errors = []
    page.on("pageerror", lambda error: errors.append(error))
    page.goto(os.getenv("URL","http://localhost:8000"))
    page.wait_for_selector("article")
    assert page.inner_text("#count") == "600 companies"
    page.fill("#query", "zzzzzz")
    assert "No companies found" in page.inner_text("#results")
    page.get_by_role("button", name="Start over").click()
    assert page.inner_text("#count") == "600 companies"
    page.fill("#query", "U63241UP2023PTC10000X")
    assert "Close match" in page.inner_text("article")
    assert page.inner_text(".cin") == "U63241UP2023PTC100000"
    page.click("#reset")
    for width in (1280, 1024, 768, 390, 320):
        page.set_viewport_size({"width":width,"height":850})
        if os.getenv("SHOTS"):
            page.screenshot(path=f"/tmp/{width}.png")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.click("#next")
        assert page.inner_text("#range").startswith("16")
        page.click("#prev")
        page.fill("#query","Manthna Logistics")
        page.select_option("#state","Telangana")
        page.select_option("#status","Active")
        assert page.locator("article").count()==2
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.fill("#query","everline foodz")
        page.get_by_text("Clear filters").click()
        assert page.input_value("#query") == "everline foodz"
        assert "Quillon" in page.inner_text("article")
        page.click(".cin")
        page.wait_for_selector("#toast:not(:empty)")
        assert page.evaluate("navigator.clipboard.readText()")=="U91543WB1991PTC100411"
        page.fill("#query","a"*300)
        assert "too long" in page.inner_text("#results")
        page.click("#reset")
        page.click("#help")
        page.keyboard.press("Escape")
        page.keyboard.press("/")
        assert page.evaluate("document.activeElement.id")=="query"
        print(width,"passed")
    page.route("**/companies.csv",lambda route:route.abort())
    page.reload()
    page.wait_for_selector(".empty")
    page.unroute("**/companies.csv")
    page.click(".empty button")
    page.wait_for_selector("article")
    assert not errors,errors
    print("Load failure and retry passed")
