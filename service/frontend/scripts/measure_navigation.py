"""로컬 운영용 빌드의 두 메뉴를 실브라우저에서 반복 측정한다. Python Playwright 필요.

python3 scripts/measure_navigation.py --base http://127.0.0.1:3342 --runs 5
출력은 클릭 이벤트부터 첫 피드백과 목적지 메뉴가 관찰된 프레임까지의 ms다.
브라우저가 실제로 그린 시점, 이미지 로딩 완료, 전체 방문의 INP와 구분한다.
"""
import argparse
import json

from playwright.sync_api import sync_playwright

# Playwright 호출 왕복 시간을 제외하고 같은 문서의 performance.now()로 잰다.
WATCH = """link => {
  const header = document.querySelector('.hdr-paper');
  const path = link.pathname;
  window.navResult = null;
  link.addEventListener('click', e => {
    const start = e.timeStamp;
    let feedback;
    function frame() {
      const elapsed = Math.round(performance.now() - start);
      if (link.querySelector('.hdr-pending') || location.pathname === path)
        feedback ??= elapsed;
      const menu = path === '/mylens'
        ? document.querySelector('#main-content > div')?.shadowRoot?.getElementById('livingNav')
        : document.querySelector('nav[aria-label="타임머신 메뉴"]');
      if (location.pathname === path && menu) {
        window.navResult = {path, feedback, ready: elapsed,
          sameHeader: header === document.querySelector('.hdr-paper')};
      } else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }, {once:true, capture:true});
}"""


def measure(browser, base, touch):
    context = browser.new_context(
        viewport={"width": 390 if touch else 1440, "height": 900},
        has_touch=touch, is_mobile=touch,
    )
    try:
        page = context.new_page()
        page.goto(base, wait_until="load")
        for path in ["/mylens", "/timemachine", "/mylens"]:
            if touch:
                page.get_by_role("button", name="메뉴 열기", exact=True).tap()
            menu = ".hdr-drawer" if touch else ".hdr-nav"
            link = page.locator(f'{menu} a[href="{path}"]')
            if not touch:
                link.hover()
                page.wait_for_timeout(240)
            link.evaluate(WATCH)
            if touch:
                link.tap()
            else:
                link.click()
            result = page.wait_for_function("window.navResult", timeout=15000).json_value()
            assert result["sameHeader"], result
            print(json.dumps(dict(touch=touch, **result)), flush=True)
    finally:
        context.close()


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--base", default="http://127.0.0.1:3342")
    args.add_argument("--runs", type=int, default=5)
    options = args.parse_args()
    with sync_playwright() as playwright:
        chromium = playwright.chromium.launch()
        for _ in range(options.runs):
            for mobile in [False, True]:
                measure(chromium, options.base, mobile)
        chromium.close()
