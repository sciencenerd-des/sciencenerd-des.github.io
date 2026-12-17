// Create a text parameter FolderPath ending in a directory separator.
// Load the result as Facts.
let
    Source = Csv.Document(File.Contents(FolderPath & "ecommerce.csv"), [Delimiter=",", Encoding=65001, QuoteStyle=QuoteStyle.Csv]),
    Headers = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(Headers, {{"month", type text}, {"state", type text}, {"order_count", type number}, {"merchandise_total", type number}, {"with_items", type number}, {"eligible", type number}, {"on_time", type number}, {"score_total", type number}, {"reviews", type number}, {"repeat_buyers", type number}, {"buyers", type number}}, "en-US")
in
    Typed
