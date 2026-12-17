"""Refresh checked-in HTML, source excerpts, model contracts and the library."""

from html import escape as h
import json
import re
import pandas as pd
from pipeline import ROOT, RAW, DATA
from catalog import CATALOG, DOMAINS
from references import reference, METRICS

PAGES = ROOT / "dashboards"
SOURCES = json.loads((ROOT / "scripts/sources.json").read_text())
GITHUB = "https://github.com/sciencenerd-des/sciencenerd-des.github.io/blob/main/"
MARKER = '<section class="methodology"'
EXTRAS = {
    "nyc-taxi": ("NYC terms", "https://www.nyc.gov/home/terms-of-use.page"),
    "supply-chain": ("Mendeley Data", "https://doi.org/10.17632/8gx2fvg2k6.5"),
    "hospital-readmissions": ("UCI record", "https://doi.org/10.24432/C5230J"),
    "cfpb-complaints": (
        "Complaint database",
        "https://www.consumerfinance.gov/data-research/consumer-complaints/",
    ),
    "flight-delays": (
        "BTS definitions",
        "https://www.bts.gov/topics/airlines-and-airports/understanding-reporting-causes-flight-delays-and-cancellations",
    ),
    "himalaya": ("Himalayan Database", "https://www.himalayandatabase.com/"),
}


def code(slug):
    body = [
        '<section id="code" aria-labelledby="code-title"><p class="eyebrow">Reproducible analysis</p>',
        '<h2 id="code-title" class="section-heading">Code across six tools</h2>',
        f'<p class="chart-desc">Run the Python build from the repository root. The other examples use raw_data/{slug}.csv to recreate the full-sample measures. BI files are implementation examples. <a href="{GITHUB}README.md">Build instructions</a></p>',
    ]
    for tab, paths in reference(slug).items():
        body.append(f"<details><summary>{tab}</summary>")
        for path in paths:
            source = h((ROOT / path).read_text(), quote=False)
            body.append(
                f'<article><header><a href="{GITHUB}{path}">{path} ↗</a></header>'
                f'<pre tabindex="0" aria-label="{path}"><code>{source}</code></pre></article>'
            )
        body.append("</details>")
    return "\n".join(body) + "\n</section>\n"


def page(shell, slug, n):
    domain, title, question, coverage, terms, method, *_ = CATALOG[slug]
    name = DOMAINS[domain]
    info = json.loads((DATA / f"{slug}.json").read_text())["audit"]
    html = shell.replace("Olist e-commerce intelligence", h(title)).replace(
        "Olist e-commerce", h(title)
    )
    html = html.replace("ecommerce.html", slug + ".html").replace(
        'data-dashboard="olist"', f'data-dashboard="{slug}"'
    )
    html = html.replace("01 / Commerce intelligence", f"{n:02} / {h(name)}")
    html = html.replace(
        "See where orders and merchandise value concentrate, how delivery relates to reviews, and whether first-time customers come back.",
        h(question),
    )
    html = html.replace("Brazilian e-commerce · Olist · 2016–18", h(coverage))
    kind = (
        "Fictional benchmark · Educational use"
        if slug == "superstore"
        else "Public historical data"
    )
    html = html.replace("Portfolio demonstration · Public historical data", kind)
    html = html.replace('<br><a href="#retention">Jump to retention ↓</a>', "")
    html = html.replace("Order metrics", "Key measures").replace(
        "Updates with purchase year and customer state.", "Measures update with all three filters."
    )
    html = re.sub('<section class="retention-section".*?</section>', "", html)
    links = [(f, x["url"]) for f, x in SOURCES[slug].items()]
    links += [
        ("Kaggle listing", url.replace("api/v1/datasets/download", "datasets").split("?")[0])
        for _, url in links
        if "kaggle.com" in url
    ]
    if slug in EXTRAS:
        links.append(EXTRAS[slug])
    urls = " · ".join(f'<a href="{h(url)}">{h(text)}</a>' for text, url in links)
    notes = "".join(f"<li>{h(line)}</li>" for line in method.split("|"))
    section = f'''{MARKER} aria-labelledby="methodology-heading" id="methodology">
<p class="eyebrow">How to read the figures</p>
<h2 class="section-heading" id="methodology-heading">Source and methodology</h2>
<p><strong>{h(coverage)}</strong> · {info["raw"]:,} input rows · {info["groups"]:,} dashboard groups</p>
<p>{urls}</p><ul>{notes}</ul>
<p><strong>License and attribution</strong> · {h(terms)}</p>
<p><a href="{GITHUB}scripts/sources.json">Source URLs and snapshot checksums ↗</a> · <a href="{GITHUB}assets/models/{slug}.js">Chart model ↗</a></p>
</section>'''
    return html.split(MARKER)[0] + section + html.split(MARKER)[1].split("</section>", 1)[1]


def card(slug, n, title, question, domain, series):
    numbers = ",".join(str(round(x, 5)) for x in series)
    return f'''<article class="library-card" data-domain="{domain}">
<div class="library-figure"><svg viewBox="0 0 320 140" aria-hidden="true" data-series="{numbers}" data-preview="{slug}"></svg></div>
<div class="library-copy"><p class="eyebrow">{n:02} / {h(DOMAINS[domain])}</p>
<h2>{h(title)}</h2><p>{h(question)}</p>
<a class="button button-secondary" href="/dashboards/{slug}.html" aria-label="Open dashboard: {h(title)}">Open dashboard <span aria-hidden="true">↗</span></a></div></article>'''


def library():
    path = PAGES / "index.html"
    html = path.read_text()
    desc = "13 interactive dashboards built with vanilla JavaScript. Filter the data, download tables and compare code across six analytics tools."
    html = html.replace(
        "Three interactive dashboards for commerce, rental-market and sales decisions, with source notes and downloadable tables.",
        desc,
    )
    cards = []
    legacy = [
        (
            "ecommerce",
            "Olist e-commerce",
            "Compare order demand and delivery outcomes across Brazil, then track repeat buying by customer cohort.",
            "monthly",
            "orders",
        ),
        (
            "airbnb",
            "Seattle short-term rentals",
            "Compare asking prices and supply by ZIP code, bedroom count and room type.",
            "revmonth",
            "rev",
        ),
        (
            "videogames",
            "Video game sales",
            "Track reported unit sales by platform, region, publisher and release year.",
            "genre",
            "v",
        ),
    ]
    for n, (slug, title, q, section, measure) in enumerate(legacy, 1):
        series = json.loads((DATA / f"{slug}.json").read_text())[section][measure]
        cards.append(card(slug, n, title, q, 0, series))
    for n, (slug, (domain, title, q, coverage, terms, method, dim, col)) in enumerate(
        CATALOG.items(), 4
    ):
        # Encode real series for the lightweight SVG previews. No raw downloads here.
        d = pd.read_csv(RAW / f"{slug}.csv", keep_default_na=False)
        series = d.groupby(dim)[col].sum()
        if dim not in ("year", "decade", "month", "age", "pickup_hour"):
            series = series.nlargest(12)
        if slug in ("worldbank-fiscal", "owid-energy"):
            series = d.groupby(dim)[col].mean()
        cards.append(card(slug, n, title, q, domain, series))
    buttons = "".join(
        f'<button type="button" value="{i}">{h(label)}</button>' for i, label in enumerate(DOMAINS)
    )
    bar = (
        '<div id="domains" role="group" aria-label="Filter by domain" hidden><button type="button" value="all">All</button>'
        + buttons
        + '<output aria-live="polite"></output></div>'
    )
    header = html[: html.index("</header>", html.index('class="library-hero"')) + len("</header>")]
    end = html[html.index('<p class="library-note">') :]
    end = end.replace(
        "Each dashboard uses a public historical dataset.",
        "The library includes historical public data and the fictional Superstore benchmark.",
    )
    if "library.js" not in end:
        end = end.replace(
            "</body>", '<script type="module" src="/assets/library.js"></script>\n</body>'
        )
    path.write_text(header + bar + '<div class="library-grid">' + "\n".join(cards) + "</div>" + end)


def highlights():
    """Small source series for the animated portfolio studies."""
    reviews = json.loads((DATA / "ecommerce.json").read_text())["revlate"]
    fares = pd.read_csv(RAW / "nyc-taxi.csv")
    trade = pd.read_csv(RAW / "india-trade.csv")
    yearly = trade.groupby("year")[["imports", "exports"]].sum()
    data = {
        "ratings": dict(zip(reviews["groups"], reviews["mean"])),
        "trips": fares.groupby("pickup_hour").trips.sum().tolist(),
        "trade": (yearly / 1000).round(3).to_dict("list"),
        "years": yearly.index.tolist(),
    }
    (ROOT / "assets/highlights.json").write_text(json.dumps(data) + "\n")


def render():
    for slug in METRICS:
        path = PAGES / f"{slug}.html"
        if slug in CATALOG:
            model = ROOT / f"assets/models/{slug}.js"
            metrics = ",\n".join(
                "  " + k + ": " + json.dumps(v, ensure_ascii=False)
                for k, v in METRICS[slug].items()
            )
            js = re.sub(
                r"const metrics = \{.*?\n\};",
                "const metrics = {\n" + metrics + "\n};",
                model.read_text(),
                flags=re.S,
            )
            model.write_text(js)
            shell = (PAGES / "ecommerce.html").read_text()
            html = page(shell, slug, 4 + list(CATALOG).index(slug))
        else:
            html = path.read_text()
        html = re.sub('<section id="code".*?(?=<section class="methodology")', "", html, flags=re.S)
        if 'href="#code"' not in html:
            html = html.replace(
                '<a href="#methodology">',
                '<a href="#code">Jump to code ↓</a><br><a href="#methodology">',
            )
        path.write_text(html.replace(MARKER, code(slug) + MARKER))
    library()
    highlights()


if __name__ == "__main__":
    render()
