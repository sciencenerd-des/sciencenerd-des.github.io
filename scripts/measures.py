"""KPI contract shared by the browser and the six downloadable references.
Each entry names an additive field and, optionally, a divisor and a scale.
"""


def m(label, field, note, unit="number", divisor=None, scale=1):
    return [label, field, divisor, scale, unit, note]


def rate(label, field, divisor, note):
    return m(label, field, note, "percent", divisor, 100)


METRICS = {
    "himalaya": dict(
        teams=m("Expeditions", "expeditions", "All recorded teams"),
        people=m("Climbers", "climbers", "Member and hired places"),
        deaths=m("Deaths", "fatalities", "Recorded fatalities"),
        risk=m("Fatalities", "fatalities", "Per 1,000 climbers", "per1k", "climbers", 1000),
        success=rate("Summit success", "summits", "climbers", "Summits per climber"),
    ),
    "india-trade": dict(
        trade=m("Trade value", "value", "USD millions"),
        out=m("Exports", "exports", "USD millions"),
        inward=m("Imports", "imports", "USD millions"),
        net=m("Net contribution", "balance", "USD millions · signed flows"),
        reliance=rate("Import share", "imports", "value", "Of selected flows"),
    ),
    "superstore": dict(
        volume=m("Order lines", "lines", "Benchmark observations"),
        revenue=m("Sales", "sales", "Line sales", "usd"),
        earnings=m("Profit", "profit", "Reported line profit", "usd"),
        margin=rate("Margin", "profit", "sales", "Total profit / sales"),
    ),
}
METRICS.update(
    {
        "cfpb-complaints": dict(
            volume=m("Complaints", "complaints", "Unique complaint IDs"),
            delays=m("Untimely", "late", "Timely flag set to No"),
            sla=rate("Untimely rate", "late", "complaints", "All submissions"),
            paid=rate("Monetary relief", "relief", "complaints", "Share closed with relief"),
        ),
        "flight-delays": dict(
            delay=m("Delay minutes", "minutes", "Attributed and residual"),
            internal=m("Operational", "operational", "Carrier + late aircraft · min"),
            outside=m("External", "external", "Weather + NAS · min"),
            share=rate("Operational share", "operational", "minutes", "Of selected minutes"),
        ),
        "nyc-taxi": dict(
            volume=m("Trips", "trips", "Eligible pickups"),
            revenue=m("Meter fares", "fares", "Before extras and tips", "usd"),
            yield_mile=m("Fare per mile", "fares", "Ratio of totals", "usd", "miles"),
            tip_rate=rate("Recorded tips", "tips", "fares", "Share of meter fare"),
        ),
        "owid-energy": dict(
            sample=m("Country-years", "observations", "Complete paired records"),
            intensity=m("CO₂ intensity", "co2", "Tonnes per $1k of GDP", "tco2", "gdp_bn"),
            renewable=m(
                "Renewables", "renewables", "Mean primary energy share", "percent", "observations"
            ),
            atomic=m("Nuclear", "nuclear", "Mean primary energy share", "percent", "observations"),
        ),
    }
)
METRICS.update(
    {
        "worldbank-fiscal": dict(
            taxes=m("Tax / GDP", "tax", "Observed country-years", "percent", "tax_n"),
            spending=m("Expense / GDP", "expense", "Current expense", "percent", "expense_n"),
            budget=m("Fiscal balance", "fiscal", "Share of GDP", "percent", "fiscal_n"),
            prices=m("CPI inflation", "inflation", "Annual change", "percent", "inflation_n"),
            external=m("External debt", "debt", "Share of GNI", "percent", "debt_n"),
        ),
        "supply-chain": dict(
            volume=m("Order lines", "lines", "Excludes cancellations"),
            missed=m("Late lines", "late", "Flagged by DataCo"),
            risk=rate("Late share", "late", "lines", "Of non-cancelled lines"),
            shipping=m("Time to ship", "actual", "Average elapsed time", "days", "lines"),
            excess=m("Slippage", "slip", "Actual less scheduled", "days", "lines"),
        ),
        "hospital-readmissions": dict(
            volume=m("Encounters", "encounters", "Includes repeat patients"),
            early=m("Early returns", "returns", "Under 30 days"),
            risk=rate("Readmission rate", "returns", "encounters", "Under 30 days"),
            los=m("Length of stay", "days", "Mean per encounter", "days", "encounters"),
        ),
        "ecommerce": dict(
            orders=m("Orders", "order_count", "All orders"),
            merchandise=m("Delivered merchandise", "merchandise_total", "BRL", "brl"),
            aov=m("Average order value", "merchandise_total", "BRL", "brl", "with_items"),
            ontime=rate("On-time delivery", "on_time", "eligible", "Eligible deliveries"),
            score=m("Average review", "score_total", "Out of five", "number", "reviews"),
            repeat_pct=rate("Repeat customers", "repeat_buyers", "buyers", "Full sample"),
        ),
        "airbnb": dict(
            listings=m("Listings", "listing_count", "All listings"),
            asking=m("Mean nightly asking price", "price_total", "USD", "usd", "listing_count"),
            proxy=m("Calendar value proxy", "calendar_value", "USD", "usd"),
            unavailable=m("Unavailable nights", "nights", "Unavailable"),
            score=m("Mean review score", "scores", "Rated", "number", "rated"),
            reviews=m("Review rows", "review_rows", "Full sample"),
        ),
        "videogames": dict(
            records=m("Release records", "releases", "Game-platform rows"),
            sold=m("Global unit sales", "units", "Millions", "million"),
            platforms=m("Platforms", "platform_flag", "Distinct platforms"),
            publishers=m("Listed publishers", "publisher_flag", "Distinct publishers"),
            dated=m("Dated releases", "dated_flag", "Rows with release years"),
            leader=m("Leading release sales", "leader_units", "Million units", "million"),
        ),
    }
)
