// Create a text parameter FolderPath ending in a directory separator.
// Load the result as Facts.
let
    Source = Csv.Document(File.Contents(FolderPath & "airbnb.csv"), [Delimiter=",", Encoding=65001, QuoteStyle=QuoteStyle.Csv]),
    Headers = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(Headers, {{"room", type text}, {"area", type text}, {"listing_count", type number}, {"price_total", type number}, {"calendar_value", type number}, {"nights", type number}, {"scores", type number}, {"rated", type number}, {"review_rows", type number}}, "en-US")
in
    Typed
