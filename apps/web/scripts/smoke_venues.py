"""타임머신 극장·야구장·안방극장 회귀 점검. Python Playwright와 Chromium 또는 WebKit을 사용한다.

python3 scripts/smoke_venues.py http://127.0.0.1:3419
python3 scripts/smoke_venues.py https://ailens.sedaily.ai --browser webkit --screenshots /tmp/venues
"""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def check(page, base: str, screenshots: Path | None):
    def topic(name, venue):
        response = page.goto(f"{base}/timemachine/topic/{name}", wait_until="domcontentloaded")
        assert response and response.ok, (name, response and response.status)
        expect(page.locator(f'main[data-venue="{venue}"]')).to_be_visible()
        print(name, page.locator("main h1").inner_text(), flush=True)

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    def view(name, width=390):
        page.set_viewport_size({"width": width, "height": 844})
        # CSS로 불러온 배경까지 확인해야 전광판만 나온 빈 장면을 놓치지 않는다.
        page.locator("main[data-venue]").evaluate("""async root => {
          const file = {park:'ballpark.webp',cinema:'cinema.webp',drama:'living-room.webp'}[root.dataset.venue];
          const art = [...root.querySelectorAll('div')].find(el =>
            getComputedStyle(el).backgroundImage.includes(file));
          if (!art) throw Error(file);
          const image = new Image();
          image.src = '/timemachine/' + file;
          await image.decode();
          if (root.dataset.venue === 'cinema') {
            await root.querySelector('button img').decode();
          }
          if (root.dataset.venue === 'drama') {
            const issue = root.querySelector('button img');
            if (issue) await issue.decode();
            else {
              image.src = '/timemachine/channels.webp';
              await image.decode();
            }
          }
        }""")
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        if screenshots:
            page.evaluate("document.fonts.ready")
            page.screenshot(path=str(screenshots / f"{name}.jpg"), type="jpeg", quality=91,
                            animations="disabled", full_page=True)

    topic("cur-drama", "drama")
    first = button("CH 01 1995")
    second = button("CH 02 2003")
    third = button("CH 03 2021")
    expect(first).to_have_attribute("aria-pressed", "true")
    view("drama")
    view("drama-wide", 1280)
    view("drama-small", 320)
    button("TV 전원").tap()
    expect(button("TV 전원")).to_have_attribute("aria-pressed", "false")
    button("TV 켜기").tap()
    button("이전 채널").tap()
    expect(third).to_have_attribute("aria-pressed", "true")
    view("drama-2021")
    button("다음 채널").tap()
    expect(first).to_have_attribute("aria-pressed", "true")
    second.tap()
    expect(second).to_have_attribute("aria-pressed", "true")
    view("drama-2003")
    button("그날 신문").click()
    for control, day in [(second, "2003-12-01"), (third, "2021-09-28"), (first, "1995-01-11")]:
        control.tap()
        expect(page.locator("main time")).to_have_attribute("datetime", day)
        expect(page.get_by_text("그날 기사", exact=True)).to_have_attribute(
            "href", "/timemachine/result#date=" + day
        )
        page.wait_for_function("document.querySelector('main[data-venue] img')?.naturalWidth > 0")
    view("drama-paper")
    button("서울경제 1면 펼치기").tap()
    expect(page.locator("dialog img")).to_have_attribute("alt", "1995.01.11 서울경제 1면")
    button("지면 닫기").click()
    button("드라마").click()
    button("다음 채널").press("ArrowRight")
    expect(second).to_have_attribute("aria-pressed", "true")
    button("지면 담기").click()
    expect(page.get_by_text("담았어요")).to_be_visible()

    topic("cur-movies", "cinema")
    page.wait_for_function("document.querySelector('main[data-venue] img')?.naturalWidth > 0")
    view("cinema")
    view("cinema-wide", 1280)
    view("cinema-small", 320)
    button("2004").click()
    button("1면 펼치기").click()
    page.wait_for_function("document.querySelector('dialog img')?.naturalWidth > 0")
    button("지면 확대").click()
    assert page.locator("dialog img").bounding_box()["width"] >= 1200
    page.keyboard.press("Escape")
    expect(page.locator("dialog")).to_have_count(0)
    button("지면 담기").click()
    expect(page.get_by_text("담았어요")).to_be_visible()
    button("다음 지면").click()
    expect(button("2006")).to_have_attribute("aria-pressed", "true")
    # WebKit에서는 포인터로 클릭해도 버튼에 키보드 포커스가 남지 않는다.
    button("다음 지면").press("ArrowLeft")
    expect(button("2004")).to_have_attribute("aria-pressed", "true")
    expect(page.get_by_text("담았어요")).to_be_visible()
    expect(page.get_by_text("그날 기사", exact=True)).to_have_attribute(
        "href", "/timemachine/result#date=2004-02-20"
    )

    page.get_by_role("link", name="야구장으로 가기").click()
    expect(page.locator('main[data-venue="park"]')).to_be_visible()
    view("ballpark")
    view("ballpark-wide", 1280)
    button("홈플레이트를 눌러 다음 지면 보기").click()
    button("2008.08.25 서울경제 1면 펼치기").click()
    button("지면 닫기").click()
    button("이어 보기").click()
    expect(button("2009")).to_have_attribute("aria-pressed", "true", timeout=9000)
    button("일시정지").click()
    button("2024").click()
    button("다음 지면").click()
    expect(button("1995")).to_have_attribute("aria-pressed", "true")

    for team in ["kia", "samsung", "doosan", "lg", "ssg", "hanwha", "lotte"]:
        topic("team-" + team, "park")
        if team == "lotte":
            expect(button("다음 지면")).to_have_count(0)
            expect(button("이어 보기")).to_have_count(0)
        else:
            expect(button("다음 지면")).to_be_visible()

    for name in ["cur-christmas", "cur-books"]:
        response = page.goto(f"{base}/timemachine/topic/{name}", wait_until="domcontentloaded")
        assert response and response.ok
        expect(page.locator("main h1").first).to_be_visible()
        expect(page.locator("main[data-venue]")).to_have_count(0)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("--browser", choices=["chromium", "webkit"], default="chromium")
    parser.add_argument("--screenshots", type=Path)
    args = parser.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = getattr(playwright, args.browser).launch()
        page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True,
                                reduced_motion="reduce" if args.browser == "webkit" else "no-preference")
        page.set_default_timeout(20000)
        check(page, args.url.rstrip("/"), args.screenshots)
        browser.close()
        print(args.browser, "PASS")
