"""Exercise the shipped standalone page using keyboard and pointer input."""
import csv
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = Path('public/lab/index.html').absolute().as_uri() + '?trial=sentences'
groups = json.loads(Path('experiment/results.json').read_text(encoding='utf8'))['schemes']['Original']
keys = ['a', 'w', 'd', 's', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']


def enter(page, touch):
    page.click('#beginAB')
    prompt = page.inner_text('#promptAB')
    def send(key, selector):
        if touch:
            page.locator(selector).click()
        else:
            page.keyboard.press(key)
    for token in prompt.lower().split():
        word = token.rstrip(',.!?')
        for c in word:
            n = next(i for i, g in enumerate(groups) if c in g)
            send(keys[n], f'[data-group="{n}"]')
        buttons = '#suggestAB button'
        options = page.locator(buttons).all_inner_texts()
        if 'Spell' in options[0]:
            send('Enter', buttons)
            for c in word:
                opts = page.locator(buttons).all_inner_texts()
                idx = next(i+1 for i, s in enumerate(opts) if s.split()[-1] == c)
                send(str(idx), f'{buttons}:nth-child({idx})')
            send('Space', buttons)
        else:
            idx = next(i+1 for i, s in enumerate(options) if s.split()[-1] == word)
            send(str(idx), f'{buttons}:nth-child({idx})')
        if token != word:
            send(token[-1], buttons)
    assert not page.is_visible('#undoAB')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    page = browser.new_page(viewport=dict(width=375, height=800))
    page.set_default_timeout(4000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    assert page.input_value('#sideA') == 'Original'
    assert page.input_value('#sideB') == 'Bridge'
    assert page.is_hidden('#rankMatch')
    page.click('#sentenceSetup summary')
    page.fill('#customAB', 'Ålvea, köp en födelsedagspresent!')
    page.click('#readyAB')
    assert page.inner_text('#pairWarn')
    page.click('#sv')
    page.click('#readyAB')
    page.click('#beginAB')
    page.keyboard.press('d')
    page.evaluate('window.dispatchEvent(new Event("blur"))')
    assert 'Interrupted' in page.inner_text('#infoAB')
    for i in range(4):
        enter(page, i == 0)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert '1 complete pair' in page.inner_text('#measuredAB')
    assert 'födelsedagspresent' in page.inner_text('#missingAB')
    for selector in ['#jsonAB', '#csvAB']:
        with page.expect_download() as e:
            page.click(selector)
        data = e.value.path().read_text(encoding='utf8')
        if selector == '#jsonAB':
            session = json.loads(data)
            assert session['interrupted'] == 1
            a, b = session['results']['per']
            assert a['spelled'] == b['spelled'] + 1 and a['tokens'] == b['tokens'] == 4
        else:
            rows = list(csv.DictReader(data.splitlines()))
            assert rows[-1]['word'] == 'Ålvea, köp en födelsedagspresent!'
            assert [r['scored'] for r in rows] == ['false','false','true','true']
    page.click('#resetAB')
    page.fill('#customAB', '')
    page.click('#en')
    page.click('#readyAB')
    for i in range(5):
        enter(page, False)
    page.click('#stopPair')
    assert '1 complete pair' in page.inner_text('#measuredAB')
    assert not errors, errors
    browser.close()
    print('Sentence prompts, spelling, focus loss, input methods, pairing and exports passed')
